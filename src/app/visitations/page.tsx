'use client';

import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import VisitationTable from '@/features/visitations/components/visitation-table';
import VisitationForm from '@/features/visitations/components/visitation-form';
import { createVisitation, updateVisitation } from '@/features/visitations/actions/visitation-actions';
import { Visitation } from '@/features/visitations/types';

export default function VisitationsPage() {
  const queryClient = useQueryClient();
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<Visitation | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // 실시간 요약 통계를 위해 전체 심방 목록 조회 (무필터)
  const { data: summaryData } = useQuery({
    queryKey: ['visitations-summary-stats'],
    queryFn: () => getVisitations({ page: 1, limit: 1000 }), // 전체 집계용
  });

  const allVisits = summaryData?.visitations || [];

  // 요약 메트릭 계산
  const totalVisits = summaryData?.totalCount || 0;

  // 당월 심방 횟수 집계
  const currentMonthStr = new Date().toISOString().substring(0, 7); // YYYY-MM
  const visitsThisMonth = allVisits.filter(v => v.visit_date.startsWith(currentMonthStr)).length;

  // 병원/위로 심방 집중 집계
  const criticalVisits = allVisits.filter(v => v.visit_type === '병환심방' || v.visit_type === '위로심방').length;

  // 가장 최근 심방 성도명
  const lastVisitedName = allVisits.length > 0 ? allVisits[0].member_name : '-';

  const handleEditClick = (record: Visitation) => {
    setEditingRecord(record);
    setIsFormOpen(true);
  };

  const handleAddNewClick = () => {
    setEditingRecord(null);
    setIsFormOpen(true);
  };

  const handleFormSubmit = async (values: any) => {
    setIsSubmitting(true);
    try {
      let result;
      if (editingRecord) {
        result = await updateVisitation(editingRecord.id, values);
      } else {
        result = await createVisitation(values);
      }

      if (result.success) {
        // Query 캐시 무효화 -> 심방 리스트 및 대시보드 지표 동기화
        queryClient.invalidateQueries({ queryKey: ['visitations'] });
        queryClient.invalidateQueries({ queryKey: ['visitations-summary-stats'] });
        
        setIsFormOpen(false);
        setEditingRecord(null);
        alert(editingRecord ? '심방 목양 카드가 수정되었습니다.' : '새 심방 상담 일지가 안전하게 보존되었습니다!');
        return { success: true };
      } else {
        alert(result.error || '저장 중 오류가 발생했습니다.');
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
            <span>🏛️</span> 하늘빛교회 ERP <span>&gt;</span> 목양본부 <span>&gt;</span> 심방관리
          </div>
          <h1 className="text-3xl font-extrabold text-slate-100 tracking-tight flex items-center gap-2">
            심방 및 목양 상담 대장
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            교역자들이 성도들의 가정을 방문해 나눈 상담 요지와 성경 말씀, 기도 제목을 체계적으로 보존하고 추적합니다.
          </p>
        </div>
      </div>

      {/* 2. 실시간 대시보드 메트릭 카드 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* 누적 심방 */}
        <div className="p-5 rounded-2xl border border-slate-900 bg-slate-950/40 backdrop-blur-md flex items-center gap-4">
          <div className="p-3 rounded-xl bg-slate-900 border border-slate-850 text-xl text-blue-400">📁</div>
          <div>
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">누적 심방 횟수</span>
            <span className="text-base font-extrabold font-mono text-slate-100 block mt-0.5">
              {totalVisits} 회
            </span>
          </div>
        </div>

        {/* 이달의 심방 */}
        <div className="p-5 rounded-2xl border border-slate-900 bg-slate-950/40 backdrop-blur-md flex items-center gap-4">
          <div className="p-3 rounded-xl bg-slate-900 border border-slate-850 text-xl text-amber-500">📅</div>
          <div>
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">이달의 심방 (당월)</span>
            <span className="text-base font-extrabold font-mono text-amber-500 block mt-0.5">
              {visitsThisMonth} 회
            </span>
          </div>
        </div>

        {/* 위로/병환 심방 */}
        <div className="p-5 rounded-2xl border border-slate-900 bg-slate-950/40 backdrop-blur-md flex items-center gap-4">
          <div className="p-3 rounded-xl bg-slate-900 border border-slate-850 text-xl text-red-400">🏥</div>
          <div>
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">위로 / 병환 심방</span>
            <span className="text-base font-extrabold font-mono text-slate-100 block mt-0.5">
              {criticalVisits} 회
            </span>
          </div>
        </div>

        {/* 최근 방문 성도 */}
        <div className="p-5 rounded-2xl border border-slate-900 bg-slate-950/40 backdrop-blur-md flex items-center gap-4">
          <div className="p-3 rounded-xl bg-slate-900 border border-slate-850 text-xl text-purple-400">👤</div>
          <div>
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">최근 심방 대상자</span>
            <span className="text-sm font-extrabold text-slate-200 truncate max-w-[120px] block mt-1">
              {lastVisitedName} 성도님
            </span>
          </div>
        </div>
      </div>

      {/* 3. 심방 명세 목록 조회 */}
      <div className="space-y-4">
        <div className="flex flex-col gap-1">
          <h2 className="text-lg font-bold text-slate-100 flex items-center gap-2">
            <span>📖</span> 심방 목양 기록부 목록
          </h2>
          <p className="text-slate-400 text-xs">
            기록을 선택(클릭)하면 해당 상담의 나눈 성경 구절, 간절한 기도제목 및 세부 목양 일지 내용이 확장되어 안전하게 노출됩니다.
          </p>
        </div>
        
        <VisitationTable onEdit={handleEditClick} onAddNew={handleAddNewClick} />
      </div>

      {/* 4. 모달 다이얼로그 (새 심방 기록 등록 / 편집) */}
      {isFormOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          {/* 어두운 배경 오버레이 */}
          <div 
            className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm cursor-pointer" 
            onClick={() => setIsFormOpen(false)}
          />
          
          {/* 모달 윈도우 */}
          <div className="relative w-full max-w-2xl rounded-2xl border border-slate-800 bg-slate-950 p-6 md:p-8 shadow-2xl shadow-slate-950/50 max-h-[90vh] overflow-y-auto">
            {/* 모달 헤더 */}
            <div className="flex items-center justify-between border-b border-slate-900 pb-4 mb-6">
              <h2 className="text-xl font-bold text-slate-100 flex items-center gap-2">
                <span>{editingRecord ? '✏️' : '👤'}</span>
                {editingRecord ? `${editingRecord.member_name} 성도 심방 일지 수정` : '신규 심방 목양 카드 기록'}
              </h2>
              <button 
                onClick={() => setIsFormOpen(false)}
                className="text-slate-500 hover:text-slate-300 focus:outline-none transition-colors"
              >
                ✕
              </button>
            </div>

            {/* 심방 입력 폼 */}
            <VisitationForm 
              initialData={editingRecord} 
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

// 룩업용 임시 쿼리 래퍼
async function getVisitations(filters: any) {
  const { getVisitations: query } = await import('@/features/visitations/actions/visitation-actions');
  return query(filters);
}
