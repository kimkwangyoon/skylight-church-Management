'use server';

import { createClient } from '@/lib/supabase/server';
import { visitationFormSchema, VisitationFormValues } from '../schemas/visitation-schema';
import { Visitation } from '../types';
import { revalidatePath } from 'next/cache';

/**
 * 1. 필터 및 페이지네이션 통합 심방 기록 목록 조회 Action
 */
export async function getVisitations(filters: {
  search?: string;
  visit_type?: string;
  startDate?: string;
  endDate?: string;
  page?: number;
  limit?: number;
} = {}) {
  const { search, visit_type, startDate, endDate, page = 1, limit = 10 } = filters;
  const supabase = await createClient();

  const from = (page - 1) * limit;
  const to = from + limit - 1;

  // (1) 성도 이름 검색 대응: 매칭되는 교인 ID 목록 1차 확보
  let memberIds: string[] = [];
  let isSearchActive = false;

  if (search && search.trim() !== '') {
    isSearchActive = true;
    const { data: matchedMembers } = await supabase
      .from('members')
      .select('id')
      .ilike('name', `%${search}%`)
      .is('deleted_at', null);

    memberIds = matchedMembers?.map((m: any) => m.id) || [];
    if (memberIds.length === 0) {
      // 매칭되는 성도가 전혀 없을 경우 조회 결과가 0건이 되도록 더미 UUID 세팅
      memberIds = ['00000000-0000-0000-0000-000000000000'];
    }
  }

  // (2) 심방 기록 메인 쿼리 세팅 (성도 명적 Inner Join)
  let query = supabase
    .from('visitations')
    .select(`
      *,
      member:members(name, position)
    `, { count: 'exact' });

  if (isSearchActive) {
    query = query.in('member_id', memberIds);
  }
  if (visit_type && visit_type !== 'ALL') {
    query = query.eq('visit_type', visit_type);
  }
  if (startDate) {
    query = query.gte('visit_date', startDate);
  }
  if (endDate) {
    query = query.lte('visit_date', endDate);
  }

  const { data, error, count } = await query
    .order('visit_date', { ascending: false })
    .order('created_at', { ascending: false })
    .range(from, to);

  if (error) {
    console.error('getVisitations error:', error);
    throw new Error('심방 기록을 불러오지 못했습니다.');
  }

  // 데이터 평탄화 매핑
  const visitations: Visitation[] = (data || []).map((v: any) => ({
    ...v,
    member_name: v.member?.name || '기록불가',
    member_position: v.member?.position || '성도',
  }));

  return {
    visitations,
    totalCount: count || 0,
    currentPage: page,
    totalPages: Math.ceil((count || 0) / limit),
  };
}

/**
 * 2. 신규 심방 기록 기입 Action
 */
export async function createVisitation(formData: VisitationFormValues) {
  const validatedFields = visitationFormSchema.safeParse(formData);

  if (!validatedFields.success) {
    return {
      success: false,
      error: '입력하신 값의 유효성 검증에 실패했습니다.',
      fieldErrors: validatedFields.error.flatten().fieldErrors,
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('visitations')
    .insert([validatedFields.data])
    .select()
    .single();

  if (error) {
    console.error('createVisitation error:', error);
    return {
      success: false,
      error: error.message || '심방 기록 등록 중 DB 에러가 발생했습니다.',
    };
  }

  revalidatePath('/visitations');
  return {
    success: true,
    data: data as Visitation,
  };
}

/**
 * 3. 기존 심방 기록 정보 편집 Action
 */
export async function updateVisitation(id: string, formData: Partial<VisitationFormValues>) {
  const supabase = await createClient();
  const schema = visitationFormSchema.partial();
  const validatedFields = schema.safeParse(formData);

  if (!validatedFields.success) {
    return {
      success: false,
      error: '입력값 유효성 검증에 실패했습니다.',
      fieldErrors: validatedFields.error.flatten().fieldErrors,
    };
  }

  const { data, error } = await supabase
    .from('visitations')
    .update({
      ...validatedFields.data,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)
    .select()
    .single();

  if (error) {
    console.error('updateVisitation error:', error);
    return {
      success: false,
      error: error.message || '심방 내역 수정에 실패했습니다.',
    };
  }

  revalidatePath('/visitations');
  return {
    success: true,
    data: data as Visitation,
  };
}

/**
 * 4. 심방 기록 소거 Action
 */
export async function deleteVisitation(id: string) {
  const supabase = await createClient();
  const { error } = await supabase
    .from('visitations')
    .delete()
    .eq('id', id);

  if (error) {
    console.error('deleteVisitation error:', error);
    return {
      success: false,
      error: '심방 기록 삭제에 실패했습니다.',
    };
  }

  revalidatePath('/visitations');
  return {
    success: true,
  };
}
