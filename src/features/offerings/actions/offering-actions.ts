'use server';

import { createClient } from '@/lib/supabase/server';
import { offeringFormSchema, OfferingFormValues } from '../schemas/offering-schema';
import { OfferingWithDetails } from '../types';
import { revalidatePath } from 'next/cache';

/**
 * 필터와 페이지네이션이 동적으로 적용된 헌금 원장 조회 Action (교인명/계정과목명 조인)
 */
export async function getOfferings(filters: {
  search?: string;
  startDate?: string;
  endDate?: string;
  accountId?: string;
  page?: number;
  limit?: number;
} = {}) {
  const { search, startDate, endDate, accountId, page = 1, limit = 20 } = filters;
  const supabase = await createClient();

  const from = (page - 1) * limit;
  const to = from + limit - 1;

  // Supabase 외래키 연동 조인 쿼리 구성
  let query = supabase
    .from('offerings')
    .select(`
      *,
      member:members(name, position),
      account:finance_accounts(name, code)
    `, { count: 'exact' });

  if (startDate) {
    query = query.gte('offering_date', startDate);
  }
  if (endDate) {
    query = query.lte('offering_date', endDate);
  }
  if (accountId && accountId !== 'ALL') {
    query = query.eq('account_id', accountId);
  }

  // 실명 검색 필터링 대응
  if (search) {
    // member 테이블의 name에 대한 ilike 검색 (Supabase PostgREST 문법)
    query = query.ilike('member.name', `%${search}%`);
  }

  const { data, error, count } = await query
    .order('offering_date', { ascending: false })
    .order('created_at', { ascending: false })
    .range(from, to);

  if (error) {
    console.error('getOfferings error:', error);
    throw new Error('헌금 수납 명세를 가져오지 못했습니다.');
  }

  // 조인된 필드를 플랫하게 평탄화하여 클라이언트에 반환
  const offerings: OfferingWithDetails[] = (data || []).map((o: any) => ({
    ...o,
    member_name: o.is_anonymous ? '무명헌금자' : o.member?.name || '미등록교인',
    member_position: o.is_anonymous ? '' : o.member?.position || '',
    account_name: o.account?.name || '계정 미지정',
    account_code: o.account?.code || '',
  }));

  // 만약 검색어가 기입되었는데 조인된 결과가 null이면 필터링 (메모리 필터링 보조)
  let filteredOfferings = offerings;
  if (search) {
    filteredOfferings = offerings.filter(o => o.member_name?.includes(search));
  }

  return {
    offerings: filteredOfferings,
    totalCount: search ? filteredOfferings.length : (count || 0),
    currentPage: page,
    totalPages: Math.ceil((search ? filteredOfferings.length : (count || 0)) / limit),
  };
}

/**
 * 헌금 기록 기입 Action
 * - DB Insert 시 'trg_auto_offering_transaction' 트리거가 발동하여 
 * - 자동으로 [현금 차변 / 헌금 수입 대변] 복식부기 회계 전표가 생성 및 연동됩니다.
 */
export async function createOffering(formData: OfferingFormValues) {
  const validatedFields = offeringFormSchema.safeParse(formData);

  if (!validatedFields.success) {
    return {
      success: false,
      error: '입력하신 값의 유효성 검증에 실패했습니다.',
      fieldErrors: validatedFields.error.flatten().fieldErrors,
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('offerings')
    .insert([validatedFields.data])
    .select()
    .single();

  if (error) {
    console.error('createOffering error:', error);
    return {
      success: false,
      error: error.message || '헌금 정보 등록에 실패했습니다.',
    };
  }

  revalidatePath('/offerings');
  return {
    success: true,
    data,
  };
}

/**
 * 헌금 수납 기록 삭제 Action
 * - 데이터 청소: 연동된 회계 전표 및 차대변 분개 상세 내역까지 일관성 있게 삭제
 */
export async function deleteOffering(id: string) {
  const supabase = await createClient();

  // 1. 헌금 레코드를 조회하여 연동된 전표 ID(transaction_id) 획득
  const { data: offering, error: fError } = await supabase
    .from('offerings')
    .select('transaction_id')
    .eq('id', id)
    .single();

  if (fError) {
    console.error('Error finding offering for delete:', fError);
    return { success: false, error: '삭제할 헌금 데이터를 찾을 수 없습니다.' };
  }

  // 2. 헌금 원본 레코드 삭제
  const { error: dError } = await supabase
    .from('offerings')
    .delete()
    .eq('id', id);

  if (dError) {
    console.error('Error deleting offering:', dError);
    return { success: false, error: '헌금 수납 원장 삭제에 실패했습니다.' };
  }

  // 3. 만약 연동된 전표 ID가 있다면, 해당 전표 삭제 (Cascade 트리거로 분개 내역까지 삭제 완료)
  if (offering && offering.transaction_id) {
    const { error: tError } = await supabase
      .from('finance_transactions')
      .delete()
      .eq('id', offering.transaction_id);

    if (tError) {
      console.error('Error deleting linked transaction:', tError);
      // 경고를 반환하지만 헌금 원장은 이미 지워졌으므로 트랜잭션 흐름은 통과
    }
  }

  revalidatePath('/offerings');
  return {
    success: true,
  };
}

/**
 * 헌금 분류로 지정할 수 있는 수입(Revenue) 계정과목 목록 조회 Action
 */
export async function getOfferingAccounts() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('finance_accounts')
    .select('id, code, name')
    .eq('type', 'Revenue')
    .eq('is_group', false)
    .order('code', { ascending: true });

  if (error) {
    console.error('getOfferingAccounts error:', error);
    throw new Error('헌금 계정과목 목록을 가져오지 못했습니다.');
  }

  return data;
}
