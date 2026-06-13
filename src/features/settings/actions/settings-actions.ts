'use server';

import { createClient } from '@/lib/supabase/server';
import { 
  churchInfoFormSchema, ChurchInfoFormValues, ChurchInfo,
  systemUserFormSchema, SystemUserFormValues, SystemUser 
} from '../schemas/settings-schema';
import { revalidatePath } from 'next/cache';
import { randomUUID } from 'crypto';

/**
 * 교회 기본 설정 프로필 조회 Server Action
 */
export async function getChurchInfo(): Promise<ChurchInfo> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('church_info')
    .select('*')
    .eq('id', 1)
    .maybeSingle();

  if (error) {
    console.error('getChurchInfo database error:', error);
    throw new Error('교회 정보를 조회하지 못했습니다.');
  }

  // 데이터가 존재하지 않을 때 default 객체 생성 및 리턴
  if (!data) {
    const defaultInfo = {
      id: 1,
      church_name: '하늘빛교회',
      business_number: '105-82-62841',
      representative_name: '김광윤 담임목사',
      address: '서울시 마포구 독막로 12',
      phone: '02-123-4567',
      seal_image_url: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };
    // DB에 기본 데이터 저장 시도
    await supabase.from('church_info').insert([defaultInfo]);
    return defaultInfo as ChurchInfo;
  }

  return data as ChurchInfo;
}

/**
 * 교회 기본 설정 프로필 수정 Server Action
 */
export async function updateChurchInfo(formData: ChurchInfoFormValues) {
  const validatedFields = churchInfoFormSchema.safeParse(formData);

  if (!validatedFields.success) {
    return {
      success: false,
      error: '입력된 정보의 유효성 검증에 실패했습니다.',
      fieldErrors: validatedFields.error.flatten().fieldErrors,
    };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from('church_info')
    .update({
      ...validatedFields.data,
      updated_at: new Date().toISOString(),
    })
    .eq('id', 1);

  if (error) {
    console.error('updateChurchInfo database error:', error);
    return {
      success: false,
      error: '데이터베이스 저장 중 오류가 발생했습니다.',
    };
  }

  revalidatePath('/settings');
  revalidatePath('/');
  return {
    success: true,
  };
}

/**
 * 행정 사용자 및 권한 관리 대장 조회 Server Action
 */
export async function getSystemUsers(): Promise<SystemUser[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('system_users')
    .select('*')
    .order('created_at', { ascending: true });

  if (error) {
    console.error('getSystemUsers database error:', error);
    throw new Error('행정 사용자 대장을 조회하지 못했습니다.');
  }

  return (data as SystemUser[]) || [];
}

/**
 * 신규 행정 사용자 추가 Server Action
 */
export async function createSystemUser(formData: SystemUserFormValues) {
  const validatedFields = systemUserFormSchema.safeParse(formData);

  if (!validatedFields.success) {
    return {
      success: false,
      error: '형식 검증에 실패했습니다.',
      fieldErrors: validatedFields.error.flatten().fieldErrors,
    };
  }

  const supabase = await createClient();
  const newId = `user-${randomUUID()}`;

  const { error } = await supabase
    .from('system_users')
    .insert([
      {
        id: newId,
        ...validatedFields.data,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }
    ]);

  if (error) {
    console.error('createSystemUser database error:', error);
    return {
      success: false,
      error: '행정 사용자 정보 저장 중 오류가 발생했습니다.',
    };
  }

  revalidatePath('/settings');
  return {
    success: true,
  };
}

/**
 * 행정 사용자 권한 삭제 Server Action
 */
export async function deleteSystemUser(id: string) {
  const supabase = await createClient();
  const { error } = await supabase
    .from('system_users')
    .delete()
    .eq('id', id);

  if (error) {
    console.error('deleteSystemUser database error:', error);
    return {
      success: false,
      error: '행정 사용자를 삭제하지 못했습니다.',
    };
  }

  revalidatePath('/settings');
  return {
    success: true,
  };
}
