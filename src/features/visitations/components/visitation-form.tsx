'use client';

import React, { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import { visitationFormSchema, VisitationFormValues } from '../schemas/visitation-schema';
import { getMembers } from '@/features/members/actions/member-actions';
import { Visitation } from '../types';

interface VisitationFormProps {
  initialData?: Visitation | null;
  onSubmit: (values: VisitationFormValues) => Promise<{ success: boolean; error?: string }>;
  onCancel?: () => void;
  isLoading?: boolean;
}

export default function VisitationForm({ initialData, onSubmit, onCancel, isLoading = false }: VisitationFormProps) {
  const [memberSearch, setMemberSearch] = useState('');
  const [selectedMemberName, setSelectedMemberName] = useState('');
  const [isSearchFocused, setIsSearchFocused] = useState(false);

  // 성도 실시간 자동완성 검색용 쿼리 연동
  const { data: memberSearchResult } = useQuery({
    queryKey: ['members-search-visitation', memberSearch],
    queryFn: () => getMembers({ search: memberSearch, limit: 5 }),
    enabled: memberSearch.length >= 1,
  });

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<VisitationFormValues>({
    resolver: zodResolver(visitationFormSchema),
    defaultValues: {
      member_id: initialData?.member_id || '',
      visit_date: initialData?.visit_date || new Date().toISOString().substring(0, 10),
      visit_type: initialData?.visit_type || '정기심방',
      visitors: initialData?.visitors || '',
      bible_verse: initialData?.bible_verse || '',
      prayer_requests: initialData?.prayer_requests || '',
      visit_summary: initialData?.visit_summary || '',
    },
  });

  const watchedMemberId = watch('member_id');

  // 편집 시 초기값 바인딩 보정
  useEffect(() => {
    if (initialData) {
      setSelectedMemberName(initialData.member_name || '');
      setMemberSearch(initialData.member_name || '');
      setValue('member_id', initialData.member_id);
    }
  }, [initialData, setValue]);

  const handleFormSubmit = async (data: VisitationFormValues) => {
    await onSubmit(data);
  };

  return (
    <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-5 text-left">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        
        {/* 1. 성도 자동완성 검색 */}
        <div className="relative col-span-1">
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
            심방 성도 검색 <span className="text-amber-500">*</span>
          </label>
          <div className="relative">
            <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
              🔍
            </span>
            <input
              type="text"
              value={memberSearch}
              onChange={(e) => {
                setMemberSearch(e.target.value);
                if (!e.target.value) {
                  setValue('member_id', '');
                  setSelectedMemberName('');
                }
              }}
              onFocus={() => setIsSearchFocused(true)}
              onBlur={() => setTimeout(() => setIsSearchFocused(false), 200)}
              placeholder="성도 이름을 검색해 주세요..."
              disabled={isLoading || !!initialData}
              className="w-full pl-9 pr-4 py-2.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 placeholder-slate-500 h-[42px]"
            />
          </div>

          {/* 성도 자동완성 검색결과 팝오버 */}
          {isSearchFocused && memberSearchResult && memberSearchResult.members.length > 0 && (
            <div className="absolute left-0 right-0 mt-1.5 rounded-xl border border-slate-850 bg-slate-950 p-2 shadow-2xl z-50 divide-y divide-slate-900">
              {memberSearchResult.members.map((m) => (
                <div
                  key={m.id}
                  onClick={() => {
                    setValue('member_id', m.id);
                    setSelectedMemberName(m.name);
                    setMemberSearch(m.name);
                  }}
                  className="p-2.5 rounded-lg hover:bg-slate-900 cursor-pointer text-xs flex justify-between items-center transition"
                >
                  <span className="font-bold text-slate-200">{m.name} <span className="text-slate-500 font-normal text-[10px]">({m.position})</span></span>
                  <span className="text-[10px] text-slate-500 font-mono">{m.phone || '연락처 없음'}</span>
                </div>
              ))}
            </div>
          )}

          {/* 선택 완료 성도명 배지 피드백 */}
          {watchedMemberId && selectedMemberName && (
            <div className="mt-2.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-xs font-bold text-emerald-400 animate-fade-in">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
              선택 성도: {selectedMemberName}
            </div>
          )}

          {errors.member_id && <p className="mt-1.5 text-xs text-red-500">{errors.member_id.message}</p>}
        </div>

        {/* 2. 심방 구분 */}
        <div className="col-span-1">
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
            심방 사역 구분 <span className="text-amber-500">*</span>
          </label>
          <select
            disabled={isLoading}
            className="w-full px-3 py-2.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 h-[42px]"
            {...register('visit_type')}
          >
            <option value="정기심방">📁 정기심방 (교구 심사)</option>
            <option value="병환심방">🏥 병환심방 (위로 및 쾌차)</option>
            <option value="위로심방">🤝 위로심방 (장례/애사/낙담)</option>
            <option value="개업심방">🏢 개업심방 (가정/개업 축복)</option>
            <option value="감사심방">🪙 감사심방 (신년/생일/기도응답)</option>
            <option value="기타심방">💬 기타심방 (수시상담)</option>
          </select>
          {errors.visit_type && <p className="mt-1.5 text-xs text-red-500">{errors.visit_type.message}</p>}
        </div>

        {/* 3. 심방 일자 */}
        <div className="col-span-1">
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
            심방 일자 <span className="text-amber-500">*</span>
          </label>
          <input
            type="date"
            disabled={isLoading}
            className="w-full px-4 py-2.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 h-[42px]"
            {...register('visit_date')}
          />
          {errors.visit_date && <p className="mt-1.5 text-xs text-red-500">{errors.visit_date.message}</p>}
        </div>

        {/* 4. 심방 대원 */}
        <div className="col-span-1">
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
            방문 대원 / 교역자 명단 <span className="text-amber-500">*</span>
          </label>
          <input
            type="text"
            placeholder="예: 김동구 목사, 이권사, 박집사"
            disabled={isLoading}
            className="w-full px-4 py-2.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-200 text-sm placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500 h-[42px]"
            {...register('visitors')}
          />
          {errors.visitors && <p className="mt-1.5 text-xs text-red-500">{errors.visitors.message}</p>}
        </div>

        {/* 5. 나눈 성경 구절 */}
        <div className="col-span-1 md:col-span-2">
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
            나눈 은혜의 말씀 (성경 구절)
          </label>
          <input
            type="text"
            placeholder="예: 시편 23편 1~6절"
            disabled={isLoading}
            className="w-full px-4 py-2.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-200 text-sm placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500 h-[42px]"
            {...register('bible_verse')}
          />
          {errors.bible_verse && <p className="mt-1.5 text-xs text-red-500">{errors.bible_verse.message}</p>}
        </div>

        {/* 6. 성도 기도 제목 */}
        <div className="col-span-1 md:col-span-2">
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
            성도 봉헌 및 간구 기도제목
          </label>
          <textarea
            rows={3}
            placeholder="성도와 가정이 나눈 주된 기도 소망 및 대도 내용을 요약해 주세요..."
            disabled={isLoading}
            className="w-full px-4 py-3 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 text-sm placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500 font-sans leading-relaxed resize-none"
            {...register('prayer_requests')}
          />
          {errors.prayer_requests && <p className="mt-1.5 text-xs text-red-500">{errors.prayer_requests.message}</p>}
        </div>

        {/* 7. 심방 상담 내용 요약 */}
        <div className="col-span-1 md:col-span-2">
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
            방문 대화 및 상담 요약 기록 <span className="text-amber-500">* (최소 10자)</span>
          </label>
          <textarea
            rows={5}
            placeholder="성도님과의 주요 상담 주제, 대화 요지, 목양적 권면 사항을 상세히 기재하여 남겨주세요..."
            disabled={isLoading}
            className="w-full px-4 py-3 rounded-lg bg-slate-900 border border-slate-800 text-slate-200 text-sm placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500 font-sans leading-relaxed"
            {...register('visit_summary')}
          />
          {errors.visit_summary && <p className="mt-1.5 text-xs text-red-500">{errors.visit_summary.message}</p>}
        </div>

      </div>

      {/* 최종 제어 버튼 그룹 */}
      <div className="flex justify-end gap-3 pt-5 border-t border-slate-900 mt-6">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            disabled={isLoading}
            className="px-5 py-2.5 rounded-lg border border-slate-800 text-slate-400 hover:text-slate-200 hover:bg-slate-900 text-sm font-medium transition h-[42px] flex items-center justify-center"
          >
            취소
          </button>
        )}
        <button
          type="submit"
          disabled={isLoading}
          className="px-6 py-2.5 rounded-lg bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-bold focus:outline-none focus:ring-2 focus:ring-amber-500 text-sm shadow-lg transition flex items-center justify-center gap-2 h-[42px]"
        >
          {isLoading ? '저장 중...' : '💾 심방 목양 카드 기록 보존'}
        </button>
      </div>
    </form>
  );
}
