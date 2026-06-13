'use server';

import { createClient } from '@/lib/supabase/server';
import { transactionFormSchema, TransactionFormValues } from '../schemas/finance-schema';
import { FinanceAccount, TransactionWithItems, TrialBalanceRow, BudgetVSActualRow } from '../types';
import { revalidatePath } from 'next/cache';

/**
 * 1. 계정과목 트리 명세 목록 전체 조회
 */
export async function getAccounts(): Promise<FinanceAccount[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('finance_accounts')
    .select('*')
    .order('code', { ascending: true });

  if (error) {
    console.error('getAccounts error:', error);
    throw new Error('계정과목을 불러오지 못했습니다.');
  }

  return data as FinanceAccount[];
}

/**
 * 2. 복식 분개 신규 전표 기입 Action
 * - 마스터 전표와 하위 차대변 항목들을 단일 트랜잭션 개념으로 연쇄 안전 기입합니다.
 */
export async function createTransaction(formData: TransactionFormValues) {
  const validatedFields = transactionFormSchema.safeParse(formData);

  if (!validatedFields.success) {
    return {
      success: false,
      error: '입력하신 값의 유효성 검증에 실패했습니다.',
      fieldErrors: validatedFields.error.flatten().fieldErrors,
    };
  }

  const supabase = await createClient();
  const { transaction_date, description, items } = validatedFields.data;

  // 1. 마스터 전표 저장
  const { data: tx, error: txError } = await supabase
    .from('finance_transactions')
    .insert([{ transaction_date, description, is_closed: false }])
    .select()
    .single();

  if (txError) {
    console.error('Master Transaction save error:', txError);
    return { success: false, error: '전표 마스터 생성에 실패했습니다: ' + txError.message };
  }

  // 2. 전표 고유 ID 연동 및 분개 항목 매핑
  const itemsToInsert = items.map(item => ({
    transaction_id: tx.id,
    account_id: item.account_id,
    entry_type: item.entry_type,
    amount: item.amount,
    department: item.department || null,
    memo: item.memo || null
  }));

  // 3. 차대변 분개 상세 일괄 저장 (PostgreSQL 커밋 시점에 RLS 및 차대변 균형 강제 트리거 발동)
  const { error: itemsError } = await supabase
    .from('finance_transaction_items')
    .insert(itemsToInsert);

  if (itemsError) {
    console.error('Transaction items save error:', itemsError);
    // 만약 균형 불일치 트리거 에러가 터지면 마스터 레코드까지 연동 삭제 유도(트랜잭션 롤백 보장)
    await supabase.from('finance_transactions').delete().eq('id', tx.id);
    return { 
      success: false, 
      error: '복식 분개 내역 저장 실패: ' + (itemsError.message || '차대변의 총액이 일치하는지 다시 확인해 주세요.') 
    };
  }

  revalidatePath('/finance');
  return {
    success: true,
    data: tx,
  };
}

/**
 * 3. 총계정원장(General Ledger) 조회 Action (전표 상세 목록 조인)
 */
export async function getGeneralLedger(filters: {
  startDate?: string;
  endDate?: string;
} = {}): Promise<TransactionWithItems[]> {
  const { startDate, endDate } = filters;
  const supabase = await createClient();

  let query = supabase
    .from('finance_transactions')
    .select(`
      *,
      items:finance_transaction_items(
        *,
        account:finance_accounts(name, code, type)
      )
    `);

  if (startDate) {
    query = query.gte('transaction_date', startDate);
  }
  if (endDate) {
    query = query.lte('transaction_date', endDate);
  }

  const { data, error } = await query
    .order('transaction_date', { ascending: false })
    .order('created_at', { ascending: false });

  if (error) {
    console.error('getGeneralLedger error:', error);
    throw new Error('총계정원장을 불러오지 못했습니다.');
  }

  // 데이터 평탄화 매핑
  return (data || []).map((tx: any) => ({
    ...tx,
    items: (tx.items || []).map((item: any) => ({
      ...item,
      account_name: item.account?.name || '계정미지정',
      account_code: item.account?.code || '',
      account_type: item.account?.type || '',
    }))
  })) as TransactionWithItems[];
}

/**
 * 4. [회계 꽃] 실시간 합계잔액시산표(Trial Balance) 계산 파이프라인 Action
 * - 지정 연도의 모든 분개 원장을 긁어와 각 계정과목 코드별로 차대변의 누적 및 잔액 계산
 */
export async function getTrialBalance(year?: string): Promise<TrialBalanceRow[]> {
  const currentYear = year || new Date().getFullYear().toString();
  const startDate = `${currentYear}-01-01`;
  const endDate = `${currentYear}-12-31`;

  const supabase = await createClient();

  // 1. 모든 계정과목 로드
  const accounts = await getAccounts();

  // 2. 지정 연도 내의 모든 거래 분개 항목 조회 (Inner Join을 통한 날짜 필터링)
  const { data: items, error } = await supabase
    .from('finance_transaction_items')
    .select(`
      amount,
      entry_type,
      account_id,
      transaction:finance_transactions!inner(transaction_date)
    `)
    .gte('transaction.transaction_date', startDate)
    .lte('transaction.transaction_date', endDate);

  if (error) {
    console.error('getTrialBalance items query error:', error);
    throw new Error('시산표 연산용 세부 원장을 조회하지 못했습니다.');
  }

  // 3. 계정 ID별 차변/대변 금액 집계 맵 구성
  const sumsMap = new Map<string, { debit: number; credit: number }>();
  accounts.forEach(acc => {
    sumsMap.set(acc.id, { debit: 0, credit: 0 });
  });

  items?.forEach((item: any) => {
    const current = sumsMap.get(item.account_id) || { debit: 0, credit: 0 };
    if (item.entry_type === 'DEBIT') {
      current.debit += Number(item.amount);
    } else {
      current.credit += Number(item.amount);
    }
    sumsMap.set(item.account_id, current);
  });

  // 4. 자산/비용(차변 잔액), 부채/자본/수입(대변 잔액) 표준 복식 회계 연산 수행
  return accounts.map(acc => {
    const sum = sumsMap.get(acc.id) || { debit: 0, credit: 0 };
    let debit_balance = 0;
    let credit_balance = 0;

    // 자산(Asset) 또는 비용(Expense)은 차변에 잔액 누적
    if (acc.type === 'Asset' || acc.type === 'Expense') {
      if (sum.debit >= sum.credit) {
        debit_balance = sum.debit - sum.credit;
      } else {
        credit_balance = sum.credit - sum.debit; // 예외 마이너스 잔액 발생 시
      }
    } 
    // 부채(Liability), 자본(Equity), 수입(Revenue)은 대변에 잔액 누적
    else {
      if (sum.credit >= sum.debit) {
        credit_balance = sum.credit - sum.debit;
      } else {
        debit_balance = sum.debit - sum.credit; // 예외 마이너스 잔액 발생 시
      }
    }

    return {
      account_id: acc.id,
      code: acc.code,
      name: acc.name,
      type: acc.type,
      is_group: acc.is_group,
      parent_id: acc.parent_id,
      debit_total: sum.debit,
      credit_total: sum.credit,
      debit_balance,
      credit_balance
    };
  });
}

/**
 * 5. 예산 대비 지출 집행 현황표 계산 Action
 * - 지출(Expense) 과목들의 연간 예산 설정값과 실제 차대변 지출 전표 집계 실적 비교
 */
export async function getBudgetVSActual(year?: string): Promise<BudgetVSActualRow[]> {
  const currentYear = year || new Date().getFullYear().toString();
  const supabase = await createClient();

  // 1. 모든 지출(Expense) 성격의 posting 계정 조회
  const { data: accounts, error: accError } = await supabase
    .from('finance_accounts')
    .select('id, code, name, budget_amount')
    .eq('type', 'Expense')
    .eq('is_group', false);

  if (accError) {
    console.error('getBudgetVSActual accounts error:', accError);
    throw new Error('지출 계정과목을 불러오지 못했습니다.');
  }

  // 2. 당해 연도 합계잔액시산표에서 지출 실적 집계값 추출
  const trialBalance = await getTrialBalance(currentYear);
  const balanceMap = new Map<string, number>();
  trialBalance.forEach((row: any) => {
    // 지출 과목의 순수 잔액은 차변 잔액(지출 발생액)으로 매칭
    balanceMap.set(row.account_id, row.debit_balance);
  });

  // 3. 예산 대비 실제 집행률 매핑
  return accounts.map((acc: any) => {
    const actual = balanceMap.get(acc.id) || 0;
    const budget = Number(acc.budget_amount);
    const execution_rate = budget > 0 ? Number(((actual / budget) * 100).toFixed(1)) : 0;

    return {
      account_id: acc.id,
      code: acc.code,
      name: acc.name,
      budget_amount: budget,
      actual_amount: actual,
      execution_rate
    };
  });
}
