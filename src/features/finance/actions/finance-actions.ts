'use server';

import { createClient } from '@/lib/supabase/server';
import { 
  journalEntrySchema, 
  JournalEntryFormValues, 
  LineItem, 
  JournalEntryWithLines,
  Account
} from '../schemas/finance-single-schema';
import { expenseSchema, ExpenseFormValues } from '../schemas/expense-schema';
import { revalidatePath } from 'next/cache';
import { randomUUID } from 'crypto';
import os from 'os';
import { cookies } from 'next/headers';

const isRealDb = () => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return !!(url && key && !url.includes('localhost') && !url.includes('127.0.0.1'));
};

/**
 * 복식부기 차변/대변 금액 일치성 및 무결성 검증 함수
 */
export async function validateJournalBalance(lineItems: LineItem[]): Promise<{ valid: boolean; error?: string }> {
  if (!lineItems || lineItems.length < 2) {
    return { valid: false, error: '복식분개를 위해 최소 2개 이상의 분개 라인이 필요합니다.' };
  }

  let totalDebit = 0;
  let totalCredit = 0;
  let debitCount = 0;
  let creditCount = 0;

  for (const item of lineItems) {
    if (item.amount <= 0) {
      return { valid: false, error: `분개 금액은 0보다 커야 합니다. (입력된 금액: ${item.amount.toLocaleString()}원)` };
    }

    if (item.direction === 'debit') {
      totalDebit += item.amount;
      debitCount++;
    } else if (item.direction === 'credit') {
      totalCredit += item.amount;
      creditCount++;
    }
  }

  // 1. 차변 또는 대변 한쪽에만 금액이 몰려있는지 검증
  if (debitCount === 0 || creditCount === 0) {
    return { valid: false, error: '차변(Debit)과 대변(Credit) 항목이 각각 최소 1개 이상 존재해야 합니다.' };
  }

  // 2. 차변 합계와 대변 합계 일치 검증 (대차평균의 원리)
  if (totalDebit !== totalCredit) {
    return { 
      valid: false, 
      error: `대차평균의 원리에 따라 차변 합계(₩${totalDebit.toLocaleString()})와 대변 합계(₩${totalCredit.toLocaleString()})가 일치해야 합니다. (차액: ₩${Math.abs(totalDebit - totalCredit).toLocaleString()})` 
    };
  }

  return { valid: true };
}

/**
 * 표준 계정과목표(Chart of Accounts) 조회 Action
 */
export async function getAccounts(): Promise<Account[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('accounts')
    .select('*')
    .order('id', { ascending: true });

  if (error) {
    console.error('getAccounts error:', error);
    throw new Error('계정과목표를 조회하지 못했습니다.');
  }

  return (data as Account[]) || [];
}

/**
 * 신규 복식부기 회계 전표 및 분개 라인 등록 Server Action
 */
export async function createJournalEntry(formData: JournalEntryFormValues) {
  // 1. Zod 스키마 기본 유효성 검증
  const validatedFields = journalEntrySchema.safeParse(formData);
  if (!validatedFields.success) {
    return {
      success: false,
      error: '입력된 전표 정보의 형식 검증에 실패했습니다.',
      fieldErrors: validatedFields.error.flatten().fieldErrors,
    };
  }

  const { description, transaction_date, status, line_items } = validatedFields.data;

  // 2. 복식부기 차변/대변 대차 일치성 검증 (핵심 비즈니스 로직)
  const balanceCheck = await validateJournalBalance(line_items);
  if (!balanceCheck.valid) {
    return {
      success: false,
      error: balanceCheck.error || '차변과 대변의 금액이 일치하지 않습니다.',
    };
  }

  const supabase = await createClient();

  // 3. 계정과목 유효성 실시간 참조 검증
  const accounts = await getAccounts();
  const validAccountIds = new Set(accounts.map(a => a.id));
  
  for (const item of line_items) {
    if (!validAccountIds.has(item.account_id)) {
      return {
        success: false,
        error: `존재하지 않거나 비활성화된 계정과목 코드입니다. (입력 코드: ${item.account_id})`,
      };
    }
  }

  // 4. 전표 헤더 기록 (finance_transactions)
  const transactionId = randomUUID();
  const { error: txError } = await supabase
    .from('finance_transactions')
    .insert([
      {
        id: transactionId,
        description,
        transaction_date,
        status,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }
    ]);

  if (txError) {
    console.error('createJournalEntry header error:', txError);
    return {
      success: false,
      error: '회계 전표 기록 중 에러가 발생했습니다.',
    };
  }

  // 5. 분개 상세 라인 일괄 기록 (finance_line_items)
  const lineItemsWithTx = line_items.map(item => ({
    id: randomUUID(),
    transaction_id: transactionId,
    account_id: item.account_id,
    direction: item.direction,
    amount: item.amount,
  }));

  const { error: linesError } = await supabase
    .from('finance_line_items')
    .insert(lineItemsWithTx);

  if (linesError) {
    console.error('createJournalEntry lines error:', linesError);
    // 롤백 모사 (Mock DB의 경우 트랜잭션 수동 복구)
    await supabase.from('finance_transactions').delete().eq('id', transactionId);
    return {
      success: false,
      error: '분개 상세 내역 기록 중 에러가 발생하여 전표 처리가 취소되었습니다.',
    };
  }

  revalidatePath('/');
  return {
    success: true,
    data: {
      id: transactionId,
      description,
      transaction_date,
      status,
      line_items: lineItemsWithTx
    }
  };
}

/**
 * 복식부기 분개 전표 원장 대장 조회 Server Action (차대 상세 라인 Join)
 */
export async function getJournalEntries(): Promise<JournalEntryWithLines[]> {
  const supabase = await createClient();

  let fiscalYear = '2026';
  try {
    const cookieStore = await cookies();
    fiscalYear = cookieStore.get('active_fiscal_year')?.value || '2026';
  } catch (e) {}

  // 전표 헤더 로드
  const { data: txData, error: txError } = await supabase
    .from('finance_transactions')
    .select('*')
    .gte('transaction_date', `${fiscalYear}-01-01`)
    .lte('transaction_date', `${fiscalYear}-12-31`)
    .order('transaction_date', { ascending: false });

  if (txError) {
    console.error('getJournalEntries tx error:', txError);
    throw new Error('회계 전표 목록 조회 실패');
  }

  const txIds = txData?.map((t: { id: string }) => t.id) || [];

  // 분개 라인 및 계정과목 테이블 동시 로드
  const { data: lineData, error: lineError } = txIds.length > 0
    ? await supabase.from('finance_line_items').select('*').in('transaction_id', txIds)
    : { data: [], error: null };

  if (lineError) {
    console.error('getJournalEntries lines error:', lineError);
    throw new Error('분개 상세 라인 목록 조회 실패');
  }

  const accounts = await getAccounts();
  const accountMap = new Map(accounts.map(a => [a.id, a]));

  const transactions = (txData || []) as any[];
  const lines = (lineData || []) as any[];

  // 메모리 상에서 관계형 Join 수립
  const integratedEntries: JournalEntryWithLines[] = transactions.map(tx => {
    const matchedLines = lines
      .filter(l => l.transaction_id === tx.id)
      .map(l => {
        const acc = accountMap.get(l.account_id);
        return {
          id: l.id,
          account_id: l.account_id,
          account_name: acc ? acc.name : '미확인 계정과목',
          direction: l.direction as 'debit' | 'credit',
          amount: Number(l.amount)
        };
      });

    return {
      id: tx.id,
      description: tx.description,
      transaction_date: tx.transaction_date,
      status: tx.status as 'draft' | 'posted',
      created_at: tx.created_at,
      updated_at: tx.updated_at,
      line_items: matchedLines
    };
  });

  return integratedEntries;
}

/**
 * 대시보드 실시간 회계 자산/부채 및 수익/비용 분개 집계 요약 Action
 */
export async function getLedgerSummary() {
  const supabase = await createClient();
  
  let fiscalYear = '2026';
  try {
    const cookieStore = await cookies();
    fiscalYear = cookieStore.get('active_fiscal_year')?.value || '2026';
  } catch (e) {}

  const { data: txs } = await supabase
    .from('finance_transactions')
    .select('id')
    .gte('transaction_date', `${fiscalYear}-01-01`)
    .lte('transaction_date', `${fiscalYear}-12-31`);

  const txIds = txs?.map((t: { id: string }) => t.id) || [];
  
  const { data: lines } = txIds.length > 0
    ? await supabase.from('finance_line_items').select('*').in('transaction_id', txIds)
    : { data: [] };

  const accounts = await getAccounts();
  const accountMap = new Map(accounts.map(a => [a.id, a]));

  let cashBalance = 0;      // 계정코드 101
  let bankBalance = 0;      // 계정코드 103
  let totalRevenue = 0;     // 계정유형 revenue
  let totalExpense = 0;     // 계정유형 expense

  // 부서별 실시간 지출 세부 집계
  let wnMExpense = 0;       // 계정코드 501 (예배선교비)
  let adminExpense = 0;     // 계정코드 502 (교회관리운영비)
  let eduExpense = 0;       // 계정코드 503 (교육부활동비)
  let welfareExpense = 0;   // 계정코드 504 (사회복지구제비)

  for (const line of (lines || [])) {
    const acc = accountMap.get(line.account_id);
    if (!acc) continue;

    const amount = Number(line.amount);

    // 자산(asset) 계정은 차변(debit) 시 증가, 대변(credit) 시 감소
    if (acc.type === 'asset') {
      const change = line.direction === 'debit' ? amount : -amount;
      if (acc.id === '101') cashBalance += change;
      if (acc.id === '103') bankBalance += change;
    }
    
    // 수익(revenue) 계정은 대변(credit) 시 증가, 차변(debit) 시 감소
    else if (acc.type === 'revenue') {
      const change = line.direction === 'credit' ? amount : -amount;
      totalRevenue += change;
    }

    // 비용(expense) 계정은 차변(debit) 시 증가, 대변(credit) 시 감소
    else if (acc.type === 'expense') {
      const change = line.direction === 'debit' ? amount : -amount;
      totalExpense += change;

      if (['501', '506', '507', '508'].includes(acc.id)) wnMExpense += change;
      else if (['502', '505', '509', '510', '511'].includes(acc.id)) adminExpense += change;
      else if (['503', '512'].includes(acc.id)) eduExpense += change;
      else if (['504', '513'].includes(acc.id)) welfareExpense += change;
    }
  }

  return {
    cashBalance,
    bankBalance,
    totalAssets: cashBalance + bankBalance,
    totalRevenue,
    totalExpense,
    netSurplus: totalRevenue - totalExpense,
    wnMExpense,
    adminExpense,
    eduExpense,
    welfareExpense
  };
}

/**
  * 계정과목 생성 Server Action
  */
export async function createAccount(
  id: string, 
  name: string, 
  type: 'asset' | 'liability' | 'equity' | 'revenue' | 'expense', 
  category?: string
) {
  const supabase = await createClient();
  const { error } = await supabase
    .from('accounts')
    .insert([{ id, name, type, category }]);
  
  if (error) {
    console.error('createAccount error:', error);
    return { success: false, error: '계정과목 생성에 실패했습니다. 이미 존재하거나 입력 형식이 올바르지 않습니다.' };
  }
  revalidatePath('/settings');
  revalidatePath('/reports');
  revalidatePath('/offerings');
  revalidatePath('/expenses');
  return { success: true };
}

/**
  * 계정과목 이름 수정 Server Action
  */
export async function updateAccount(id: string, name: string, category?: string) {
  const supabase = await createClient();
  const { error } = await supabase
    .from('accounts')
    .update({ name, category })
    .eq('id', id);

  if (error) {
    console.error('updateAccount error:', error);
    return { success: false, error: '계정과목 수정에 실패했습니다.' };
  }
  revalidatePath('/settings');
  revalidatePath('/reports');
  revalidatePath('/offerings');
  revalidatePath('/expenses');
  return { success: true };
}

/**
  * 계정과목 삭제 Server Action
  */
export async function deleteAccount(id: string) {
  const supabase = await createClient();
  
  // 1. 해당 계정이 지출/수입 분개 라인에서 사용 중인지 확인
  const { data: lines } = await supabase
    .from('finance_line_items')
    .select('id')
    .eq('account_id', id);

  if (lines && lines.length > 0) {
    return { success: false, error: '이 계정과목을 사용하는 회계 전표(분개장) 기록이 존재하여 삭제할 수 없습니다. 관련 기록을 먼저 삭제해 주세요.' };
  }

  // 2. 해당 계정이 헌금 대장에서 사용 중인지 확인
  const { data: offs } = await supabase
    .from('offerings')
    .select('id')
    .eq('account_id', id);

  if (offs && offs.length > 0) {
    return { success: false, error: '이 계정과목을 사용하는 헌금 수납 기록이 존재하여 삭제할 수 없습니다. 관련 기록을 먼저 삭제해 주세요.' };
  }

  // 3. 삭제 감행
  const { error } = await supabase
    .from('accounts')
    .delete()
    .eq('id', id);

  if (error) {
    console.error('deleteAccount error:', error);
    return { success: false, error: '계정과목 삭제에 실패했습니다.' };
  }
  revalidatePath('/settings');
  revalidatePath('/reports');
  revalidatePath('/offerings');
  revalidatePath('/expenses');
  return { success: true };
}

/**
  * 지출 수납 대장 조회 Server Action (복식부기 역매핑)
  */
export async function getExpenses() {
  const supabase = await createClient();
  
  let fiscalYear = '2026';
  try {
    const cookieStore = await cookies();
    fiscalYear = cookieStore.get('active_fiscal_year')?.value || '2026';
  } catch (e) {}

  const { data: txs, error: txError } = await supabase
    .from('finance_transactions')
    .select('*')
    .gte('transaction_date', `${fiscalYear}-01-01`)
    .lte('transaction_date', `${fiscalYear}-12-31`)
    .order('transaction_date', { ascending: false });
    
  if (txError) {
    console.error('getExpenses transaction error:', txError);
    return [];
  }

  const txIds = txs?.map((t: { id: string }) => t.id) || [];
  const { data: lines, error: lineError } = txIds.length > 0
    ? await supabase.from('finance_line_items').select('*').in('transaction_id', txIds)
    : { data: [], error: null };
    
  if (lineError) {
    console.error('getExpenses line error:', lineError);
    return [];
  }

  const accounts = await getAccounts();
  const accountMap = new Map(accounts.map(a => [a.id, a]));

  const linesByTx = new Map<string, any[]>();
  lines?.forEach((line: any) => {
    if (!linesByTx.has(line.transaction_id)) {
      linesByTx.set(line.transaction_id, []);
    }
    linesByTx.get(line.transaction_id)!.push(line);
  });

  const expenseList: any[] = [];
  
  txs?.forEach((tx: any) => {
    const matchedLines = linesByTx.get(tx.id) || [];
    
    // 차변(debit)에 비용(expense) 계정이 들어간 라인 추출
    const expenseLine = matchedLines.find((li: any) => {
      const acc = accountMap.get(li.account_id);
      return acc && acc.type === 'expense' && li.direction === 'debit';
    });

    // 대변(credit)에 자산(asset) 계정이 들어간 라인 추출
    const assetLine = matchedLines.find((li: any) => {
      const acc = accountMap.get(li.account_id);
      return acc && acc.type === 'asset' && li.direction === 'credit';
    });

    if (expenseLine && assetLine) {
      expenseList.push({
        id: tx.id,
        description: tx.description,
        transaction_date: tx.transaction_date,
        account_id: expenseLine.account_id,
        account_name: accountMap.get(expenseLine.account_id)?.name || '지출과목',
        amount: Number(expenseLine.amount),
        asset_account_id: assetLine.account_id,
        asset_account_name: accountMap.get(assetLine.account_id)?.name || '결제수단',
        created_at: tx.created_at,
        updated_at: tx.updated_at
      });
    }
  });

  return expenseList;
}

/**
  * 지출 등록 Server Action (자동 복식부기 전입)
  */
export async function createExpense(formData: {
  description: string;
  account_id: string;
  asset_account_id: string;
  amount: number;
  transaction_date: string;
}) {
  const supabase = await createClient();
  const rawTxId = randomUUID();
  const txId = isRealDb() ? rawTxId : `tx-expense-${rawTxId}`;

  // 1. 전표 머리글 기입
  const { error: txError } = await supabase
    .from('finance_transactions')
    .insert([{
      id: txId,
      description: formData.description,
      transaction_date: formData.transaction_date,
      status: 'posted',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    }]);

  if (txError) {
    console.error('createExpense txError:', txError);
    return { success: false, error: '지출 전표 생성에 실패했습니다.' };
  }

  // 2. 차변(Debit): 비용 계정 증가
  const { error: debitError } = await supabase
    .from('finance_line_items')
    .insert([{
      id: `li-dr-${randomUUID()}`,
      transaction_id: txId,
      account_id: formData.account_id,
      direction: 'debit',
      amount: formData.amount
    }]);

  if (debitError) {
    console.error('createExpense debitError:', debitError);
    await supabase.from('finance_transactions').delete().eq('id', txId);
    return { success: false, error: '지출 분개 차변 기입에 실패했습니다.' };
  }

  // 3. 대변(Credit): 자산 계정(보통예금, 현금 등) 감소
  const { error: creditError } = await supabase
    .from('finance_line_items')
    .insert([{
      id: `li-cr-${randomUUID()}`,
      transaction_id: txId,
      account_id: formData.asset_account_id,
      direction: 'credit',
      amount: formData.amount
    }]);

  if (creditError) {
    console.error('createExpense creditError:', creditError);
    await supabase.from('finance_line_items').delete().eq('transaction_id', txId);
    await supabase.from('finance_transactions').delete().eq('id', txId);
    return { success: false, error: '지출 분개 대변 기입에 실패했습니다.' };
  }

  revalidatePath('/expenses');
  revalidatePath('/reports');
  revalidatePath('/');
  return { success: true };
}

/**
  * 지출 수정 Server Action
  */
export async function updateExpense(id: string, formData: {
  description: string;
  account_id: string;
  asset_account_id: string;
  amount: number;
  transaction_date: string;
}) {
  const supabase = await createClient();

  // 1. 전표 머리글 갱신
  const { error: txError } = await supabase
    .from('finance_transactions')
    .update({
      description: formData.description,
      transaction_date: formData.transaction_date,
      updated_at: new Date().toISOString()
    })
    .eq('id', id);

  if (txError) {
    console.error('updateExpense txError:', txError);
    return { success: false, error: '지출 전표 수정에 실패했습니다.' };
  }

  // 2. 기존 분개 라인 삭제
  const { error: deleteLinesError } = await supabase
    .from('finance_line_items')
    .delete()
    .eq('transaction_id', id);

  if (deleteLinesError) {
    console.error('updateExpense deleteLinesError:', deleteLinesError);
    return { success: false, error: '지출 분개 내역 초기화에 실패했습니다.' };
  }

  // 3. 신규 분개 라인 기입
  const { error: debitError } = await supabase
    .from('finance_line_items')
    .insert([{
      id: `li-dr-${randomUUID()}`,
      transaction_id: id,
      account_id: formData.account_id,
      direction: 'debit',
      amount: formData.amount
    }]);

  if (debitError) {
    console.error('updateExpense debitError:', debitError);
    return { success: false, error: '지출 차변 재기입에 실패했습니다.' };
  }

  const { error: creditError } = await supabase
    .from('finance_line_items')
    .insert([{
      id: `li-cr-${randomUUID()}`,
      transaction_id: id,
      account_id: formData.asset_account_id,
      direction: 'credit',
      amount: formData.amount
    }]);

  if (creditError) {
    console.error('updateExpense creditError:', creditError);
    return { success: false, error: '지출 대변 재기입에 실패했습니다.' };
  }

  revalidatePath('/expenses');
  revalidatePath('/reports');
  revalidatePath('/');
  return { success: true };
}

/**
  * 지출 삭제 Server Action
  */
export async function deleteExpense(id: string) {
  const supabase = await createClient();
  
  const { error: deleteLinesError } = await supabase
    .from('finance_line_items')
    .delete()
    .eq('transaction_id', id);

  if (deleteLinesError) {
    console.error('deleteExpense deleteLinesError:', deleteLinesError);
    return { success: false, error: '지출 분개 라인 삭제에 실패했습니다.' };
  }

  const { error: txError } = await supabase
    .from('finance_transactions')
    .delete()
    .eq('id', id);

  if (txError) {
    console.error('deleteExpense txError:', txError);
    return { success: false, error: '지출 전표 삭제에 실패했습니다.' };
  }

  revalidatePath('/expenses');
  revalidatePath('/reports');
  revalidatePath('/');
  return { success: true };
}

/**
 * 대용량 지출 대장 일괄 벌크 등록 & 복식 원장 전기 통합 Server Action
 */
export async function createExpensesBatch(expensesList: ExpenseFormValues[]) {
  if (!expensesList || expensesList.length === 0) {
    return {
      success: false,
      error: '가져올 지출 결의 데이터가 존재하지 않습니다.'
    };
  }

  const supabase = await createClient();

  const transactionsToInsert: any[] = [];
  const linesToInsert: any[] = [];
  const errors: string[] = [];

  expensesList.forEach((item, index) => {
    const validated = expenseSchema.safeParse(item);
    if (!validated.success) {
      errors.push(`${index + 1}번째 행: 형식 검증 실패`);
      return;
    }

    const { description, account_id, asset_account_id, amount, transaction_date, spender } = validated.data;
    const rawTxId = randomUUID();
    const txId = isRealDb() ? rawTxId : `tx-expense-bulk-${rawTxId}`;

    // 회계 전표 추가
    const spenderSuffix = spender ? ` (${spender})` : '';
    const fullDescription = `${description}${spenderSuffix} (일괄등록)`;

    transactionsToInsert.push({
      id: txId,
      description: fullDescription,
      transaction_date,
      status: 'posted',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    });

    // 분개 라인 아이템 추가 (차변 Debit: 비용 계정 증가)
    linesToInsert.push({
      id: `li-dr-${randomUUID()}`,
      transaction_id: txId,
      account_id: account_id,
      direction: 'debit',
      amount: amount
    });

    // 분개 라인 아이템 추가 (대변 Credit: 자산 계정 감소)
    linesToInsert.push({
      id: `li-cr-${randomUUID()}`,
      transaction_id: txId,
      account_id: asset_account_id,
      direction: 'credit',
      amount: amount
    });
  });

  if (errors.length > 0) {
    return {
      success: false,
      error: '일부 행에서 형식 오류가 검출되었습니다. 데이터를 확인해 주세요.',
      details: errors.slice(0, 5)
    };
  }

  try {
    const { error: txErr } = await supabase.from('finance_transactions').insert(transactionsToInsert);
    if (txErr) throw txErr;

    const { error: linesErr } = await supabase.from('finance_line_items').insert(linesToInsert);
    if (linesErr) throw linesErr;

    revalidatePath('/expenses');
    revalidatePath('/reports');
    revalidatePath('/');

    return {
      success: true,
      count: transactionsToInsert.length
    };
  } catch (e: any) {
    console.error('createExpensesBatch catch database error:', e);
    return {
      success: false,
      error: e.message || '데이터베이스 벌크 등록 중 오류가 발생했습니다.'
    };
  }
}

/**
 * 영수증 이미지 분석 및 정보 추출 Server Action
 * base64Image: "data:image/png;base64,..." 형식의 데이터 URI 또는 순수 base64 문자열
 * fileName: 업로드된 파일명 (시뮬레이터 매칭용)
 */
export async function parseReceiptAction(base64Image: string, fileName: string) {
  const apiKey = process.env.GEMINI_API_KEY;

  // base64Image에서 헤더 제거
  let cleanBase64 = base64Image;
  let mimeType = 'image/jpeg';
  if (base64Image.startsWith('data:')) {
    const parts = base64Image.split(';base64,');
    if (parts.length === 2) {
      mimeType = parts[0].substring(5);
      cleanBase64 = parts[1];
    }
  }

  if (apiKey) {
    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  {
                    text: `당신은 교회 행정 및 재정 장부 기입을 돕는 비서입니다. 제공된 영수증 이미지에서 다음 정보를 추출하여 정확한 JSON 객체로만 응답해 주세요. 마크다운(\`\`\`json ...) 코드 블록이나 추가 설명 없이 오직 순수 JSON 데이터만 출력해야 합니다:
                    
{
  "description": "구매한 주요 물품이나 내역을 요약한 한글 적요 (예: '교육관 형광등 및 멀티탭 구매', '청년부 간식 식비')",
  "amount": 125000, // 총 결제 금액 (숫자 형태의 원화 정수값)
  "transaction_date": "2026-06-05", // 영수증의 거래 일자 (YYYY-MM-DD 형식)
  "spender": "홍길동" // 영수증에 언급된 구매자 명 또는 부서명 (없거나 식별할 수 없는 경우 빈 문자열 \"\")
}

주의사항:
1. transaction_date 형식을 반드시 YYYY-MM-DD로 맞춰주세요. 날짜 정보가 명확하지 않으면 현재 연도(2026년)를 기준으로 가장 유력한 날짜를 추론해 주세요.
2. 금액(amount)은 쉼표나 원 표시 없이 숫자만 기입해 주세요.`
                  },
                  {
                    inlineData: {
                      mimeType: mimeType,
                      data: cleanBase64
                    }
                  }
                ]
              }
            ],
            generationConfig: {
              responseMimeType: "application/json"
            }
          })
        }
      );

      if (!response.ok) {
        throw new Error(`Gemini API error: ${response.status} ${response.statusText}`);
      }

      const result = await response.json();
      const text = result?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (text) {
        // 응답 텍스트 파싱
        const parsed = JSON.parse(text.trim());
        return {
          success: true,
          data: {
            description: parsed.description || '영수증 지출',
            amount: Number(parsed.amount) || 0,
            transaction_date: parsed.transaction_date || new Date().toISOString().substring(0, 10),
            spender: parsed.spender || '',
          },
          isSimulated: false
        };
      }
    } catch (e: any) {
      console.error('Gemini OCR API failed. Falling back to simulator:', e);
    }
  }

  // API 키가 없거나 에러 발생 시 고성능 시뮬레이터 제공
  // 비동기 딜레이로 실감나는 로딩 연출
  await new Promise((resolve) => setTimeout(resolve, 1500));

  // 파일명이나 내용에 따른 지능적인 Mock 분기
  const name = fileName.toLowerCase();
  let description = '교회 예배부 소모품 구매';
  let amount = 38500;
  let transactionDate = new Date().toISOString().substring(0, 10);
  let spender = '예배부';

  if (name.includes('마트') || name.includes('식사') || name.includes('푸드') || name.includes('food') || name.includes('mart')) {
    description = '교육부서 여름수련회 준비 간식 및 다과 구매';
    amount = 86400;
    spender = '교육부';
  } else if (name.includes('다이소') || name.includes('daiso') || name.includes('소모품') || name.includes('문구')) {
    description = '사무처 행정용 복사지 및 필기구 소모품 구매';
    amount = 24500;
    spender = '사무처';
  } else if (name.includes('전기') || name.includes('한전') || name.includes('power') || name.includes('공과금')) {
    description = '5월분 교회 본당 전기요금 납부';
    amount = 428300;
    spender = '재정위원회';
  } else if (name.includes('케이블') || name.includes('음향') || name.includes('오디오') || name.includes('cable') || name.includes('audio')) {
    description = '예배당 본당 마이크 및 연결 오디오 케이블 추가 구매';
    amount = 120000;
    spender = '예배선교부';
  } else if (name.includes('주유') || name.includes('기름') || name.includes('오일') || name.includes('gas') || name.includes('oil')) {
    description = '교회 승합차(스타렉스) 운행 주유비';
    amount = 70000;
    spender = '관리부';
  }

  return {
    success: true,
    data: {
      description,
      amount,
      transaction_date: transactionDate,
      spender
    },
    isSimulated: true
  };
}

/**
 * PC의 로컬 네트워크 IP(IPv4) 주소를 반환하는 Server Action
 */
export async function getLocalIpAddress(): Promise<string> {
  const interfaces = os.networkInterfaces();
  for (const devName in interfaces) {
    const iface = interfaces[devName];
    if (iface) {
      for (const alias of iface) {
        if (alias.family === 'IPv4' && !alias.internal) {
          return alias.address;
        }
      }
    }
  }
  return 'localhost';
}

/**
 * 스마트폰에서 임시로 파싱 완료된 영수증 데이터를 Mock DB에 임시 저장하는 Server Action
 */
export async function savePendingReceiptAction(data: {
  description: string;
  amount: number;
  transaction_date: string;
  spender: string;
  isSimulated: boolean;
}) {
  const supabase = await createClient();
  const receiptId = `pending-receipt-${randomUUID()}`;
  
  const payload = {
    id: receiptId,
    ...data,
    created_at: new Date().toISOString()
  };

  const { error } = await supabase
    .from('pending_receipts')
    .insert([payload]);

  if (error) {
    console.error('savePendingReceiptAction error:', error);
    return { success: false, error: '영수증 임시 전송에 실패했습니다.' };
  }

  return { success: true };
}

/**
 * PC 화면에서 최신 임시 영수증 데이터를 조회하고 조회한 데이터는 DB에서 삭제하는 Server Action
 */
export async function getLatestPendingReceiptAction() {
  const supabase = await createClient();
  
  // 1. 최신 영수증 1개 조회
  const { data, error } = await supabase
    .from('pending_receipts')
    .select('*')
    .order('created_at', { ascending: false })
    .maybeSingle();

  if (error) {
    console.error('getLatestPendingReceiptAction select error:', error);
    return { success: false, error: '임시 영수증 조회 실패' };
  }

  if (!data) {
    return { success: true, data: null };
  }

  // 2. 조회된 임시 영수증은 대기열에서 제거 (소비 처리)
  await supabase
    .from('pending_receipts')
    .delete()
    .eq('id', data.id);

  return {
    success: true,
    data: {
      description: data.description,
      amount: Number(data.amount),
      transaction_date: data.transaction_date,
      spender: data.spender,
      isSimulated: data.isSimulated
    }
  };
}

export async function batchUpdateExpenses(ids: string[], toAccountId: string) {
  if (!ids || ids.length === 0) {
    return { success: false, error: '수정할 지출 내역이 선택되지 않았습니다.' };
  }

  const supabase = await createClient();
  let successCount = 0;
  const errors: string[] = [];

  for (const id of ids) {
    try {
      // 1. 기존 분개 라인 아이템 조회 (debit과 credit 계정 확인 및 금액 획득)
      const { data: lines, error: lineError } = await supabase
        .from('finance_line_items')
        .select('*')
        .eq('transaction_id', id);

      if (lineError || !lines || lines.length === 0) {
        errors.push(`ID ${id} 분개라인 조회 실패: ${lineError?.message || '데이터 없음'}`);
        continue;
      }

      const expenseLine = lines.find((li: any) => li.direction === 'debit');
      const assetLine = lines.find((li: any) => li.direction === 'credit');

      if (!expenseLine || !assetLine) {
        errors.push(`ID ${id} 차대변 라인이 온전하지 않습니다.`);
        continue;
      }

      // 2. 전표 머리글 갱신 (updated_at)
      const { error: txError } = await supabase
        .from('finance_transactions')
        .update({
          updated_at: new Date().toISOString()
        })
        .eq('id', id);

      if (txError) {
        errors.push(`ID ${id} 전표 헤더 갱신 실패: ${txError.message}`);
        continue;
      }

      // 3. 기존 분개 라인 지우기
      await supabase.from('finance_line_items').delete().eq('transaction_id', id);

      // 4. 새 분개 라인 기입 (차변은 새 지출 항목, 대변은 기존 자산 계정)
      await supabase.from('finance_line_items').insert([
        {
          id: `li-dr-${randomUUID()}`,
          transaction_id: id,
          account_id: toAccountId, // 새 지출 항목
          direction: 'debit',
          amount: Number(expenseLine.amount)
        },
        {
          id: `li-cr-${randomUUID()}`,
          transaction_id: id,
          account_id: assetLine.account_id, // 기존 결제 수단 유지
          direction: 'credit',
          amount: Number(expenseLine.amount)
        }
      ]);

      successCount++;
    } catch (e: any) {
      errors.push(`ID ${id} 처리 중 런타임 오류: ${e.message}`);
    }
  }

  revalidatePath('/expenses');
  revalidatePath('/reports');
  revalidatePath('/');

  return {
    success: errors.length === 0,
    successCount,
    error: errors.length > 0 ? `${errors.length}건 수정 실패` : undefined,
    errors
  };
}
