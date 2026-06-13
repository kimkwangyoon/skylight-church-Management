'use client';

import React, { useEffect, useState, useMemo } from 'react';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import { getAccounts, createJournalEntry } from '../actions/finance-actions';
import { journalEntrySchema, JournalEntryFormValues, Account } from '../schemas/finance-single-schema';
import { Plus, Trash2, CheckCircle2, AlertTriangle, Loader2 } from 'lucide-react';

interface JournalEntryFormProps {
  onSubmitSuccess: () => void;
  onCancel: () => void;
}

// 계정과목 한글 유형 분류 매핑어
const ACCOUNT_TYPE_LABELS: Record<string, string> = {
  asset: '자산 (Assets)',
  liability: '부채 (Liabilities)',
  equity: '자본 (Equity)',
  revenue: '수익 (Revenue / 헌금수입)',
  expense: '비용 (Expenses / 예산집행)',
};

export default function JournalEntryForm({ onSubmitSuccess, onCancel }: JournalEntryFormProps) {
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // 1. 표준 계정과목표 비동기 패치 (TanStack Query)
  const { data: accounts = [], isLoading: isAccountsLoading } = useQuery<Account[]>({
    queryKey: ['accounts'],
    queryFn: () => getAccounts(),
  });

  const descriptionInputRef = React.useRef<HTMLInputElement>(null);

  // 2. React Hook Form 및 Zod 스키마 바인딩
  const {
    register,
    control,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
    reset
  } = useForm<JournalEntryFormValues>({
    resolver: zodResolver(journalEntrySchema),
    defaultValues: {
      description: '',
      transaction_date: new Date().toISOString().split('T')[0], // 오늘 날짜 세팅
      status: 'posted',
      line_items: [
        { account_id: '', direction: 'debit', amount: undefined as any }, // 첫 줄 차변 디폴트 (빈칸)
        { account_id: '', direction: 'credit', amount: undefined as any }, // 둘째 줄 대변 디폴트 (빈칸)
      ]
    }
  });

  const { ref: descriptionRef, ...descriptionRegister } = register('description');

  const watchedDate = watch('transaction_date') || new Date().toISOString().split('T')[0];
  
  const [yearVal, monthVal, dayVal] = React.useMemo(() => {
    if (!watchedDate) {
      const today = new Date();
      return [String(today.getFullYear()), String(today.getMonth() + 1), String(today.getDate())];
    }
    const parts = watchedDate.split('-');
    if (parts.length === 3) {
      return [parts[0], String(Number(parts[1])), String(Number(parts[2]))];
    }
    const today = new Date();
    return [String(today.getFullYear()), String(today.getMonth() + 1), String(today.getDate())];
  }, [watchedDate]);

  const handleDatePartChange = (part: 'year' | 'month' | 'day', val: string) => {
    let y = yearVal;
    let m = monthVal;
    let d = dayVal;

    if (part === 'year') y = val;
    else if (part === 'month') m = val;
    else if (part === 'day') d = val;

    // Capping day for safety (e.g. Feb 30 -> Feb 28/29)
    const maxDays = new Date(Number(y), Number(m), 0).getDate();
    const cappedDay = Math.min(Number(d), maxDays);

    const formattedMonth = m.padStart(2, '0');
    const formattedDay = String(cappedDay).padStart(2, '0');

    setValue('transaction_date', `${y}-${formattedMonth}-${formattedDay}`, {
      shouldValidate: true,
      shouldDirty: true,
    });
  };

  const getDaysInMonth = (y: string, m: string) => {
    return new Date(Number(y), Number(m), 0).getDate();
  };

  const dateLabel = React.useMemo(() => {
    const yearNum = Number(yearVal);
    const monthNum = Number(monthVal);
    const dayNum = Number(dayVal);
    if (!yearNum || !monthNum || !dayNum) return '';
    
    const date = new Date(yearNum, monthNum - 1, dayNum);
    if (isNaN(date.getTime())) return '';
    
    const days = ['일', '월', '화', '수', '목', '금', '토'];
    const dayName = days[date.getDay()];
    const weekNum = Math.ceil(dayNum / 7);
    
    const dayLabel = dayName === '일' ? '주일' : `${dayName}요일`;
    return `${monthNum}월 ${weekNum}주차 (${dayLabel})`;
  }, [yearVal, monthVal, dayVal]);

  const getSundaysInMonth = (y: string, m: string) => {
    const yearNum = Number(y);
    const monthNum = Number(m);
    if (!yearNum || !monthNum) return [];
    
    const sundays: Array<{ week: number; dateNum: number; label: string }> = [];
    const daysInMonth = new Date(yearNum, monthNum, 0).getDate();
    
    let sundayCount = 0;
    for (let d = 1; d <= daysInMonth; d++) {
      const date = new Date(yearNum, monthNum - 1, d);
      if (date.getDay() === 0) { // Sunday
        sundayCount++;
        const weekNum = Math.ceil(d / 7);
        sundays.push({
          week: weekNum,
          dateNum: d,
          label: `${weekNum}주차 주일 (${d}일)`
        });
      }
    }
    return sundays;
  };

  const sundaysList = React.useMemo(() => {
    return getSundaysInMonth(yearVal, monthVal);
  }, [yearVal, monthVal]);

  const sundayVal = React.useMemo(() => {
    const matchedSunday = sundaysList.find(s => String(s.dateNum) === dayVal);
    return matchedSunday ? String(matchedSunday.dateNum) : 'custom';
  }, [sundaysList, dayVal]);

  // Custom Day Calendar Popover States
  const [isCalOpen, setIsCalOpen] = useState(false);
  const calRef = React.useRef<HTMLDivElement>(null);

  const getCalendarCells = (y: number, m: number) => {
    if (!y || !m) return [];
    const firstDayIndex = new Date(y, m - 1, 1).getDay();
    const daysInMonth = new Date(y, m, 0).getDate();
    const cells: Array<number | null> = [];
    for (let i = 0; i < firstDayIndex; i++) {
      cells.push(null);
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push(d);
    }
    return cells;
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (calRef.current && !calRef.current.contains(event.target as Node)) {
        setIsCalOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);



  // 3. 차대 분개 라인을 위한 동적 필드 리스트 관리 (useFieldArray)
  const { fields, append, remove } = useFieldArray({
    control,
    name: 'line_items'
  });

  // 4. 실시간 입력 값 와칭 (차변/대변 합산 모니터링)
  const watchedLineItems = watch('line_items') || [];

  const balanceStats = useMemo(() => {
    let totalDebit = 0;
    let totalCredit = 0;
    let debitCount = 0;
    let creditCount = 0;

    watchedLineItems.forEach((item) => {
      const amount = Number(item?.amount) || 0;
      if (item?.direction === 'debit') {
        totalDebit += amount;
        debitCount++;
      } else if (item?.direction === 'credit') {
        totalCredit += amount;
        creditCount++;
      }
    });

    const isBalanced = totalDebit === totalCredit && totalDebit > 0 && debitCount > 0 && creditCount > 0;
    const difference = Math.abs(totalDebit - totalCredit);
    const majorDirection = totalDebit > totalCredit ? 'debit' : totalCredit > totalDebit ? 'credit' : 'balanced';

    return {
      totalDebit,
      totalCredit,
      debitCount,
      creditCount,
      isBalanced,
      difference,
      majorDirection
    };
  }, [watchedLineItems]);

  // 5. 계정과목 트리 분류 연산 (자산, 부채, 자본, 수익, 비용)
  const accountsGrouped = useMemo(() => {
    const groups: Record<string, Account[]> = {
      asset: [],
      liability: [],
      equity: [],
      revenue: [],
      expense: [],
    };
    
    accounts.forEach((acc) => {
      if (groups[acc.type]) {
        groups[acc.type].push(acc);
      }
    });
    
    return groups;
  }, [accounts]);

  // 6. 전표 폼 제출 액션 발동
  const handleFormSubmit = async (data: JournalEntryFormValues) => {
    setIsSubmitting(true);
    setServerError(null);
    try {
      const res = await createJournalEntry(data);
      if (res.success) {
        reset({
          description: '',
          transaction_date: data.transaction_date,
          status: 'posted',
          line_items: [
            { account_id: '', direction: 'debit', amount: undefined as any },
            { account_id: '', direction: 'credit', amount: undefined as any },
          ]
        });
        onSubmitSuccess();
        
        // 입력 후 엔터키 또는 제출 성공 후 자동으로 적요 칸으로 포커스 복귀
        setTimeout(() => {
          descriptionInputRef.current?.focus();
        }, 50);
      } else {
        setServerError(res.error || '회계 전표 분개 등록 처리에 실패했습니다.');
      }
    } catch (e) {
      setServerError('서버 통신 중 알 수 없는 장애가 일어났습니다.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-6">
      
      {serverError && (
        <div className="p-3.5 rounded-xl border border-red-500/20 bg-red-500/5 text-xs text-red-400 font-semibold flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{serverError}</span>
        </div>
      )}

      {/* 전표 기본 메타데이터 정보 */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* 적요 */}
        <div className="md:col-span-2">
          <label htmlFor="description" className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
            적요 / 분개 전표 명세 <span className="text-amber-500">*</span>
          </label>
          <input
            id="description"
            type="text"
            className={`w-full px-3.5 py-2 rounded-xl bg-slate-900 border ${
              errors.description ? 'border-red-500 focus:ring-red-500' : 'border-slate-800 focus:ring-amber-500'
            } text-slate-100 placeholder-slate-600 focus:outline-none focus:ring-2 text-xs transition duration-200`}
            placeholder="예: 5월 4주차 주일예배 헌금 총 수납 및 현금 예치"
            disabled={isSubmitting}
            {...descriptionRegister}
            ref={(e) => {
              descriptionRef(e);
              descriptionInputRef.current = e;
            }}
          />
          {errors.description && (
            <p className="mt-1 text-[10px] text-red-500 font-medium">{errors.description.message}</p>
          )}
        </div>

        {/* 전표 일자 */}
        <div>
          <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
            전표 전기 일자 <span className="text-amber-500">*</span>
          </label>
          <div className="space-y-1.5">
            <div className="flex gap-1.5 items-center">
              {/* 연도 */}
              <div className="flex-[0.8] min-w-[65px]">
                <select
                  value={yearVal}
                  onChange={(e) => handleDatePartChange('year', e.target.value)}
                  disabled={isSubmitting}
                  className="w-full px-2 py-2.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-200 text-xs md:text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 cursor-pointer transition-all duration-200"
                >
                  {Array.from({ length: 11 }, (_, i) => String(2021 + i)).map((y) => (
                    <option key={y} value={y}>{y}년</option>
                  ))}
                </select>
              </div>

              {/* 월 */}
              <div className="flex-[0.6] min-w-[50px]">
                <select
                  value={monthVal}
                  onChange={(e) => handleDatePartChange('month', e.target.value)}
                  disabled={isSubmitting}
                  className="w-full px-1.5 py-2.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-200 text-xs md:text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 cursor-pointer transition-all duration-200"
                >
                  {Array.from({ length: 12 }, (_, i) => String(i + 1)).map((m) => (
                    <option key={m} value={m}>{m}월</option>
                  ))}
                </select>
              </div>

              {/* 일자 선택 달력 창 버튼 */}
              <div className="flex-[2] min-w-[130px] relative" ref={calRef}>
                <input type="hidden" {...register('transaction_date')} />
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setIsCalOpen(!isCalOpen)}
                  className={`w-full px-3 py-2.5 rounded-lg bg-slate-900 border ${
                    errors.transaction_date ? 'border-red-500 focus:ring-red-500' : 'border-slate-800'
                  } text-slate-200 text-xs md:text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 text-left flex justify-between items-center cursor-pointer`}
                >
                  <span>{dayVal ? `${dayVal}일` : '-- 일 --'}</span>
                  <span className="text-slate-500 text-xs">📅</span>
                </button>

                {/* 달력 창 팝오버 */}
                {isCalOpen && (
                  <div className="absolute right-0 mt-1 p-3 rounded-xl border border-slate-800 bg-slate-950 shadow-2xl z-50 w-64 animate-fade-in">
                    <div className="text-center text-[11px] font-bold text-amber-500/95 pb-1 border-b border-slate-900">
                      {yearVal ? `${yearVal}년` : ''} {monthVal ? `${Number(monthVal)}월` : '달력'}
                    </div>
                    <div className="grid grid-cols-7 gap-1 text-center text-[10px] mt-2">
                      {['일', '월', '화', '수', '목', '금', '토'].map((wd, i) => (
                        <div key={wd} className={`font-bold py-1 ${i === 0 ? 'text-red-500' : i === 6 ? 'text-blue-500' : 'text-slate-400'}`}>
                          {wd}
                        </div>
                      ))}
                      {getCalendarCells(Number(yearVal), Number(monthVal)).map((day, idx) => {
                        if (day === null) {
                          return <div key={`empty-${idx}`} />;
                        }
                        const isSelected = Number(dayVal) === day;
                        const isSunday = idx % 7 === 0;
                        const isSaturday = idx % 7 === 6;
                        
                        return (
                          <button
                            key={`day-${day}`}
                            type="button"
                            onClick={() => {
                              const y = yearVal;
                              const m = monthVal.padStart(2, '0');
                              const d = String(day).padStart(2, '0');
                              setValue('transaction_date', `${y}-${m}-${d}`, {
                                shouldValidate: true,
                                shouldDirty: true,
                              });
                              setIsCalOpen(false);
                            }}
                            className={`py-1 rounded-md text-[11px] transition-all duration-150 font-medium cursor-pointer ${
                              isSelected 
                                ? 'bg-amber-500 text-slate-950 font-bold' 
                                : 'hover:bg-slate-900 text-slate-200'
                            } ${
                              !isSelected && isSunday ? 'text-red-500' : ''
                            } ${
                              !isSelected && isSaturday ? 'text-blue-400' : ''
                            }`}
                          >
                            {day}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* 요일 및 주차 자동 계산 레이블 배지 */}
            {dateLabel && (
              <div className="inline-flex items-center px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-[10px] font-bold text-amber-500/90 shadow-sm animate-fade-in">
                📅 {dateLabel}
              </div>
            )}
          </div>
          {errors.transaction_date && <p className="mt-1 text-[10px] text-red-500 font-medium">{errors.transaction_date.message}</p>}
        </div>
      </div>

      {/* 복식 분개 라인 아이템 세부 그리드 */}
      <div className="space-y-3">
        <div className="flex justify-between items-center pb-2 border-b border-slate-900">
          <h4 className="text-xs font-bold text-slate-300">
            📊 복식 분개 상세 분개장 (Line Items)
          </h4>
          <button
            type="button"
            onClick={() => append({ account_id: '', direction: 'debit', amount: undefined as any })}
            className="px-2.5 py-1.5 rounded-lg border border-slate-800 hover:border-slate-700 bg-slate-900 hover:bg-slate-850 text-slate-300 hover:text-slate-100 font-bold text-[10.5px] flex items-center gap-1 transition cursor-pointer"
            disabled={isSubmitting}
          >
            <Plus className="h-3 w-3" />
            분개 라인 추가
          </button>
        </div>

        {/* 라인 루프 */}
        <div className="space-y-3 max-h-[220px] overflow-y-auto pr-1">
          {fields.map((field, idx) => (
            <div key={field.id} className="grid grid-cols-12 gap-3 items-center p-3.5 rounded-xl border border-slate-900/80 bg-slate-950/40 relative group hover:border-slate-800 transition">
              {/* 계정과목 트리 선택기 */}
              <div className="col-span-5">
                <label className="block text-[8.5px] font-extrabold text-slate-500 uppercase tracking-widest mb-1 font-mono">
                  {idx + 1}. 계정과목 트리
                </label>
                {isAccountsLoading ? (
                  <div className="h-8.5 rounded-lg bg-slate-900 border border-slate-850 flex items-center px-3 text-[10px] text-slate-500">
                    <Loader2 className="h-3 w-3 animate-spin mr-1.5" /> 계정 로드 중...
                  </div>
                ) : (
                  <select
                    className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-[11px] text-slate-300 focus:outline-none focus:ring-1 focus:ring-amber-500 cursor-pointer"
                    disabled={isSubmitting}
                    {...register(`line_items.${idx}.account_id` as const)}
                  >
                    <option value="">-- 계정 코드 선택 --</option>
                    {Object.entries(accountsGrouped).map(([type, accList]) => {
                      if (accList.length === 0) return null;
                      return (
                        <optgroup key={type} label={ACCOUNT_TYPE_LABELS[type] || type} className="bg-slate-950 font-bold text-slate-400">
                          {accList.map((acc) => (
                            <option key={acc.id} value={acc.id} className="text-slate-100 font-medium">
                              {acc.id} &bull; {acc.name}
                            </option>
                          ))}
                        </optgroup>
                      );
                    })}
                  </select>
                )}
              </div>

              {/* 차변/대변 구분 */}
              <div className="col-span-3">
                <label className="block text-[8.5px] font-extrabold text-slate-500 uppercase tracking-widest mb-1 font-mono">
                  차대 구분
                </label>
                <select
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-[11px] text-slate-300 focus:outline-none focus:ring-1 focus:ring-amber-500 cursor-pointer"
                  disabled={isSubmitting}
                  {...register(`line_items.${idx}.direction` as const)}
                >
                  <option value="debit">차변 (Debit)</option>
                  <option value="credit">대변 (Credit)</option>
                </select>
              </div>

              {/* 분개 금액 */}
              <div className="col-span-3">
                <label className="block text-[8.5px] font-extrabold text-slate-500 uppercase tracking-widest mb-1 font-mono">
                  분개 금액 (₩)
                </label>
                <input
                  type="number"
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-[11px] text-slate-100 focus:outline-none focus:ring-1 focus:ring-amber-500 font-mono text-right"
                  placeholder="0"
                  disabled={isSubmitting}
                  onFocus={(e) => e.target.select()}
                  {...register(`line_items.${idx}.amount` as const, {
                    valueAsNumber: true
                  })}
                />
              </div>

              {/* 삭감 아이콘 */}
              <div className="col-span-1 flex justify-center pt-4">
                <button
                  type="button"
                  onClick={() => remove(idx)}
                  disabled={isSubmitting || fields.length <= 2}
                  className="p-1.5 rounded bg-slate-900 hover:bg-red-950/20 text-slate-500 hover:text-red-400 disabled:opacity-30 border border-slate-850 hover:border-red-900/20 transition cursor-pointer"
                  title="분개 라인 삭제"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
        {errors.line_items && (
          <p className="text-[10px] text-red-500 font-medium px-1">⚠️ {errors.line_items.message}</p>
        )}
      </div>

      {/* ⚖️ 실시간 대차 일치 여부 판독 시각 대시보드 */}
      <div className="p-4 rounded-2xl border border-slate-900 bg-slate-950/50 space-y-3.5">
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4 text-center font-mono">
          <div className="p-2.5 rounded-xl bg-slate-900/40 border border-slate-900">
            <span className="text-[9px] font-bold text-slate-500 block uppercase tracking-wider">차변 합계 (Debit)</span>
            <strong className="text-sm font-bold text-slate-200 mt-1 block">
              ₩{balanceStats.totalDebit.toLocaleString()}
            </strong>
          </div>
          <div className="p-2.5 rounded-xl bg-slate-900/40 border border-slate-900">
            <span className="text-[9px] font-bold text-slate-500 block uppercase tracking-wider">대변 합계 (Credit)</span>
            <strong className="text-sm font-bold text-slate-200 mt-1 block">
              ₩{balanceStats.totalCredit.toLocaleString()}
            </strong>
          </div>
          <div className="col-span-2 md:col-span-1 p-2.5 rounded-xl bg-slate-900/40 border border-slate-900 flex flex-col justify-center items-center">
            <span className="text-[9px] font-bold text-slate-500 block uppercase tracking-wider">대차 차액 (Diff)</span>
            <strong className={`text-sm font-bold mt-1 block ${
              balanceStats.difference === 0 ? 'text-slate-400' : 'text-amber-500'
            }`}>
              ₩{balanceStats.difference.toLocaleString()}
            </strong>
          </div>
        </div>

        {/* 대차 일치 시각 알림판 */}
        <div className="flex items-center justify-center py-1">
          {balanceStats.isBalanced ? (
            <div className="px-4 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[10.5px] font-bold flex items-center gap-1.5 animate-fade-in shadow-lg">
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>차대 밸런스 일치 완료 (원장 전기 준비가 완료되었습니다)</span>
            </div>
          ) : (
            <div className="px-4 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-400 text-[10.5px] font-bold flex items-center gap-1.5 shadow-lg">
              <AlertTriangle className="h-3.5 w-3.5 animate-pulse" />
              <span>
                {balanceStats.totalDebit === 0 && balanceStats.totalCredit === 0 
                  ? '각 분개 라인에 금액을 입력해 대차 균형을 맞춰 주세요.' 
                  : `대차 불일치: ₩${balanceStats.difference.toLocaleString()}원 차이 (${
                      balanceStats.majorDirection === 'debit' ? '차변 초과' : '대변 초과'
                    })`
                }
              </span>
            </div>
          )}
        </div>
      </div>

      {/* 하단 제어 버튼 그룹 */}
      <div className="flex justify-end gap-3 pt-4 border-t border-slate-900">
        <button
          type="button"
          onClick={onCancel}
          disabled={isSubmitting}
          className="px-5 py-2.5 rounded-xl border border-slate-900 text-slate-400 hover:text-slate-200 hover:bg-slate-900 font-medium text-xs disabled:opacity-40 transition cursor-pointer"
        >
          작성 취소
        </button>
        <button
          type="submit"
          disabled={isSubmitting || !balanceStats.isBalanced}
          className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-black text-xs disabled:opacity-40 shadow-lg shadow-amber-500/10 flex items-center gap-2 cursor-pointer transition transform hover:-translate-y-0.5"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-950" />
              전표 분개 승인 중...
            </>
          ) : (
            '복식 전표 전기 및 원장 기록'
          )}
        </button>
      </div>
    </form>
  );
}
