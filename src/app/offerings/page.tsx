'use client';

import React, { useState } from 'react';
import OfferingTable from '@/features/offerings/components/offering-table';
import OfferingForm from '@/features/offerings/components/offering-form';
import { createOffering } from '@/features/offerings/actions/offering-actions';
import { useQueryClient } from '@tanstack/react-query';

export default function OfferingsPage() {
  const queryClient = useQueryClient();
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleAddNewClick = () => {
    setIsFormOpen(true);
  };

  const handleFormSubmit = async (values: any) => {
    setIsSubmitting(true);
    try {
      const result = await createOffering(values);

      if (result.success) {
        // Query 캐시 무효화 -> 헌금 리스트와 재정 원장 실시간 동기화
        queryClient.invalidateQueries({ queryKey: ['offerings'] });
        queryClient.invalidateQueries({ queryKey: ['finance'] });
        
        setIsFormOpen(false);
        alert('헌금 수납 기록이 전표에 성공적으로 연동 기입되었습니다!');
        return { success: true };
      } else {
        alert(result.error || '수납 중 오류가 발생했습니다.');
        return { success: false, error: result.error };
      }
    } catch (err: any) {
      alert('서버 처리 오류가 발생했습니다: ' + err.message);
      return { success: false, error: err.message };
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex-1 w-full max-w-7xl mx-auto p-4 md:p-8 space-y-8">
      {/* 1. 네비게이션 헤더 */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-900 pb-6">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-500 uppercase tracking-wider mb-2">
            <span>🏛️</span> 하늘빛교회 ERP <span>&gt;</span> 재정본부 <span>&gt;</span> 헌금원장
          </div>
          <h1 className="text-3xl font-extrabold text-slate-100 tracking-tight flex items-center gap-2">
            헌금 수납 대장 및 전표 연동
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            교인의 헌금(십일조, 주일헌금 등) 수납 내역을 기입하면, 회계 시스템에 [현금 차변 / 헌금 수입 대변] 복식 전표가 자동으로 기록됩니다.
          </p>
        </div>
        
        {/* 수납 기입 단추 그룹 */}
        <div className="flex items-center gap-3 md:self-end">
          <a
            href="/imports"
            className="px-4 py-2.5 rounded-lg border border-slate-800 hover:border-slate-700 bg-slate-900/40 text-slate-300 hover:text-slate-100 font-bold focus:outline-none transition-all duration-200 text-sm flex items-center justify-center gap-1.5"
          >
            <span>📥</span> 엑셀 대량 가져오기
          </a>
          <button
            onClick={handleAddNewClick}
            className="px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold focus:outline-none focus:ring-2 focus:ring-amber-500 transition-all duration-200 text-sm flex items-center justify-center gap-2 shadow-lg shadow-amber-500/10"
          >
            <span>🪙</span> 신규 헌금 수납 기입
          </button>
        </div>
      </div>

      {/* 2. 헌금 대장 리스트 */}
      <OfferingTable />

      {/* 3. 모달 레이어 다이얼로그 (헌금 수납 양식) */}
      {isFormOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          {/* 어두운 배경 오버레이 */}
          <div 
            className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm cursor-pointer" 
            onClick={() => setIsFormOpen(false)}
          />
          
          {/* 모달 윈도우 */}
          <div className="relative w-full max-w-xl rounded-2xl border border-slate-800 bg-slate-950 p-6 md:p-8 shadow-2xl shadow-slate-950/50 max-h-[90vh] overflow-y-auto animate-fade-in">
            {/* 모달 헤더 */}
            <div className="flex items-center justify-between border-b border-slate-900 pb-4 mb-6">
              <h2 className="text-xl font-bold text-slate-100 flex items-center gap-2">
                <span>🪙</span> 신규 헌금 수납 기록
              </h2>
              <button 
                onClick={() => setIsFormOpen(false)}
                className="text-slate-500 hover:text-slate-300 focus:outline-none transition-colors"
              >
                ✕
              </button>
            </div>

            {/* 헌금 수납 폼 */}
            <OfferingForm 
              onSubmit={handleFormSubmit} 
              onCancel={() => setIsFormOpen(false)}
              isLoading={isSubmitting}
            />
          </div>
        </div>
      )}
    </div>
  );
}
