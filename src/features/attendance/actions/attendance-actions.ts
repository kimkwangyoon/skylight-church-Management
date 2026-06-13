'use server';

import { createClient } from '@/lib/supabase/server';
import { bulkAttendanceSchema, BulkAttendanceInput } from '../schemas/attendance-schema';
import { MemberAttendanceState } from '../types';
import { revalidatePath } from 'next/cache';

/**
 * 특정 일자 및 예배/부서 구분에 해당하는 완전한 출석부 그리드 데이터 도출 Action
 * - 교인 명부(Active)를 기본 소스로 삼아, 기 존재 기록이 있다면 맵핑하고 없으면 기본값(ABSENT/결석) 매핑
 */
export async function getAttendanceSheet(date: string, eventType: string): Promise<MemberAttendanceState[]> {
  const supabase = await createClient();

  // 1. 모든 활성 교인 정보 조회
  const { data: members, error: mError } = await supabase
    .from('members')
    .select('id, name, position')
    .eq('status', '활동')
    .is('deleted_at', null)
    .order('name', { ascending: true });

  if (mError) {
    console.error('Error fetching members:', mError);
    throw new Error('교인 목록을 가져오지 못했습니다.');
  }

  // 2. 해당 일자 및 부서/예배에 기입된 기존 출석 기록 조회
  const { data: attendance, error: aError } = await supabase
    .from('attendance')
    .select('id, member_id, status, memo')
    .eq('event_date', date)
    .eq('event_type', eventType);

  if (aError) {
    console.error('Error fetching attendance:', aError);
    throw new Error('출석부 기록을 가져오지 못했습니다.');
  }

  // 3. 기존 기록을 member_id 기준으로 O(1) 해시 매핑
  const recordMap = new Map<string, { id: string; status: 'ATTEND' | 'ABSENT' | 'LATE'; memo: string | null }>();
  attendance?.forEach((rec: any) => {
    recordMap.set(rec.member_id, {
      id: rec.id,
      status: rec.status as any,
      memo: rec.memo
    });
  });

  // 4. 활성 교인 명단과 출석 상태를 결합하여 최종 그리드 구조 반환
  return members.map((m: any) => {
    const existing = recordMap.get(m.id);
    return {
      memberId: m.id,
      memberName: m.name,
      position: m.position,
      status: existing ? existing.status : 'ABSENT', // 기입되지 않은 상태는 'ABSENT(결석)'가 디폴트
      memo: existing?.memo || '',
      recordId: existing?.id
    };
  });
}

/**
 * 출석 체크 장부의 대량 기록을 트랜잭션 방식으로 원클릭 일괄 삽입/수정(Upsert)하는 Action
 */
export async function saveBulkAttendance(formData: BulkAttendanceInput) {
  const validated = bulkAttendanceSchema.safeParse(formData);
  if (!validated.success) {
    return {
      success: false,
      error: '출석부 데이터의 규격이 올바르지 않습니다.',
      fieldErrors: validated.error.flatten().fieldErrors,
    };
  }

  const supabase = await createClient();
  const { records } = validated.data;

  // Supabase upsert는 id가 매치될 경우 UPDATE, 없으면 INSERT를 병렬로 한 번에 처리합니다.
  const upsertData = records.map(rec => ({
    id: rec.id || undefined, // undefined인 경우 신규 레코드 삽입
    member_id: rec.member_id,
    event_date: rec.event_date,
    event_type: rec.event_type,
    status: rec.status,
    memo: rec.memo || null,
  }));

  const { error } = await supabase
    .from('attendance')
    .upsert(upsertData, { onConflict: 'id' });

  if (error) {
    console.error('Error saving bulk attendance:', error);
    return {
      success: false,
      error: error.message || '출석부 일괄 저장에 실패했습니다.',
    };
  }

  revalidatePath('/attendance');
  return {
    success: true,
  };
}
