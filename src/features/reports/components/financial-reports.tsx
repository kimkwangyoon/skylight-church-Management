'use client';

import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getWeeklyBulletinReport } from '../actions/report-actions';
import { getBudgetVSActual } from '@/features/finance/actions/finance-ledger-actions';

export default function FinancialReports() {
  const [bulletinDate, setBulletinDate] = useState(new Date().toISOString().substring(0, 10));
  const [budgetYear, setBudgetYear] = useState(new Date().getFullYear().toString());

  // 1. 금주 주간 헌금 주보 통계 조회
  const { data: weeklyData, isLoading: isWeeklyLoading } = useQuery({
    queryKey: ['weekly-bulletin-report', bulletinDate],
    queryFn: () => getWeeklyBulletinReport(bulletinDate),
  });

  // 2. 예산 대비 지출 집행 보고서 조회
  const { data: budgetData, isLoading: isBudgetLoading } = useQuery({
    queryKey: ['budget-vs-actual-report', budgetYear],
    queryFn: () => getBudgetVSActual(budgetYear),
  });

  // 주보 텍스트 클립보드 원클릭 복사
  const handleCopyBulletinText = () => {
    if (!weeklyData) return;

    let text = `[하늘빛교회 주간 헌금 집계 보고]\n`;
    text += `• 집계 주간: ${weeklyData.startDate} ~ ${weeklyData.endDate}\n`;
    text += `---------------------------------------\n`;
    
    weeklyData.breakdown.forEach((item) => {
      text += `• ${item.name} : ${item.total.toLocaleString()}원 (${item.count}건)\n`;
    });
    
    text += `---------------------------------------\n`;
    text += `• 주간 합계액 : ${weeklyData.totalAmount.toLocaleString()}원\n`;
    text += `위와 같이 주간 하나님의 제단에 봉헌되었습니다.`;

    navigator.clipboard.writeText(text);
    alert('금주 헌금 수납 내역이 주보 텍스트 형식으로 클립보드에 복사되었습니다! 주보 편집기에 바로 붙여넣기 하세요.');
  };

  // 집행률 컬러 테마 매핑 헬퍼
  const getExecutionColorClass = (rate: number) => {
    if (rate > 100) return 'bg-red-500';
    if (rate > 80) return 'bg-amber-500';
    return 'bg-emerald-500';
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      
      {/* 1. 주보 기재용 주간 헌금 수납 현황 복사기 */}
      <div className="lg:col-span-1 p-5 rounded-2xl border border-slate-900 bg-slate-950/40 backdrop-blur-md space-y-6 flex flex-col justify-between">
        <div className="space-y-4">
          <div className="flex flex-col gap-1">
            <h3 className="text-base font-bold text-slate-200 flex items-center gap-2">
              <span>📋</span> 주보 게재용 헌금 복사기
            </h3>
            <p className="text-[11px] text-slate-500 leading-normal">
              선택한 날짜가 속한 주간(월요일~일요일) 동안 수납 처리된 모든 헌금액을 과목별로 집합 집계하여 주보용 텍스트로 즉시 내보냅니다.
            </p>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-[10px] font-semibold text-slate-500 uppercase tracking-wider mb-1.5">기준 일자 선택</label>
              <input
                type="date"
                value={bulletinDate}
                onChange={(e) => setBulletinDate(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>

            {/* 실시간 주간 요약 미리보기 */}
            <div className="p-4 rounded-xl border border-slate-900 bg-slate-950/60 font-mono text-[11px] leading-relaxed text-slate-300 min-h-[160px] flex flex-col justify-between">
              {isWeeklyLoading ? (
                <div className="text-center text-slate-600 py-12 font-sans">주간 통계 집계 연산중...</div>
              ) : !weeklyData || weeklyData.breakdown.length === 0 ? (
                <div className="text-center text-slate-600 py-12 font-sans">해당 주간에 등록된 헌금 수납 기록이 없습니다.</div>
              ) : (
                <>
                  <div>
                    <span className="text-[10px] text-amber-500 font-bold block mb-2">[주보 게재 텍스트 프리뷰]</span>
                    <p className="font-sans text-slate-400">집계 주간: {weeklyData.startDate} ~ {weeklyData.endDate}</p>
                    <p className="my-1 border-b border-dashed border-slate-900" />
                    {weeklyData.breakdown.map((item, idx) => (
                      <p key={idx}>• {item.name} : {item.total.toLocaleString()}원 ({item.count}건)</p>
                    ))}
                    <p className="my-1 border-b border-dashed border-slate-900" />
                  </div>
                  <p className="font-bold text-slate-100">주간 합계: {weeklyData.totalAmount.toLocaleString()}원</p>
                </>
              )}
            </div>
          </div>
        </div>

        <button
          onClick={handleCopyBulletinText}
          disabled={!weeklyData || weeklyData.breakdown.length === 0}
          className="w-full py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold focus:outline-none focus:ring-2 focus:ring-amber-500 transition text-xs shadow-md disabled:opacity-40 disabled:hover:bg-amber-500 flex items-center justify-center gap-1.5"
        >
          <span>📋</span> 주보 기재용 텍스트 복사하기
        </button>
      </div>

      {/* 2. 예산 대비 지출 집행 현황표 */}
      <div className="lg:col-span-2 p-5 rounded-2xl border border-slate-900 bg-slate-950/40 backdrop-blur-md space-y-4">
        <div className="flex items-center justify-between border-b border-slate-900 pb-3">
          <div className="flex flex-col gap-0.5">
            <h3 className="text-base font-bold text-slate-200 flex items-center gap-2">
              <span>💸</span> 부서별 지출 예산 대비 실제 집행 보고서
            </h3>
            <p className="text-[11px] text-slate-500 leading-normal">
              금년도 설정된 부서별 지출(Expense) 계정과목들의 연간 예산 대비 실제 차대변 분개장 지출 전표 실적 비율입니다.
            </p>
          </div>

          <select
            value={budgetYear}
            onChange={(e) => setBudgetYear(e.target.value)}
            className="px-2.5 py-1.5 rounded bg-slate-900 border border-slate-800 text-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-amber-500"
          >
            <option value="2026">2026 회계연도</option>
            <option value="2027">2027 회계연도</option>
            <option value="2025">2025 회계연도</option>
          </select>
        </div>

        {/* 집행률 명세 리스트 */}
        <div className="space-y-4 max-h-[360px] overflow-y-auto pr-2">
          {isBudgetLoading ? (
            <div className="py-24 text-center text-slate-500 text-xs">예산 대비 실제 통장 잔고 실적을 집계하는 중입니다...</div>
          ) : !budgetData || budgetData.length === 0 ? (
            <div className="py-16 text-center text-slate-500 text-xs">등록된 예산 수치 또는 지출 내역이 존재하지 않습니다.</div>
          ) : (
            budgetData.map((row) => (
              <div key={row.account_id} className="p-3.5 rounded-xl border border-slate-900 bg-slate-950/20 space-y-2.5">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[10px] text-slate-500 bg-slate-900 px-1.5 py-0.5 rounded border border-slate-850">{row.code}</span>
                    <span className="text-slate-200">{row.name}</span>
                  </div>
                  
                  <div className="text-right">
                    <span className="text-slate-400 font-mono">
                      {row.actual_amount.toLocaleString()} / {row.budget_amount.toLocaleString()}원
                    </span>
                    <span className={`ml-3 font-bold font-mono ${
                      row.execution_rate > 100 ? 'text-red-400' : row.execution_rate > 80 ? 'text-amber-400' : 'text-emerald-400'
                    }`}>
                      ({row.execution_rate}%)
                    </span>
                  </div>
                </div>

                {/* 게이지 바 */}
                <div className="w-full h-2 rounded-full bg-slate-900 overflow-hidden border border-slate-850">
                  <div 
                    className={`h-full rounded-full transition-all duration-500 ${getExecutionColorClass(row.execution_rate)}`}
                    style={{ width: `${Math.min(row.execution_rate, 100)}%` }}
                  />
                </div>

                {/* 예산 초과 경고 뱃지 */}
                {row.execution_rate > 100 && (
                  <p className="text-[10px] text-red-400 font-bold flex items-center gap-1.5 animate-pulse">
                    <span>⚠️</span> 경고: 배정된 연간 부서 예산 한도액을 초과하여 회계 전표가 승인 기입되었습니다!
                  </p>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
