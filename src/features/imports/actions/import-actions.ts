'use server';

import { createClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';

/**
 * 1. 가져오기 매핑을 위한 교인 및 헌금 계정과목 메타데이터 조회
 */
export async function getImportMappings() {
  const supabase = await createClient();

  // (1) 모든 교인 목록 조회 (이름 및 기부금 영수번호 매칭용)
  const { data: members, error: mError } = await supabase
    .from('members')
    .select('id, name, donation_receipt_no')
    .is('deleted_at', null);

  if (mError) {
    console.error('getImportMappings members error:', mError);
    throw new Error('교인 매핑 정보를 불러오지 못했습니다.');
  }

  // (2) 수입 계정과목 목록 조회 (헌금 구분 매칭용)
  const { data: accounts, error: aError } = await supabase
    .from('finance_accounts')
    .select('id, code, name')
    .eq('type', 'Revenue')
    .eq('is_group', false);

  if (aError) {
    console.error('getImportMappings accounts error:', aError);
    throw new Error('헌금 계정과목 매핑 정보를 불러오지 못했습니다.');
  }

  return {
    members: members || [],
    accounts: accounts || [],
  };
}

/**
 * 2. 교인 명부 대량 벌크 삽입 Action
 */
export async function bulkInsertMembers(members: any[]) {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from('members')
    .insert(members)
    .select();

  if (error) {
    console.error('bulkInsertMembers error:', error);
    return {
      success: false,
      error: error.message || '교인 명부 일괄 삽입에 실패했습니다.',
    };
  }

  revalidatePath('/members');
  return {
    success: true,
    count: data?.length || 0,
  };
}

/**
 * 3. 헌금 대장 대량 벌크 삽입 Action
 */
export async function bulkInsertOfferings(offerings: any[]) {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from('offerings')
    .insert(offerings)
    .select();

  if (error) {
    console.error('bulkInsertOfferings error:', error);
    return {
      success: false,
      error: error.message || '헌금 대장 일괄 삽입에 실패했습니다.',
    };
  }

  revalidatePath('/offerings');
  revalidatePath('/finance');
  return {
    success: true,
    count: data?.length || 0,
  };
}
