'use client';

import React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { memberFormSchema, MemberFormValues } from '../schemas/member-schema';
import { Member } from '../types';

interface MemberFormProps {
  initialData?: Member | null;
  onSubmit: (values: MemberFormValues) => Promise<{ success: boolean; error?: string }>;
  onCancel?: () => void;
  isLoading?: boolean;
}

export default function MemberForm({ initialData, onSubmit, onCancel, isLoading = false }: MemberFormProps) {
  // 등록일의 경우 생성이면 오늘 날짜 포맷팅, 수정이면 기존 날짜 적용
  const defaultRegisteredAt = initialData?.registered_at 
    ? new Date(initialData.registered_at).toISOString().substring(0, 10)
    : new Date().toISOString().substring(0, 10);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<MemberFormValues>({
    resolver: zodResolver(memberFormSchema),
    defaultValues: {
      name: initialData?.name || '',
      birthdate: initialData?.birthdate || '',
      phone: initialData?.phone || '',
      address: initialData?.address || '',
      position: (initialData?.position as any) || '성도',
      role: (initialData?.role as any) || '일반교인',
      donation_receipt_no: initialData?.donation_receipt_no || '',
      status: (initialData?.status as any) || '활동',
      registered_at: defaultRegisteredAt,
    },
  });

  const handleFormSubmit = async (data: MemberFormValues) => {
    // 폼 포맷 다듬기
    const formattedData = {
      ...data,
      registered_at: data.registered_at ? new Date(data.registered_at).toISOString() : new Date().toISOString(),
    };
    await onSubmit(formattedData);
  };

  return (
    <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* 성명 */}
        <div>
          <label htmlFor="name" className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
            성명 <span className="text-amber-500">*</span>
          </label>
          <input
            id="name"
            type="text"
            className={`w-full px-4 py-2.5 rounded-lg bg-slate-900 border ${
              errors.name ? 'border-red-500 focus:ring-red-500' : 'border-slate-800 focus:ring-amber-500 focus:border-amber-500'
            } text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 transition-all duration-200 h-[42px]`}
            placeholder="홍길동"
            disabled={isLoading}
            {...register('name')}
          />
          {errors.name && <p className="mt-1 text-xs text-red-500">{errors.name.message}</p>}
        </div>

        {/* 생년월일 */}
        <div>
          <label htmlFor="birthdate" className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
            생년월일 (YYYY-MM-DD)
          </label>
          <input
            id="birthdate"
            type="text"
            className={`w-full px-4 py-2.5 rounded-lg bg-slate-900 border ${
              errors.birthdate ? 'border-red-500 focus:ring-red-500' : 'border-slate-800 focus:ring-amber-500 focus:border-amber-500'
            } text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 transition-all duration-200 h-[42px]`}
            placeholder="1980-01-01"
            disabled={isLoading}
            {...register('birthdate')}
          />
          {errors.birthdate && <p className="mt-1 text-xs text-red-500">{errors.birthdate.message}</p>}
        </div>

        {/* 연락처 */}
        <div>
          <label htmlFor="phone" className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
            연락처 (010-XXXX-XXXX)
          </label>
          <input
            id="phone"
            type="text"
            className={`w-full px-4 py-2.5 rounded-lg bg-slate-900 border ${
              errors.phone ? 'border-red-500 focus:ring-red-500' : 'border-slate-800 focus:ring-amber-500 focus:border-amber-500'
            } text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 transition-all duration-200 h-[42px]`}
            placeholder="010-1234-5678"
            disabled={isLoading}
            {...register('phone')}
          />
          {errors.phone && <p className="mt-1 text-xs text-red-500">{errors.phone.message}</p>}
        </div>

        {/* 기부금영수증 고유번호 */}
        <div>
          <label htmlFor="donation_receipt_no" className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
            기부금영수증 고유번호
          </label>
          <input
            id="donation_receipt_no"
            type="text"
            className={`w-full px-4 py-2.5 rounded-lg bg-slate-900 border ${
              errors.donation_receipt_no ? 'border-red-500 focus:ring-red-500' : 'border-slate-800 focus:ring-amber-500'
            } text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 transition-all duration-200 h-[42px]`}
            placeholder="예: 2026-M-0001"
            disabled={isLoading}
            {...register('donation_receipt_no')}
          />
          {errors.donation_receipt_no && <p className="mt-1 text-xs text-red-500">{errors.donation_receipt_no.message}</p>}
        </div>

        {/* 직분 */}
        <div>
          <label htmlFor="position" className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
            직분 <span className="text-amber-500">*</span>
          </label>
          <select
            id="position"
            className="w-full px-4 py-2.5 rounded-lg bg-slate-900 border border-slate-800 focus:ring-2 focus:ring-amber-500 focus:border-amber-500 text-slate-100 focus:outline-none transition-all duration-200 h-[42px]"
            disabled={isLoading}
            {...register('position')}
          >
            <option value="성도">성도</option>
            <option value="서리집사">서리집사</option>
            <option value="안수집사">안수집사</option>
            <option value="집사">집사</option>
            <option value="권사">권사</option>
            <option value="장로">장로</option>
            <option value="전도사">전도사</option>
            <option value="강도사">강도사</option>
            <option value="목사">목사</option>
            <option value="담임목사">담임목사</option>
          </select>
        </div>

        {/* 사용 권한 (Role) */}
        <div>
          <label htmlFor="role" className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
            시스템 권한 <span className="text-amber-500">*</span>
          </label>
          <select
            id="role"
            className="w-full px-4 py-2.5 rounded-lg bg-slate-900 border border-slate-800 focus:ring-2 focus:ring-amber-500 focus:border-amber-500 text-slate-100 focus:outline-none transition-all duration-200 h-[42px]"
            disabled={isLoading}
            {...register('role')}
          >
            <option value="일반교인">일반교인 (기본)</option>
            <option value="부서리더">부서리더 (출석 기입)</option>
            <option value="재정부">재정부 (회계/전표 제어)</option>
            <option value="교역자">교역자 (교적 조회/관리)</option>
            <option value="담임목사">담임목사 (원장 조회)</option>
            <option value="최고관리자">최고관리자 (전체 제어)</option>
          </select>
        </div>

        {/* 교적 상태 */}
        <div>
          <label htmlFor="status" className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
            교적 상태 <span className="text-amber-500">*</span>
          </label>
          <select
            id="status"
            className="w-full px-4 py-2.5 rounded-lg bg-slate-900 border border-slate-800 focus:ring-2 focus:ring-amber-500 focus:border-amber-500 text-slate-100 focus:outline-none transition-all duration-200 h-[42px]"
            disabled={isLoading}
            {...register('status')}
          >
            <option value="활동">활동 교인</option>
            <option value="휴면">휴면 교인</option>
            <option value="이명">이명 교인</option>
          </select>
        </div>

        {/* 등록 일자 */}
        <div>
          <label htmlFor="registered_at" className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
            교회 등록일 <span className="text-amber-500">*</span>
          </label>
          <input
            id="registered_at"
            type="date"
            className="w-full px-4 py-2.5 rounded-lg bg-slate-900 border border-slate-800 focus:ring-2 focus:ring-amber-500 focus:border-amber-500 text-slate-100 focus:outline-none transition-all duration-200 h-[42px]"
            disabled={isLoading}
            {...register('registered_at')}
          />
        </div>
      </div>

      {/* 주소 */}
      <div>
        <label htmlFor="address" className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
          소재지 주소
        </label>
        <textarea
          id="address"
          rows={3}
          className={`w-full px-4 py-3 rounded-lg bg-slate-900 border ${
            errors.address ? 'border-red-500 focus:ring-red-500' : 'border-slate-800 focus:ring-amber-500'
          } text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 transition-all duration-200 resize-none`}
          placeholder="서울특별시 서초구 서초대로 123..."
          disabled={isLoading}
          {...register('address')}
        />
        {errors.address && <p className="mt-1 text-xs text-red-500">{errors.address.message}</p>}
      </div>

      {/* 액션 버튼 */}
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
          {isLoading ? (
            <>
              <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-slate-950" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
              </svg>
              저장 중...
            </>
          ) : (
            '💾 교적 정보 저장'
          )}
        </button>
      </div>
    </form>
  );
}
