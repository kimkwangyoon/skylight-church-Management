'use client';

import React, { useState } from 'react';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { transactionFormSchema, TransactionFormValues } from '../schemas/finance-schema';
import { useQuery } from '@tanstack/react-query';
import { getAccounts } from '../actions/finance-ledger-actions';

interface TransactionFormProps {
  onSubmit: (values: TransactionFormValues) => Promise<{ success: boolean; error?: string }>;
  onCancel?: () => void;
  isLoading?: boolean;
}

export default function TransactionForm({ onSubmit, onCancel, isLoading = false }: TransactionFormProps) {
  // 1. 전표 기입 가능한 계정과목 목록 로딩 (그룹 계정이 아닌 실제 posting 과목만 선별 제공)
  const { data: accounts } = useQuery({
    queryKey: ['finance-accounts-list'],
    queryFn: () => getAccounts(),
  });

  const postingAccounts = accounts?.filter(acc => !acc.is_group) || [];

  const {
    register,
    control,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<TransactionFormValues>({
    resolver: zodResolver(transactionFormSchema),
    defaultValues: {
      transaction_date: new Date().toISOString().substring(0, 10),
      description: '',
      items: [
        { account_id: '', entry_type: 'DEBIT', amount: 0, memo: '' },
        { account_id: '', entry_type: 'CREDIT', amount: 0, memo: '' },
      ],
    },
  });

  // 2. Dynamic Line-Item 조작을 위한 useFieldArray 바인딩
  const { fields, append, remove } = useFieldArray({
    control,
    name: 'items',
  });

  const watchedItems = watch('items') || [];

  // 3. 실시간 차대변 합계 및 불일치 잔액 계산
  const debitSum = watchedItems
    .filter(item => item.entry_type === 'DEBIT')
    .reduce((sum, item) => sum + (Number(item.amount) || 0), 0);

  const creditSum = watchedItems
    .filter(item => item.entry_type === 'CREDIT')
    .reduce((sum, item) => sum + (Number(item.amount) || 0), 0);

  const difference = Math.abs(debitSum - creditSum);
  const isBalanced = difference < 0.01 && debitSum > 0;

  const handleFormSubmit = async (data: TransactionFormValues) => {
    // string으로 읽어들인 amount 값을 확실히 number 타입으로 강제 변환 정제
    const cleanedData = {
      ...data,
      items: data.items.map(item => ({
        ...item,
        amount: Number(item.amount),
      })),
    };

    if (!isBalanced) {
      alert('차변 합계와 대변 합계가 일치하지 않아 장부를 보존할 수 없습니다.');
      return;
    }

    await onSubmit(cleanedData);
  };

  return (
    <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-6">
      {/* 기본 전표 마스터 정보 */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="col-span-1">
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
            거래 일자 <span className="text-amber-500">*</span>
          </label>
          <input
            type="date"
            className="w-full px-4 py-2.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 h-[42px]"
            disabled={isLoading}
            {...register('transaction_date')}
          />
          {errors.transaction_date && <p className="mt-1 text-xs text-red-500">{errors.transaction_date.message}</p>}
        </div>

        <div className="col-span-1 md:col-span-2">
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
            적요 (거래 내용 요약) <span className="text-amber-500">*</span>
          </label>
          <input
            type="text"
            className="w-full px-4 py-2.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-100 text-sm placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500 h-[42px]"
            placeholder="예: 교육부 교재비 지출, 본당 전구 구입비 등"
            disabled={isLoading}
            {...register('description')}
          />
          {errors.description && <p className="mt-1 text-xs text-red-500">{errors.description.message}</p>}
        </div>
      </div>

      {/* 2. 분개 라인 아이템 리스트 그리드 */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-200 flex items-center gap-1.5">
            <span>⚖️</span> 차대변 분개 상세 기입
          </h3>
          <button
            type="button"
            onClick={() => append({ account_id: '', entry_type: 'DEBIT', amount: 0, memo: '' })}
            className="px-3 py-1.5 rounded bg-slate-850 hover:bg-slate-800 text-slate-300 text-xs font-semibold focus:outline-none transition flex items-center gap-1"
            disabled={isLoading}
          >
            ➕ 분개 라인 추가
          </button>
        </div>

        {errors.items && (
          <div className="p-3.5 rounded-lg border border-red-500/20 bg-red-500/5 text-red-400 text-xs font-medium">
            ⚠️ {errors.items.message || (errors.items as any).root?.message}
          </div>
        )}

        <div className="space-y-3">
          {fields.map((field, index) => (
            <div key={field.id} className="flex flex-wrap md:flex-nowrap items-center gap-3 bg-slate-900/30 p-3 rounded-xl border border-slate-900">
              
              {/* 차변/대변 선택 */}
              <div className="w-24 shrink-0">
                <select
                  className="w-full px-2.5 py-1.5 rounded bg-slate-950 border border-slate-800 focus:ring-2 focus:ring-amber-500 text-xs text-slate-200"
                  disabled={isLoading}
                  {...register(`items.${index}.entry_type` as const)}
                >
                  <option value="DEBIT">차변 (De)</option>
                  <option value="CREDIT">대변 (Cr)</option>
                </select>
              </div>

              {/* 계정과목 매핑 */}
              <div className="flex-1 min-w-[200px]">
                <select
                  className="w-full px-3 py-1.5 rounded bg-slate-950 border border-slate-800 focus:ring-2 focus:ring-amber-500 text-xs text-slate-200"
                  disabled={isLoading}
                  {...register(`items.${index}.account_id` as const)}
                >
                  <option value="">-- 계정과목 선택 --</option>
                  {postingAccounts.map(acc => (
                    <option key={acc.id} value={acc.id}>
                      [{acc.type === 'Asset' ? '자산' : acc.type === 'Liability' ? '부채' : acc.type === 'Equity' ? '자본' : acc.type === 'Revenue' ? '수입' : '지출'}] {acc.name} ({acc.code})
                    </option>
                  ))}
                </select>
              </div>

              {/* 금액 */}
              <div className="w-36 shrink-0">
                <input
                  type="number"
                  placeholder="금액 (원)"
                  className="w-full px-3 py-1.5 rounded bg-slate-950 border border-slate-800 focus:ring-2 focus:ring-amber-500 text-xs text-slate-100 font-mono text-right"
                  disabled={isLoading}
                  {...register(`items.${index}.amount` as const, { valueAsNumber: true })}
                />
              </div>

              {/* 항목 비고 (메모) */}
              <div className="flex-1 min-w-[150px]">
                <input
                  type="text"
                  placeholder="라인 메모 입력..."
                  className="w-full px-3 py-1.5 rounded bg-slate-950 border border-slate-800 focus:ring-2 focus:ring-amber-500 text-xs text-slate-300"
                  disabled={isLoading}
                  {...register(`items.${index}.memo` as const)}
                />
              </div>

              {/* 삭제 단추 */}
              {fields.length > 2 && (
                <button
                  type="button"
                  onClick={() => remove(index)}
                  className="p-2 rounded hover:bg-slate-800 text-slate-500 hover:text-red-400 focus:outline-none transition shrink-0"
                  disabled={isLoading}
                >
                  🗑️
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* 3. 복식 장부 차대변 일치 여부 실시간 전송 모니터 */}
      <div className="p-4 rounded-xl bg-slate-900/50 border border-slate-800 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-6">
          <div>
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">차변(Debits) 합계</span>
            <span className="text-base font-bold font-mono text-slate-100">{debitSum.toLocaleString()}원</span>
          </div>
          <div className="text-slate-700 text-xl font-thin">|</div>
          <div>
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">대변(Credits) 합계</span>
            <span className="text-base font-bold font-mono text-slate-100">{creditSum.toLocaleString()}원</span>
          </div>
          <div className="text-slate-700 text-xl font-thin">|</div>
          <div>
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">잔액 오차</span>
            <span className={`text-base font-bold font-mono ${difference === 0 ? 'text-emerald-400' : 'text-red-400'}`}>
              {difference.toLocaleString()}원
            </span>
          </div>
        </div>

        {/* 차대변 대칭 신호등 배지 */}
        <div className="flex items-center">
          {isBalanced ? (
            <span className="px-3 py-1.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-xs font-bold flex items-center gap-1.5 animate-pulse">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              차대변 대칭 균형 완벽치 일치 (저장 허용)
            </span>
          ) : (
            <span className="px-3 py-1.5 rounded-full bg-red-500/10 text-red-400 border border-red-500/20 text-xs font-bold flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-red-400" />
              불일치: 차대변 금액을 맞추어 주세요
            </span>
          )}
        </div>
      </div>

      {/* 최종 동작 버튼 */}
      <div className="flex justify-end gap-3 pt-4 border-t border-slate-900">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            disabled={isLoading}
            className="px-5 py-2.5 rounded-lg border border-slate-800 text-slate-400 hover:text-slate-200 hover:bg-slate-900 focus:outline-none transition-all text-sm font-medium h-[42px] flex items-center justify-center"
          >
            취소
          </button>
        )}
        <button
          type="submit"
          disabled={isLoading || !isBalanced}
          className="px-6 py-2.5 rounded-lg bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-bold focus:outline-none focus:ring-2 focus:ring-amber-500 focus:ring-offset-2 focus:ring-offset-slate-950 transition-all text-sm shadow-lg disabled:opacity-40 disabled:hover:from-amber-500 disabled:hover:to-amber-600 disabled:cursor-not-allowed flex items-center justify-center gap-2 h-[42px]"
        >
          {isLoading ? '전표 기입 중...' : '💾 회계 전표 확정 기입'}
        </button>
      </div>
    </form>
  );
}
