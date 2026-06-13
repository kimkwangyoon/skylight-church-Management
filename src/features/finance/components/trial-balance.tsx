'use client';

import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getTrialBalance } from '../actions/finance-ledger-actions';

export default function TrialBalance() {
  const currentYearStr = new Date().getFullYear().toString();
  const [year, setYear] = useState(currentYearStr);

  // 1. 합계잔액시산표 연산 데이터 로딩 (TanStack Query 연동)
  const { data: rows, isLoading, isError } = useQuery({
    queryKey: ['finance-trial-balance', { year }],
    queryFn: () => getTrialBalance(year),
  });

  // 2. 전체 대차 합계 계산
  const totalDebitTotal = rows?.reduce((sum, r) => sum + r.debit_total, 0) || 0;
  const totalCreditTotal = rows?.reduce((sum, r) => sum + r.credit_total, 0) || 0;
  const totalDebitBalance = rows?.reduce((sum, r) => sum + r.debit_balance, 0) || 0;
  const totalCreditBalance = rows?.reduce((sum, r) => sum + r.credit_balance, 0) || 0;

  // 차대 대칭 균형 검증 매칭
  const isPerfectBalance = 
    Math.abs(totalDebitTotal - totalCreditTotal) < 0.01 && 
    Math.abs(totalDebitBalance - totalCreditBalance) < 0.01;

  return (
    <div className="space-y-6">
      {/* 년도 조작 및 상태 필터바 */}
      <div className="p-5 rounded-2xl bg-slate-900/50 border border-slate-800/80 backdrop-blur-md flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <label className="text-xs font-bold uppercase tracking-wider text-slate-400">회계 연도 설정</label>
          <select
            value={year}
            onChange={(e) => setYear(e.target.value)}
            className="px-4 py-2 rounded-lg bg-slate-950 border border-slate-800 text-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
          >
            <option value="2026">2026 회계연도</option>
            <option value="2027">2027 회계연도</option>
            <option value="2025">2025 회계연도</option>
          </select>
        </div>

        {/* 대차 증명 검증 뱃지 */}
        <div>
          {isLoading ? (
            <span className="text-slate-500 text-xs">잔액 검산 계산중...</span>
          ) : isPerfectBalance ? (
            <span className="px-3 py-1.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-xs font-bold flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
              대차 대조 균형 완벽 일치 (차대변 오차 0원)
            </span>
          ) : (
            <span className="px-3 py-1.5 rounded-full bg-red-500/10 text-red-400 border border-red-500/20 text-xs font-bold flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-red-400" />
              경고: 차대변 잔액 불일치 (회계 오류 수정 필요)
            </span>
          )}
        </div>
      </div>

      {/* 시산표 명세 그리드 격자 */}
      <div className="rounded-2xl border border-slate-800/80 bg-slate-900/20 backdrop-blur-md overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              {/* 복단 대형 회계 헤더 라인 */}
              <tr className="border-b border-slate-800 bg-slate-900/50 text-slate-400 font-bold uppercase tracking-wider text-center">
                <th colSpan={2} className="py-3.5 px-4 border-r border-slate-900 w-1/3">차 변 (Debits)</th>
                <th rowSpan={2} className="py-3.5 px-4 border-r border-slate-900 w-1/4">계정과목 (Account)</th>
                <th colSpan={2} className="py-3.5 px-4 w-1/3">대 변 (Credits)</th>
              </tr>
              <tr className="border-b border-slate-800 bg-slate-900/30 text-slate-500 font-semibold tracking-wider text-right">
                <th className="py-2.5 px-4 w-[16.6%] border-r border-slate-900">잔 액</th>
                <th className="py-2.5 px-4 w-[16.6%] border-r border-slate-900">합 계</th>
                <th className="py-2.5 px-4 w-[16.6%] border-r border-slate-900">합 계</th>
                <th className="py-2.5 px-4 w-[16.6%]">잔 액</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-900 text-slate-300 font-mono">
              {isLoading ? (
                <tr>
                  <td colSpan={5} className="py-24 text-center text-slate-500 font-sans">
                    <div className="flex flex-col items-center gap-3">
                      <svg className="animate-spin h-8 w-8 text-amber-500" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                      </svg>
                      <span>실시간 회계 거래 내역을 집계 중입니다...</span>
                    </div>
                  </td>
                </tr>
              ) : isError ? (
                <tr>
                  <td colSpan={5} className="py-16 text-center text-red-400 font-sans">
                    시산표 생성에 실패했습니다.
                  </td>
                </tr>
              ) : !rows || rows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-16 text-center text-slate-500 font-sans">
                    해당 연도에 발생한 회계 기록이 존재하지 않습니다.
                  </td>
                </tr>
              ) : (
                rows.map((r) => {
                  const isPostable = !r.is_group;
                  return (
                    <tr
                      key={r.account_id}
                      className={`hover:bg-slate-900/20 transition-colors duration-100 text-right ${
                        r.is_group ? 'bg-slate-900/30 text-slate-200 font-bold' : 'text-slate-400'
                      }`}
                    >
                      {/* 차변 잔액 */}
                      <td className="py-3 px-4 border-r border-slate-900 text-emerald-400 font-bold">
                        {r.debit_balance > 0 ? r.debit_balance.toLocaleString() : '-'}
                      </td>
                      
                      {/* 차변 합계 */}
                      <td className="py-3 px-4 border-r border-slate-900 text-slate-300">
                        {r.debit_total > 0 ? r.debit_total.toLocaleString() : '-'}
                      </td>

                      {/* 계정과목명 (센터 정렬) */}
                      <td className="py-3 px-4 border-r border-slate-900 text-center font-sans">
                        <div className="flex items-center justify-center gap-1.5">
                          <span className="text-[10px] text-slate-500 font-mono">[{r.code}]</span>
                          <span className={`${r.is_group ? 'text-slate-100 font-extrabold' : 'text-slate-300'}`}>
                            {r.name}
                          </span>
                        </div>
                      </td>

                      {/* 대변 합계 */}
                      <td className="py-3 px-4 border-r border-slate-900 text-slate-300">
                        {r.credit_total > 0 ? r.credit_total.toLocaleString() : '-'}
                      </td>

                      {/* 대변 잔액 */}
                      <td className="py-3 px-4 text-emerald-400 font-bold">
                        {r.credit_balance > 0 ? r.credit_balance.toLocaleString() : '-'}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            
            {/* 합계잔액 대차조 대조 요약 피날레 행 */}
            {rows && rows.length > 0 && (
              <tfoot>
                <tr className="bg-slate-900 font-bold text-right border-t border-slate-800 text-slate-100">
                  <td className="py-4 px-4 border-r border-slate-900 text-emerald-400 font-extrabold text-sm">
                    {totalDebitBalance.toLocaleString()}원
                  </td>
                  <td className="py-4 px-4 border-r border-slate-900 text-slate-200 text-sm">
                    {totalDebitTotal.toLocaleString()}원
                  </td>
                  <td className="py-4 px-4 border-r border-slate-900 text-center font-sans text-xs text-slate-400">
                    합 계 (Balanced Sum)
                  </td>
                  <td className="py-4 px-4 border-r border-slate-900 text-slate-200 text-sm">
                    {totalCreditTotal.toLocaleString()}원
                  </td>
                  <td className="py-4 px-4 text-emerald-400 font-extrabold text-sm">
                    {totalCreditBalance.toLocaleString()}원
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
    </div>
  );
}
