'use server';

import { createClient } from '@/lib/supabase/server';
import { offeringFormSchema, OfferingFormValues, Offering } from '../schemas/offering-schema';
import { revalidatePath } from 'next/cache';
import { randomUUID } from 'crypto';
import { cookies } from 'next/headers';

const isRealDb = () => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return !!(url && key && !url.includes('localhost') && !url.includes('127.0.0.1'));
};

/**
 * 헌금 수납 대장 조회 Server Action (성도명 조인 포함)
 */
export async function getOfferings(): Promise<{ offerings: Offering[]; totalCount: number }> {
  const supabase = await createClient();
  
  let fiscalYear = '2026';
  try {
    const cookieStore = await cookies();
    fiscalYear = cookieStore.get('active_fiscal_year')?.value || '2026';
  } catch (e) {}

  // 1. 헌금 대장 로드
  const { data: offeringsData, error: offeringsError, count } = await supabase
    .from('offerings')
    .select('*', { count: 'exact' })
    .gte('offering_date', `${fiscalYear}-01-01`)
    .lte('offering_date', `${fiscalYear}-12-31`);

  if (offeringsError) {
    console.error('getOfferings database error:', offeringsError);
    throw new Error('헌금 수납 목록을 조회하는 중 오류가 발생했습니다.');
  }

  const offerings = (offeringsData as Offering[]) || [];

  // 2. 성도 목록 로드하여 메모리 조인 매칭
  const { data: membersData } = await supabase
    .from('members')
    .select('id, name')
    .is('deleted_at', null);

  const memberMap = new Map<string, string>();
  if (membersData) {
    membersData.forEach((m: any) => {
      if (m.id && m.name) {
        memberMap.set(String(m.id), String(m.name));
      }
    });
  }

  const integratedOfferings: Offering[] = offerings.map(offering => {
    const name = offering.member_id ? (memberMap.get(offering.member_id) || '미등록 성도') : '무명';
    return {
      ...offering,
      member_name: name
    };
  });

  // 최신 날짜 역순 정렬
  integratedOfferings.sort((a, b) => b.offering_date.localeCompare(a.offering_date));

  return {
    offerings: integratedOfferings,
    totalCount: count || integratedOfferings.length
  };
}

/**
 * 신규 헌금 기입 및 복식 분개 원장 실시간 자동 전치 Server Action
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
  const offeringId = randomUUID();
  const txId = isRealDb() ? offeringId : `tx-offering-${offeringId}`;

  // 1. 성도 이름 매칭 조회 (적요란 설명 작성을 위함)
  let memberName = '무명';
  const memberId = validatedFields.data.member_id || null;
  if (memberId) {
    const { data: member } = await supabase
      .from('members')
      .select('name')
      .eq('id', memberId)
      .single();
    if (member) {
      memberName = member.name;
    }
  }

  const { offering_type, account_id, amount, offering_date, note } = validatedFields.data;

  // 2. 헌금 데이터 적재
  const { error: offeringError } = await supabase
    .from('offerings')
    .insert([
      {
        id: offeringId,
        member_id: memberId,
        offering_type,
        account_id,
        amount,
        offering_date,
        note: note || null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      }
    ]);

  if (offeringError) {
    console.error('createOffering database error:', offeringError);
    return {
      success: false,
      error: '헌금 정보 저장 중 에러가 발생했습니다.'
    };
  }

  // 3. 복식부기 원장 실시간 전표 기록 (Auto Journal Entry)
  // 적요: "[성도명] 성도 [헌금종류] 수납"
  const description = `${memberName} 성도 ${offering_type} 수납${note ? ` (${note})` : ''}`;
  
  // 전표 헤더 기록
  const { error: txError } = await supabase
    .from('finance_transactions')
    .insert([
      {
        id: txId,
        description,
        transaction_date: offering_date,
        status: 'posted',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      }
    ]);

  if (txError) {
    console.error('createOffering auto-journal transaction error:', txError);
    // 헌금 데이터 롤백
    await supabase.from('offerings').delete().eq('id', offeringId);
    return {
      success: false,
      error: '헌금 수납은 완료되었으나 원장 자동 전기 실패로 취소되었습니다.'
    };
  }

  // 분개 라인 아이템 기록 (차변: 103 보통예금 / 대변: 헌금 계정과목)
  const lineItems = [
    {
      id: randomUUID(),
      transaction_id: txId,
      account_id: '103', // 보통예금
      direction: 'debit',
      amount: amount
    },
    {
      id: randomUUID(),
      transaction_id: txId,
      account_id: account_id, // 십일조, 감사 등 헌금 수익계정
      direction: 'credit',
      amount: amount
    }
  ];

  const { error: linesError } = await supabase
    .from('finance_line_items')
    .insert(lineItems);

  if (linesError) {
    console.error('createOffering auto-journal line items error:', linesError);
    // 롤백 처리
    await supabase.from('finance_transactions').delete().eq('id', txId);
    await supabase.from('offerings').delete().eq('id', offeringId);
    return {
      success: false,
      error: '분개 상세 기입 실패로 헌금 처리가 롤백되었습니다.'
    };
  }

  revalidatePath('/offerings');
  revalidatePath('/reports');
  revalidatePath('/');

  return {
    success: true,
    data: { id: offeringId }
  };
}

/**
 * 헌금 수납 기록 삭제 및 연동 복식부기 전표 Cascade 취소 Server Action
 */
export async function deleteOffering(id: string) {
  const supabase = await createClient();
  const txId = isRealDb() ? id : `tx-offering-${id}`;

  // 1. 연동된 전표 분개 라인 선삭제
  await supabase.from('finance_line_items').delete().eq('transaction_id', txId);

  // 2. 연동된 전표 헤더 삭제
  await supabase.from('finance_transactions').delete().eq('id', txId);

  // 3. 헌금 대장 삭제 (완전 삭제 또는 하드딜리트 처리)
  const { error } = await supabase
    .from('offerings')
    .delete()
    .eq('id', id);

  if (error) {
    console.error('deleteOffering database error:', error);
    return {
      success: false,
      error: '헌금 수납 기록 삭제에 실패했습니다.'
    };
  }

  revalidatePath('/offerings');
  revalidatePath('/reports');
  revalidatePath('/');

  return {
    success: true
  };
}

/**
 * 대용량 헌금 대장 일괄 벌크 등록 & 복식 원장 전기 통합 Server Action
 */
export async function createOfferingsBatch(offeringsList: OfferingFormValues[]) {
  if (!offeringsList || offeringsList.length === 0) {
    return {
      success: false,
      error: '가져올 헌금 수납 데이터가 존재하지 않습니다.'
    };
  }

  const supabase = await createClient();

  // 1. 교인 목록 맵 로드 (성도 이름 식별을 위함)
  const { data: membersData } = await supabase
    .from('members')
    .select('id, name')
    .is('deleted_at', null);

  const memberNameMap = new Map((membersData || []).map((m: any) => [m.id, m.name]));

  const offeringsToInsert: any[] = [];
  const transactionsToInsert: any[] = [];
  const linesToInsert: any[] = [];

  const errors: string[] = [];

  offeringsList.forEach((item, index) => {
    const validated = offeringFormSchema.safeParse(item);
    if (!validated.success) {
      errors.push(`${index + 1}번째 행: 형식 검증 실패`);
      return;
    }

    const { member_id, offering_type, account_id, amount, offering_date, note } = validated.data;
    const isReal = isRealDb();
    const offeringId = isReal ? randomUUID() : `offering-bulk-${randomUUID()}`;
    const txId = isReal ? offeringId : `tx-offering-${offeringId}`;

    const memberIdVal = member_id || null;
    const memberName = memberIdVal ? (memberNameMap.get(memberIdVal) || '미등록 성도') : '무명';

    // 헌금 데이터 추가
    offeringsToInsert.push({
      id: offeringId,
      member_id: memberIdVal,
      offering_type,
      account_id,
      amount,
      offering_date,
      note: note || null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    });

    // 회계 전표 추가
    const description = `${memberName} 성도 ${offering_type} 수납 (일괄등록)`;
    transactionsToInsert.push({
      id: txId,
      description,
      transaction_date: offering_date,
      status: 'posted',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    });

    // 분개 라인 아이템 추가
    linesToInsert.push({
      id: randomUUID(),
      transaction_id: txId,
      account_id: '103', // 보통예금
      direction: 'debit',
      amount: amount
    });
    linesToInsert.push({
      id: randomUUID(),
      transaction_id: txId,
      account_id: account_id,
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

  // 2. 가상 DB에 트랜잭션 단위처럼 순차 인서트 실행
  try {
    const { error: offeringsErr } = await supabase.from('offerings').insert(offeringsToInsert);
    if (offeringsErr) throw offeringsErr;

    const { error: txErr } = await supabase.from('finance_transactions').insert(transactionsToInsert);
    if (txErr) throw txErr;

    const { error: linesErr } = await supabase.from('finance_line_items').insert(linesToInsert);
    if (linesErr) throw linesErr;

    revalidatePath('/offerings');
    revalidatePath('/reports');
    revalidatePath('/');

    return {
      success: true,
      count: offeringsToInsert.length
    };
  } catch (e: any) {
    console.error('createOfferingsBatch catch database error:', e);
    return {
      success: false,
      error: e.message || '데이터베이스 벌크 등록 중 오류가 발생했습니다.'
    };
  }
}

/**
 * 헌금 수납 기록 수정 및 연동 복식부기 전표 자동 갱신 Server Action
 */
export async function updateOffering(id: string, formData: OfferingFormValues) {
  const validatedFields = offeringFormSchema.safeParse(formData);

  if (!validatedFields.success) {
    return {
      success: false,
      error: '입력하신 값의 유효성 검증에 실패했습니다.',
      fieldErrors: validatedFields.error.flatten().fieldErrors,
    };
  }

  const supabase = await createClient();
  const txId = isRealDb() ? id : `tx-offering-${id}`;

  // 1. 성도 이름 매칭 조회
  let memberName = '무명';
  const memberId = validatedFields.data.member_id || null;
  if (memberId) {
    const { data: member } = await supabase
      .from('members')
      .select('name')
      .eq('id', memberId)
      .single();
    if (member) {
      memberName = member.name;
    }
  }

  const { offering_type, account_id, amount, offering_date, note } = validatedFields.data;

  // 2. 헌금 데이터 수정
  const { error: offeringError } = await supabase
    .from('offerings')
    .update({
      member_id: memberId,
      offering_type,
      account_id,
      amount,
      offering_date,
      note: note || null,
      updated_at: new Date().toISOString()
    })
    .eq('id', id);

  if (offeringError) {
    console.error('updateOffering database error:', offeringError);
    return {
      success: false,
      error: '헌금 정보 수정 중 에러가 발생했습니다.'
    };
  }

  // 3. 연동된 복식부기 전표 수정
  const description = `${memberName} 성도 ${offering_type} 수납${note ? ` (${note})` : ''}`;
  const { error: txError } = await supabase
    .from('finance_transactions')
    .update({
      description,
      transaction_date: offering_date,
      updated_at: new Date().toISOString()
    })
    .eq('id', txId);

  if (txError) {
    console.error('updateOffering auto-journal transaction error:', txError);
    return {
      success: false,
      error: '헌금 수납 정보는 수정되었으나 원장 전표 갱신에 실패했습니다.'
    };
  }

  // 4. 분개 라인 아이템 삭제 후 재생성 (갱신 편의를 위함)
  await supabase.from('finance_line_items').delete().eq('transaction_id', txId);

  const lineItems = [
    {
      id: randomUUID(),
      transaction_id: txId,
      account_id: '103', // 보통예금
      direction: 'debit',
      amount: amount
    },
    {
      id: randomUUID(),
      transaction_id: txId,
      account_id: account_id, // 십일조, 감사 등 헌금 수익계정
      direction: 'credit',
      amount: amount
    }
  ];

  const { error: linesError } = await supabase
    .from('finance_line_items')
    .insert(lineItems);

  if (linesError) {
    console.error('updateOffering auto-journal line items error:', linesError);
    return {
      success: false,
      error: '분개 상세 수정 기입 실패로 롤백이 요구될 수 있습니다.'
    };
  }

  revalidatePath('/offerings');
  revalidatePath('/reports');
  revalidatePath('/');

  return {
    success: true
  };
}

export async function batchUpdateOfferings(ids: string[], toAccountId: string, toOfferingType: string) {
  if (!ids || ids.length === 0) {
    return { success: false, error: '수정할 헌금 내역이 선택되지 않았습니다.' };
  }

  const supabase = await createClient();
  let successCount = 0;
  const errors: string[] = [];

  // 교인 명단 맵 로드 (성도 이름 식별)
  const { data: membersData } = await supabase
    .from('members')
    .select('id, name')
    .is('deleted_at', null);
  const memberNameMap = new Map((membersData || []).map((m: any) => [String(m.id), m.name]));

  for (const id of ids) {
    try {
      // 1. 기존 헌금 정보 조회
      const { data: offering, error: loadError } = await supabase
        .from('offerings')
        .select('*')
        .eq('id', id)
        .single();
      
      if (loadError || !offering) {
        errors.push(`ID ${id} 로드 실패: ${loadError?.message || '데이터 없음'}`);
        continue;
      }

      // 2. 성도명 조회
      const memberName = offering.member_id ? (memberNameMap.get(String(offering.member_id)) || '미등록 성도') : '무명';

      // 3. 헌금 데이터 수정
      const { error: offeringError } = await supabase
        .from('offerings')
        .update({
          account_id: toAccountId,
          offering_type: toOfferingType,
          updated_at: new Date().toISOString()
        })
        .eq('id', id);

      if (offeringError) {
        errors.push(`ID ${id} 헌금 업데이트 실패: ${offeringError.message}`);
        continue;
      }

      // 4. 전표 수정
      const isReal = isRealDb();
      const txId = isReal ? id : `tx-offering-${id}`;
      const description = `${memberName} 성도 ${toOfferingType} 수납${offering.note ? ` (${offering.note})` : ''} (일괄수정)`;
      await supabase
        .from('finance_transactions')
        .update({
          description,
          updated_at: new Date().toISOString()
        })
        .eq('id', txId);

      // 5. 분개 라인 아이템 삭제 후 재기입
      await supabase.from('finance_line_items').delete().eq('transaction_id', txId);
      
      const lineItems = [
        {
          id: randomUUID(),
          transaction_id: txId,
          account_id: '103', // 보통예금
          direction: 'debit',
          amount: offering.amount
        },
        {
          id: randomUUID(),
          transaction_id: txId,
          account_id: toAccountId, // 새 헌금 계정
          direction: 'credit',
          amount: offering.amount
        }
      ];

      await supabase.from('finance_line_items').insert(lineItems);
      successCount++;
    } catch (e: any) {
      errors.push(`ID ${id} 처리 중 런타임 오류: ${e.message}`);
    }
  }

  revalidatePath('/offerings');
  revalidatePath('/reports');
  revalidatePath('/');

  return {
    success: errors.length === 0,
    successCount,
    error: errors.length > 0 ? `${errors.length}건 수정 실패` : undefined,
    errors
  };
}

