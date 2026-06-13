'use server';

import { createClient } from '@/lib/supabase/server';
import { memberFormSchema, MemberFormValues } from '../schemas/member-schema';
import { Member } from '../types';
import { revalidatePath } from 'next/cache';

/**
 * 필터와 페이지네이션이 동적으로 연동되는 교인 목록 조회 Action
 */
export async function getMembers(filters: {
  search?: string;
  position?: string;
  status?: string;
  page?: number;
  limit?: number;
} = {}) {
  const { search, position, status, page = 1, limit = 20 } = filters;
  const supabase = await createClient();
  
  const from = (page - 1) * limit;
  const to = from + limit - 1;
  
  let query = supabase
    .from('members')
    .select('*', { count: 'exact' })
    .is('deleted_at', null);

  if (search) {
    query = query.ilike('name', `%${search}%`);
  }
  if (position && position !== 'ALL') {
    query = query.eq('position', position);
  }
  if (status && status !== 'ALL') {
    query = query.eq('status', status);
  }
  
  const { data, error, count } = await query
    .order('name', { ascending: true })
    .range(from, to);

  if (error) {
    console.error('getMembers error:', error);
    throw new Error('교인 목록 조회에 실패했습니다.');
  }

  return {
    members: (data as Member[]) || [],
    totalCount: count || 0,
    currentPage: page,
    totalPages: Math.ceil((count || 0) / limit),
  };
}

/**
 * 특정 교인의 고유 ID로 상세 정보 조회 Action
 */
export async function getMemberById(id: string): Promise<Member> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('members')
    .select('*')
    .eq('id', id)
    .is('deleted_at', null)
    .single();

  if (error) {
    console.error('getMemberById error:', error);
    throw new Error('교인 정보 상세 조회에 실패했습니다.');
  }

  return data as Member;
}

/**
 * Zod 검증 기반 신규 교인 등록 Action
 */
export async function createMember(formData: MemberFormValues) {
  const validatedFields = memberFormSchema.safeParse(formData);

  if (!validatedFields.success) {
    return {
      success: false,
      error: '입력하신 값의 유효성 검증에 실패했습니다.',
      fieldErrors: validatedFields.error.flatten().fieldErrors,
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('members')
    .insert([validatedFields.data])
    .select()
    .single();

  if (error) {
    console.error('createMember error:', error);
    return {
      success: false,
      error: error.message || '데이터베이스 저장 중 오류가 발생했습니다.',
    };
  }

  revalidatePath('/members');
  return {
    success: true,
    data: data as Member,
  };
}

/**
 * Zod 부분 검증 기반 기존 교인 정보 업데이트 Action
 */
export async function updateMember(id: string, formData: Partial<MemberFormValues>) {
  const supabase = await createClient();
  
  const schema = memberFormSchema.partial();
  const validatedFields = schema.safeParse(formData);

  if (!validatedFields.success) {
    return {
      success: false,
      error: '입력값 유효성 검증에 실패했습니다.',
      fieldErrors: validatedFields.error.flatten().fieldErrors,
    };
  }

  const { data, error } = await supabase
    .from('members')
    .update({
      ...validatedFields.data,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)
    .select()
    .single();

  if (error) {
    console.error('updateMember error:', error);
    return {
      success: false,
      error: error.message || '교인 정보 수정 중 오류가 발생했습니다.',
    };
  }

  revalidatePath('/members');
  return {
    success: true,
    data: data as Member,
  };
}

/**
 * Soft Delete 방식의 교인 정보 가상 삭제 Action (deleted_at 타임스탬프 마킹)
 */
export async function deleteMember(id: string) {
  const supabase = await createClient();
  
  const { error } = await supabase
    .from('members')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id);

  if (error) {
    console.error('deleteMember error:', error);
    return {
      success: false,
      error: '교적 삭제에 실패했습니다.',
    };
  }

  revalidatePath('/members');
  return {
    success: true,
  };
}
