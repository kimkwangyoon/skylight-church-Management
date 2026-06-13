'use client';

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getVisitations, deleteVisitation } from '../actions/visitation-actions';
import { Visitation } from '../types';

interface VisitationTableProps {
  onEdit: (visitation: Visitation) => void;
  onAddNew: () => void;
}

export default function VisitationTable({ onEdit, onAddNew }: VisitationTableProps) {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [visitType, setVisitType] = useState('ALL');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(1);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const limit = 10;

  // 1. TanStack Query를 활용한 선언적 서버 상태 관리
  const { data, isLoading, isError } = useQuery({
    queryKey: ['visitations', { search, visitType, startDate, endDate, page }],
    queryFn: () => getVisitations({ search, visit_type: visitType, startDate, endDate, page, limit }),
  });

  // 2. 삭제 Mutation
  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteVisitation(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['visitations'] });
      alert('심방 기록이 회적에서 완전히 삭제되었습니다.');
    },
    onError: (err: any) => {
      alert('삭제 중 실패했습니다: ' + err.message);
    },
  });

  const handleDelete = (e: React.MouseEvent, id: string, name: string, date: string) => {
    e.stopPropagation(); // 아코디언 행 확장 방지
    if (confirm(`정말로 ${date}에 수행된 ${name} 성도님의 심방 상담 기록을 삭제하시겠습니까?\n주의: 보존된 대화 메모가 영구 소거됩니다.`)) {
      deleteMutation.mutate(id);
    }
  };

  const toggleExpand = (id: string) => {
    setExpandedId(prev => (prev === id ? null : id));
  };

  // 심방 종류별 뱃지 컬러 매트릭스
  const getVisitTypeBadge = (type: string) => {
    switch (type) {
      case '정기심방':
        return 'bg-blue-500/10 text-blue-400 border-blue-500/20';
      case '병환심방':
        return 'bg-red-500/10 text-red-400 border-red-500/20';
      case '위로심방':
        return 'bg-purple-500/10 text-purple-400 border-purple-500/20';
      case '개업심방':
        return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20';
      case '감사심방':
        return 'bg-amber-500/10 text-amber-400 border-amber-500/20';
      default:
        return 'bg-slate-500/10 text-slate-400 border-slate-500/20';
    }
  };

  return (
    <div className="space-y-6">
      {/* 검색 및 필터 조작판 */}
      <div className="p-5 rounded-2xl bg-slate-900/50 border border-slate-800/80 backdrop-blur-md flex flex-wrap items-center justify-between gap-4 no-print">
        <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto">
          {/* 심방 기록 검색 */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 w-full sm:w-auto">
            <label className="text-xs font-bold text-slate-350 min-w-[100px] shrink-0">
              심방 기록 검색
            </label>
            <div className="relative flex-1 min-w-[180px]">
              <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
                🔍
              </span>
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="대상 성도명 검색..."
                className="w-full pl-9 pr-4 py-2 rounded-lg bg-slate-950 border border-slate-800 text-slate-200 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500 text-sm h-[38px]"
              />
            </div>
          </div>

          {/* 심방 구분 필터 */}
          <select
            value={visitType}
            onChange={(e) => {
              setVisitType(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-slate-300 focus:outline-none focus:ring-2 focus:ring-amber-500 text-sm w-full sm:w-auto h-[38px]"
          >
            <option value="ALL">전체 심방 사역</option>
            <option value="정기심방">📁 정기심방</option>
            <option value="병환심방">🏥 병환심방</option>
            <option value="위로심방">🤝 위로심방</option>
            <option value="개업심방">🏢 개업심방</option>
            <option value="감사심방">🪙 감사심방</option>
            <option value="기타심방">💬 기타심방</option>
          </select>

          {/* 기간 필터 */}
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 h-[38px]"
            />
            <span className="text-slate-600">~</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 h-[38px]"
            />
          </div>
        </div>

        {/* 새 심방 카드 기록하기 단추 */}
        <button
          onClick={onAddNew}
          className="w-full sm:w-auto px-5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold focus:outline-none focus:ring-2 focus:ring-amber-500 transition-all duration-200 text-sm flex items-center justify-center gap-2 shadow-lg shadow-amber-500/10 h-[38px]"
        >
          <span>📋</span> 신규 심방 카드 기록
        </button>
      </div>

      {/* 테이블 그리드 리스트 */}
      <div className="space-y-3">
        {isLoading ? (
          <div className="py-24 text-center text-slate-500 rounded-2xl border border-slate-800 bg-slate-900/10">
            <svg className="animate-spin h-8 w-8 text-amber-500 mx-auto mb-3" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
            </svg>
            <span>심방 상담 기록을 로드하는 중입니다...</span>
          </div>
        ) : isError ? (
          <div className="py-16 text-center text-red-400 rounded-2xl border border-slate-800 bg-slate-900/10">
            데이터 로드 도중 오류가 발생했습니다.
          </div>
        ) : !data || data.visitations.length === 0 ? (
          <div className="py-20 text-center text-slate-500 rounded-2xl border border-slate-800 bg-slate-900/10">
            기록되어 있거나 검색과 일치하는 심방 보고서가 존재하지 않습니다.
          </div>
        ) : (
          data.visitations.map((v) => {
            const isExpanded = expandedId === v.id;
            return (
              <div
                key={v.id}
                onClick={() => toggleExpand(v.id)}
                className="rounded-2xl border border-slate-900 bg-slate-950/40 hover:bg-slate-900/10 transition duration-150 overflow-hidden cursor-pointer select-none"
              >
                {/* 헤더 바 */}
                <div className="p-4 flex flex-wrap md:flex-nowrap items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <span className="font-mono text-slate-400 text-sm bg-slate-900 px-3 py-1.5 rounded-lg border border-slate-850">
                      📅 {v.visit_date}
                    </span>
                    <div>
                      <h4 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                        {v.member_name} <span className="text-slate-500 font-normal text-xs">({v.member_position})</span>
                      </h4>
                      <p className="text-[10px] text-slate-500 mt-0.5">심방대원: {v.visitors}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    <span className={`px-2.5 py-1 text-xs rounded-md border font-semibold tracking-wide ${getVisitTypeBadge(v.visit_type)}`}>
                      {v.visit_type}
                    </span>
                    
                    <div className="flex items-center gap-2">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onEdit(v);
                        }}
                        className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-xs font-semibold focus:outline-none transition"
                      >
                        ✏️ 수정
                      </button>
                      <button
                        onClick={(e) => handleDelete(e, v.id, v.member_name || '무명', v.visit_date)}
                        className="px-2.5 py-1 rounded bg-red-950/20 hover:bg-red-900/30 text-red-400 hover:text-red-300 text-xs font-semibold focus:outline-none transition"
                      >
                        🗑️ 삭제
                      </button>
                    </div>

                    <span className="text-slate-600 text-sm transition-transform duration-200 ml-1" style={{ transform: isExpanded ? 'rotate(180deg)' : 'rotate(0deg)' }}>
                      ▼
                    </span>
                  </div>
                </div>

                {/* 아코디언 확장 영역 (상담 세부 기록 명세) */}
                {isExpanded && (
                  <div className="px-4 pb-4 pt-1 bg-slate-900/20 border-t border-slate-900/80 animate-fade-in" onClick={(e) => e.stopPropagation()}>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      
                      {/* 나눈 말씀 및 기도제목 */}
                      <div className="col-span-1 space-y-3">
                        {/* 성경 구절 */}
                        <div className="p-4 rounded-xl border border-slate-850 bg-slate-950/60 relative overflow-hidden">
                          <span className="absolute right-3 top-2 text-2xl opacity-10">📖</span>
                          <span className="text-[10px] font-bold text-amber-500 uppercase tracking-wider block mb-1">⛪ 나눈 말씀</span>
                          <p className="text-xs font-bold text-slate-200 leading-relaxed font-serif">
                            {v.bible_verse || '나눈 특별 은혜 성경 구절이 없습니다.'}
                          </p>
                        </div>

                        {/* 기도 제목 */}
                        <div className="p-4 rounded-xl border border-slate-850 bg-slate-950/60 relative overflow-hidden">
                          <span className="absolute right-3 top-2 text-2xl opacity-10">🙏</span>
                          <span className="text-[10px] font-bold text-amber-500 uppercase tracking-wider block mb-1.5">🔑 간구 기도제목</span>
                          <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-line font-sans">
                            {v.prayer_requests || '기록된 합심 기도 소망이 없습니다.'}
                          </p>
                        </div>
                      </div>

                      {/* 상담 대화 기록 본문 요약 */}
                      <div className="col-span-1 md:col-span-2 p-4 rounded-xl border border-slate-850 bg-slate-950/60 relative">
                        <span className="absolute right-4 top-2.5 text-2xl opacity-10">💬</span>
                        <span className="text-[10px] font-bold text-amber-500 uppercase tracking-wider block mb-2">✍️ 심방 대화 및 목양 상담 기록</span>
                        <p className="text-xs text-slate-200 leading-relaxed whitespace-pre-line font-sans font-medium">
                          {v.visit_summary}
                        </p>
                      </div>

                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* 페이지네이션 제어바 */}
      {data && data.totalPages > 1 && (
        <div className="p-4 bg-slate-900/30 border border-slate-900 rounded-2xl flex items-center justify-between no-print">
          <span className="text-xs text-slate-400">
            총 <strong className="text-slate-200">{data.totalCount}</strong>건의 심방 기록 중 {(page - 1) * limit + 1} - {Math.min(page * limit, data.totalCount)}번째 내역
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setPage((p) => Math.max(p - 1, 1))}
              disabled={page === 1}
              className="p-1.5 rounded bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-slate-200 disabled:opacity-40 disabled:hover:bg-slate-900 focus:outline-none transition-all"
            >
              ◀️
            </button>
            <span className="text-xs font-semibold text-slate-200">
              {page} / {data.totalPages}
            </span>
            <button
              onClick={() => setPage((p) => Math.min(p + 1, data.totalPages))}
              disabled={page === data.totalPages}
              className="p-1.5 rounded bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-slate-200 disabled:opacity-40 disabled:hover:bg-slate-900 focus:outline-none transition-all"
            >
              ▶️
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
