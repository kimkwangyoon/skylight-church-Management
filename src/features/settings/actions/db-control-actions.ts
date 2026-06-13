'use server';

import { resetDb, readDb, writeDb } from '@/lib/supabase/mock-db';
import { revalidatePath } from 'next/cache';


/**
 * 전산망 데이터베이스 초기화 Server Action
 * @param mode 'demo' (시연자료 복구) | 'real' (실제자료 0으로 포맷)
 */
export async function resetDatabaseAction(mode: 'demo' | 'real') {
  try {
    const result = resetDb(mode);
    
    if (result.success) {
      // 시스템 캐시 전면 무효화 및 갱신 전파
      revalidatePath('/');
      revalidatePath('/members');
      revalidatePath('/offerings');
      revalidatePath('/reports');
      revalidatePath('/settings');
      revalidatePath('/expenses');
      return { success: true };
    } else {
      return { success: false, error: result.error || '초기화 실행 중 오류가 발생했습니다.' };
    }
  } catch (e: any) {
    console.error(`Error resetting database (${mode}):`, e);
    return { success: false, error: e.message || '서버 통신 중 심각한 예외가 발생했습니다.' };
  }
}

/**
 * 특정 사역 회기(연도)의 재정 데이터(헌금 대장, 회계 전표, 분개 라인) 일괄 삭제 Server Action
 * @param year 삭제할 회기 연도 (예: '2026')
 * @param mode 'demo' | 'real'
 */
export async function deleteDataByFiscalYearAction(year: string, mode: 'demo' | 'real') {
  try {
    const db = readDb(mode) as any;
    
    const startDay = `${year}-01-01`;
    const endDay = `${year}-12-31`;
    
    // 1. 해당 연도의 회계 전표 및 외래키 연쇄 분개 라인 추출
    const transactionsToDelete = (db.finance_transactions || []).filter(
      (tx: any) => tx.transaction_date && tx.transaction_date >= startDay && tx.transaction_date <= endDay
    );
    const txIdsToDelete = new Set(transactionsToDelete.map((tx: any) => tx.id));
    
    // 2. 해당 회계 전표에 연결된 분개 라인 아이템 삭제
    const initialLineItemsCount = db.finance_line_items?.length || 0;
    db.finance_line_items = (db.finance_line_items || []).filter(
      (li: any) => !txIdsToDelete.has(li.transaction_id)
    );
    const deletedLineItemsCount = initialLineItemsCount - db.finance_line_items.length;
    
    // 3. 해당 회계 전표 삭제
    const initialTransactionsCount = db.finance_transactions?.length || 0;
    db.finance_transactions = (db.finance_transactions || []).filter(
      (tx: any) => !txIdsToDelete.has(tx.id)
    );
    const deletedTransactionsCount = initialTransactionsCount - db.finance_transactions.length;
    
    // 4. 해당 연도의 헌금 수납 내역 삭제
    const initialOfferingsCount = db.offerings?.length || 0;
    db.offerings = (db.offerings || []).filter(
      (off: any) => !(off.offering_date && off.offering_date >= startDay && off.offering_date <= endDay)
    );
    const deletedOfferingsCount = initialOfferingsCount - db.offerings.length;
    
    // 변경 데이터 파일 기록 저장
    writeDb(mode, db);
    
    // 전산망 캐시 무효화 및 브라우저 클라이언트 갱신 전파
    revalidatePath('/');
    revalidatePath('/members');
    revalidatePath('/offerings');
    revalidatePath('/expenses');
    revalidatePath('/reports');
    revalidatePath('/settings');
    
    return {
      success: true,
      offeringsCount: deletedOfferingsCount,
      transactionsCount: deletedTransactionsCount,
      lineItemsCount: deletedLineItemsCount
    };
  } catch (e: any) {
    console.error(`Error deleting data by fiscal year (${year}, ${mode}):`, e);
    return { success: false, error: e.message || '회기별 데이터 삭제 처리 중 오류가 발생했습니다.' };
  }
}

/**
 * 특정 날짜 기간의 재정 데이터(헌금 대장, 회계 전표, 분개 라인) 일괄 삭제 Server Action
 * @param startDate 시작일 (예: '2026-05-01')
 * @param endDate 종료일 (예: '2026-05-15')
 * @param mode 'demo' | 'real'
 */
export async function deleteDataByDateRangeAction(startDate: string, endDate: string, mode: 'demo' | 'real') {
  try {
    const db = readDb(mode) as any;
    
    // 1. 해당 기간의 회계 전표 및 외래키 연쇄 분개 라인 추출
    const transactionsToDelete = (db.finance_transactions || []).filter(
      (tx: any) => tx.transaction_date && tx.transaction_date >= startDate && tx.transaction_date <= endDate
    );
    const txIdsToDelete = new Set(transactionsToDelete.map((tx: any) => tx.id));
    
    // 2. 해당 회계 전표에 연결된 분개 라인 아이템 삭제
    const initialLineItemsCount = db.finance_line_items?.length || 0;
    db.finance_line_items = (db.finance_line_items || []).filter(
      (li: any) => !txIdsToDelete.has(li.transaction_id)
    );
    const deletedLineItemsCount = initialLineItemsCount - db.finance_line_items.length;
    
    // 3. 해당 회계 전표 삭제
    const initialTransactionsCount = db.finance_transactions?.length || 0;
    db.finance_transactions = (db.finance_transactions || []).filter(
      (tx: any) => !txIdsToDelete.has(tx.id)
    );
    const deletedTransactionsCount = initialTransactionsCount - db.finance_transactions.length;
    
    // 4. 해당 기간의 헌금 수납 내역 삭제
    const initialOfferingsCount = db.offerings?.length || 0;
    db.offerings = (db.offerings || []).filter(
      (off: any) => !(off.offering_date && off.offering_date >= startDate && off.offering_date <= endDate)
    );
    const deletedOfferingsCount = initialOfferingsCount - db.offerings.length;
    
    // 변경 데이터 파일 기록 저장
    writeDb(mode, db);
    
    // 전산망 캐시 무효화 및 브라우저 클라이언트 갱신 전파
    revalidatePath('/');
    revalidatePath('/members');
    revalidatePath('/offerings');
    revalidatePath('/expenses');
    revalidatePath('/reports');
    revalidatePath('/settings');
    
    return {
      success: true,
      offeringsCount: deletedOfferingsCount,
      transactionsCount: deletedTransactionsCount,
      lineItemsCount: deletedLineItemsCount
    };
  } catch (e: any) {
    console.error(`Error deleting data by date range (${startDate} ~ ${endDate}, ${mode}):`, e);
    return { success: false, error: e.message || '기간별 데이터 삭제 처리 중 오류가 발생했습니다.' };
  }
}


