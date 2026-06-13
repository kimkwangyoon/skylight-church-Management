'use server';

import { createClient } from '@/lib/supabase/server';
import { getBudgetVSActual } from '@/features/finance/actions/finance-ledger-actions';

interface ReceiptOfferingsSummary {
  account_name: string;
  count: number;
  total_amount: number;
}

interface DonationReceiptResponse {
  member: {
    id: string;
    name: string;
    birthdate: string | null;
    phone: string | null;
    address: string | null;
    position: string;
    donation_receipt_no: string | null;
  };
  church: {
    name: string;
    representative: string;
    registration_no: string;
    address: string;
    phone: string;
  };
  total_amount: number;
  breakdown: ReceiptOfferingsSummary[];
  year: string;
}

/**
 * 1. 기부금 영수증 발급용 성도별 연간 합산 데이터 조회 Action
 */
export async function getDonationReceipt(memberId: string, year: string): Promise<DonationReceiptResponse> {
  const supabase = await createClient();
  const startDate = `${year}-01-01`;
  const endDate = `${year}-12-31`;

  // (1) 성도 인적 사항 상세 조회
  const { data: member, error: mError } = await supabase
    .from('members')
    .select('id, name, birthdate, phone, address, position, donation_receipt_no')
    .eq('id', memberId)
    .single();

  if (mError) {
    console.error('getDonationReceipt member query error:', mError);
    throw new Error('성도 교적 정보 조회에 실패했습니다.');
  }

  // (2) 해당 성도의 연간 헌금 목록 일괄 조회 (Inner Join을 통한 수입 계정과목 매핑)
  const { data: offerings, error: oError } = await supabase
    .from('offerings')
    .select(`
      amount,
      offering_date,
      account:finance_accounts(name)
    `)
    .eq('member_id', memberId)
    .gte('offering_date', startDate)
    .lte('offering_date', endDate);

  if (oError) {
    console.error('getDonationReceipt offerings query error:', oError);
    throw new Error('성도의 연간 헌금 내역을 불러오지 못했습니다.');
  }

  // (3) 과목별 집계 연쇄 처리
  const breakdownMap = new Map<string, { count: number; total: number }>();
  let grandTotal = 0;

  offerings?.forEach((off: any) => {
    const accName = off.account?.name || '기타헌금';
    const amt = Number(off.amount);
    grandTotal += amt;

    const current = breakdownMap.get(accName) || { count: 0, total: 0 };
    breakdownMap.set(accName, {
      count: current.count + 1,
      total: current.total + amt,
    });
  });

  const breakdown: ReceiptOfferingsSummary[] = Array.from(breakdownMap.entries()).map(([name, stat]) => ({
    account_name: name,
    count: stat.count,
    total_amount: stat.total,
  }));

  // (4) 고정 교회 행정 정보 매핑
  const church = {
    name: '대한예수교장로회 하늘빛교회',
    representative: '김천국 담임목사',
    registration_no: '123-82-00456', // 종교단체 고유번호 포맷
    address: '서울특별시 서초구 반포대로 123 (하늘빛교회 본당)',
    phone: '02-588-1234',
  };

  return {
    member: member as any,
    church,
    total_amount: grandTotal,
    breakdown,
    year,
  };
}

/**
 * 2. 주보 기재용 금주 주간 재정 집계 조회 Action
 */
export async function getWeeklyBulletinReport(dateStr?: string) {
  const supabase = await createClient();

  // 기준일 설정 (지정되지 않은 경우 오늘)
  const baseDate = dateStr ? new Date(dateStr) : new Date();
  
  // 금주의 월요일부터 주일까지의 기간 계산 (한국적 정서에 부합하는 주일~토요일 또는 월요일~주일 범위 세팅)
  // 여기서는 표준 주일 예배 주간(최근 월요일 ~ 다가오는 일요일) 범위 계산
  const day = baseDate.getDay();
  const diffToMon = baseDate.getDate() - day + (day === 0 ? -6 : 1); // 월요일 계산
  const monday = new Date(baseDate.setDate(diffToMon));
  monday.setHours(0, 0, 0, 0);

  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6); // 일요일 계산
  sunday.setHours(23, 59, 59, 999);

  const startStr = monday.toISOString().substring(0, 10);
  const endStr = sunday.toISOString().substring(0, 10);

  const { data: offerings, error } = await supabase
    .from('offerings')
    .select(`
      amount,
      account:finance_accounts(name)
    `)
    .gte('offering_date', startStr)
    .lte('offering_date', endStr);

  if (error) {
    console.error('getWeeklyBulletinReport offerings error:', error);
    throw new Error('금주 헌금 통계 집계에 실패했습니다.');
  }

  // 헌금 과목별 분할 집계
  const stats: Record<string, { count: number; total: number }> = {};
  let weeklyTotal = 0;

  offerings?.forEach((off: any) => {
    const name = off.account?.name || '기타헌금';
    const amt = Number(off.amount);
    weeklyTotal += amt;

    if (!stats[name]) {
      stats[name] = { count: 0, total: 0 };
    }
    stats[name].count += 1;
    stats[name].total += amt;
  });

  return {
    startDate: startStr,
    endDate: endStr,
    totalAmount: weeklyTotal,
    breakdown: Object.entries(stats).map(([name, val]) => ({
      name,
      count: val.count,
      total: val.total,
    })),
  };
}
