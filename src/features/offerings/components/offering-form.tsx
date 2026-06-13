'use client';

import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { offeringFormSchema, OfferingFormValues } from '../schemas/offering-schema';
import { useQuery } from '@tanstack/react-query';
import { getMembers } from '@/features/members/actions/member-actions';
import { getOfferingAccounts } from '../actions/offering-actions';

interface OfferingFormProps {
  onSubmit: (values: OfferingFormValues) => Promise<{ success: boolean; error?: string }>;
  onCancel?: () => void;
  isLoading?: boolean;
}

export default function OfferingForm({ onSubmit, onCancel, isLoading = false }: OfferingFormProps) {
  const [memberSearch, setMemberSearch] = useState('');
  const [selectedMember, setSelectedMember] = useState<{ id: string; name: string; position: string } | null>(null);
  const [showDropdown, setShowDropdown] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<OfferingFormValues>({
    resolver: zodResolver(offeringFormSchema),
    defaultValues: {
      member_id: '',
      offering_date: new Date().toISOString().substring(0, 10),
      account_id: '',
      amount: 0,
      is_anonymous: false,
      memo: '',
    },
  });

  const isAnonymous = watch('is_anonymous');
  const amountVal = watch('amount') || 0;

  // 1. 헌금 유형 계정과목(Revenue) 목록 로딩
  const { data: accounts } = useQuery({
    queryKey: ['offering-accounts'],
    queryFn: () => getOfferingAccounts(),
  });

  // 2. 기명 헌금일 때 헌금 검색용 자동완성 교인 명단 로딩 (TanStack Query 연동)
  const { data: searchResults, isFetching: isSearching } = useQuery({
    queryKey: ['members-autocomplete', memberSearch],
    queryFn: () => getMembers({ search: memberSearch, limit: 5 }),
    enabled: memberSearch.trim().length >= 1 && !isAnonymous,
  });

  const handleMemberSelect = (id: string, name: string, position: string) => {
    setSelectedMember({ id, name, position });
    setValue('member_id', id, { shouldValidate: true });
    setMemberSearch(`${name} (${position})`);
    setShowDropdown(false);
  };

  const handleFormSubmit = async (data: OfferingFormValues) => {
    const submitData = {
      ...data,
      member_id: isAnonymous ? null : data.member_id,
    };
    const result = await onSubmit(submitData);
    if (result.success) {
      // 폼 성공 시 선택 초기화
      setSelectedMember(null);
      setMemberSearch('');
    }
  };

  return (
    <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* 무명 헌금 체크박스 */}
        <div className="col-span-1 md:col-span-2 p-4 rounded-xl bg-slate-900/30 border border-slate-850 flex items-center justify-between">
          <div>
            <div className="text-sm font-bold text-slate-200">무명(익명) 헌금 여부</div>
            <div className="text-xs text-slate-400 mt-0.5">성도 명단과 연동하지 않고 봉헌자 이름을 기입하지 않는 경우 활성화합니다.</div>
          </div>
          <label className="relative inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              className="sr-only peer"
              disabled={isLoading}
              {...register('is_anonymous', {
                onChange: (e) => {
                  if (e.target.checked) {
                    setValue('member_id', null);
                    setSelectedMember(null);
                    setMemberSearch('');
                  }
                }
              })}
            />
            <div className="w-11 h-6 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-slate-400 after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-amber-500 peer-checked:after:bg-slate-950"></div>
          </label>
        </div>

        {/* 헌금 봉헌자 검색 (기명일 때만 노출) */}
        {!isAnonymous && (
          <div className="relative">
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
              헌금 봉헌 성도 <span className="text-amber-500">*</span>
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
                  setShowDropdown(true);
                  if (selectedMember) {
                    setSelectedMember(null);
                    setValue('member_id', '');
                  }
                }}
                onFocus={() => setShowDropdown(true)}
                className={`w-full pl-9 pr-4 py-2.5 rounded-lg bg-slate-900 border ${
                  errors.member_id ? 'border-red-500' : 'border-slate-800 focus:ring-amber-500'
                } text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 transition-all duration-200 text-sm h-[42px]`}
                placeholder="이름을 입력하여 성도 검색..."
                disabled={isLoading}
              />
            </div>
            
            {/* 자동완성 드롭다운 */}
            {showDropdown && memberSearch.trim().length >= 1 && (
              <div className="absolute z-10 w-full mt-1.5 rounded-lg bg-slate-900 border border-slate-800 shadow-2xl max-h-60 overflow-y-auto divide-y divide-slate-850">
                {isSearching ? (
                  <div className="p-3 text-xs text-slate-500 text-center">성도 대조 중...</div>
                ) : !searchResults || searchResults.members.length === 0 ? (
                  <div className="p-3 text-xs text-slate-500 text-center">일치하는 교인이 없습니다.</div>
                ) : (
                  searchResults.members.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => handleMemberSelect(m.id, m.name, m.position)}
                      className="w-full text-left px-4 py-2.5 hover:bg-slate-800 text-slate-200 text-xs flex items-center justify-between"
                    >
                      <span className="font-bold">{m.name}</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-850 text-slate-400">{m.position}</span>
                    </button>
                  ))
                )}
              </div>
            )}
            
            {errors.member_id && <p className="mt-1 text-xs text-red-500">{errors.member_id.message}</p>}
          </div>
        )}

        {/* 헌금 일자 */}
        <div>
          <label htmlFor="offering_date" className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
            봉헌 일자 <span className="text-amber-500">*</span>
          </label>
          <input
            id="offering_date"
            type="date"
            className="w-full px-4 py-2.5 rounded-lg bg-slate-900 border border-slate-800 focus:ring-2 focus:ring-amber-500 text-slate-100 focus:outline-none transition-all duration-200 text-sm h-[42px]"
            disabled={isLoading}
            {...register('offering_date')}
          />
        </div>

        {/* 헌금 구분 (계정과목 Revenue) */}
        <div>
          <label htmlFor="account_id" className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
            헌금 구분 계정과목 <span className="text-amber-500">*</span>
          </label>
          <select
            id="account_id"
            className={`w-full px-4 py-2.5 rounded-lg bg-slate-900 border ${
              errors.account_id ? 'border-red-500' : 'border-slate-800'
            } text-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-500 text-sm h-[42px]`}
            disabled={isLoading}
            {...register('account_id')}
          >
            <option value="">-- 선택해 주세요 --</option>
            {accounts?.map((acc: any) => (
              <option key={acc.id} value={acc.id}>
                {acc.name} ({acc.code})
              </option>
            ))}
          </select>
          {errors.account_id && <p className="mt-1 text-xs text-red-500">{errors.account_id.message}</p>}
        </div>

        {/* 헌금 금액 */}
        <div>
          <label htmlFor="amount" className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
            봉헌 금액 (₩) <span className="text-amber-500">*</span>
          </label>
          <input
            id="amount"
            type="number"
            className={`w-full px-4 py-2.5 rounded-lg bg-slate-900 border ${
              errors.amount ? 'border-red-500' : 'border-slate-800'
            } text-slate-100 font-mono placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500 transition-all duration-200 text-sm h-[42px]`}
            placeholder="10000"
            disabled={isLoading}
            {...register('amount', { valueAsNumber: true })}
          />
          {/* 한글 금액 라이브 뱃지 피드백 */}
          {amountVal >= 1000 && (
            <div className="mt-1.5 text-xs text-amber-400 font-semibold flex items-center gap-1.5">
              <span>🪙</span> 실시간 화폐 단위: {amountVal.toLocaleString()}원
            </div>
          )}
          {errors.amount && <p className="mt-1 text-xs text-red-500">{errors.amount.message}</p>}
        </div>
      </div>

      {/* 비고 (메모) */}
      <div>
        <label htmlFor="memo" className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
          특이사항 및 비고
        </label>
        <input
          id="memo"
          type="text"
          className="w-full px-4 py-2.5 rounded-lg bg-slate-900 border border-slate-800 focus:ring-2 focus:ring-amber-500 text-slate-100 placeholder-slate-500 focus:outline-none transition-all duration-200 text-sm h-[42px]"
          placeholder="예: 생일 감사 헌금, 건축 지정 목적 등..."
          disabled={isLoading}
          {...register('memo')}
        />
      </div>

      {/* 액션 단추 */}
      <div className="flex justify-end gap-3 pt-4 border-t border-slate-900">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            disabled={isLoading}
            className="px-5 py-2.5 rounded-lg border border-slate-800 text-slate-400 hover:text-slate-200 hover:bg-slate-900 focus:outline-none transition-all duration-200 font-medium text-sm h-[42px] flex items-center justify-center"
          >
            취소
          </button>
        )}
        <button
          type="submit"
          disabled={isLoading}
          className="px-6 py-2.5 rounded-lg bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-bold focus:outline-none focus:ring-2 focus:ring-amber-500 focus:ring-offset-2 focus:ring-offset-slate-950 transition-all duration-200 text-sm shadow-lg shadow-amber-500/10 flex items-center justify-center gap-2 h-[42px]"
        >
          {isLoading ? '수납 기입 중...' : '💾 헌금 수납 완료'}
        </button>
      </div>
    </form>
  );
}
