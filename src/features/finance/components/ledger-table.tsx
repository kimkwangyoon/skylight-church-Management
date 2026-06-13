'use client';

import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getGeneralLedger } from '../actions/finance-ledger-actions';
import { TransactionWithItems } from '../types';

export default function LedgerTable() {
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [expandedTxId, setExpandedTxId] = useState<string | null>(null);

  // 1. 총계정원장 데이터 로딩 (TanStack Query 연동)
  const { data: ledger, isLoading, isError } = useQuery({
    queryKey: ['finance-general-ledger', { startDate, endDate }],
    queryFn: () => getGeneralLedger({ startDate, endDate }),
  });

  const toggleExpand = (id: string) => {
    setExpandedTxId(prev => (prev === id ? null : id));
  };

  const getEntryTypeLabel = (type: 'DEBIT' | 'CREDIT') => {
    return type === 'DEBIT' ? (
      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-500/10 text-blue-400 border border-blue-500/20 uppercase tracking-wide">
        차변 (De)
      </span>
    ) : (
      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-500/10 text-rose-400 border border-rose-500/20 uppercase tracking-wide">
        대변 (Cr)
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* 검색 및 필터 패널 */}
      <div className="p-5 rounded-2xl bg-slate-900/50 border border-slate-800/80 backdrop-blur-md flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
          {/* 지출 수납 검색 */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 w-full sm:w-auto">
            <label className="text-xs font-bold text-slate-350 min-w-[100px] shrink-0">
              지출 수납 검색
            </label>
            <div className="flex items-center gap-2 flex-1 min-w-[180px]">
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 h-[38px]"
              />
              <span className="text-slate-600">~</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 h-[38px]"
              />
            </div>
          </div>
        </div>

        <span className="text-xs text-slate-400">
          총 <strong className="text-slate-200">{ledger?.length || 0}</strong>건의 결산 전표 조회됨
        </span>
      </div>

      {/* 장부 테이블 */}
      <div className="space-y-3">
        {isLoading ? (
          <div className="py-24 text-center text-slate-500 rounded-2xl border border-slate-800 bg-slate-900/10">
            <svg className="animate-spin h-8 w-8 text-amber-500 mx-auto mb-3" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
            </svg>
            <span>복식 원장 데이터를 집계하는 중입니다...</span>
          </div>
        ) : isError ? (
          <div className="py-12 text-center text-red-400 rounded-2xl border border-slate-800 bg-slate-900/10">
            원장 조회 중 오류가 발생했습니다.
          </div>
        ) : !ledger || ledger.length === 0 ? (
          <div className="py-20 text-center text-slate-500 rounded-2xl border border-slate-800 bg-slate-900/10">
            조회 범위 내에 발생한 결산 전표 거래가 존재하지 않습니다.
          </div>
        ) : (
          ledger.map((tx) => {
            // 전표의 총 거래 대차 금액 산출 (한쪽 변의 합만 계산)
            const txTotalAmount = tx.items
              .filter(item => item.entry_type === 'DEBIT')
              .reduce((sum, item) => sum + item.amount, 0);

            const isExpanded = expandedTxId === tx.id;

            return (
              <div
                key={tx.id}
                className="rounded-2xl border border-slate-900 bg-slate-950/40 hover:bg-slate-900/10 transition duration-150 overflow-hidden"
              >
                {/* 1. 마스터 전표 요약 바 (헤더) */}
                <div
                  onClick={() => toggleExpand(tx.id)}
                  className="p-4 flex items-center justify-between gap-4 cursor-pointer select-none"
                >
                  <div className="flex items-center gap-4">
                    <span className="font-mono text-slate-400 text-sm bg-slate-900 px-3 py-1.5 rounded-lg border border-slate-850">
                      📅 {tx.transaction_date}
                    </span>
                    <div>
                      <h4 className="text-sm font-bold text-slate-100">{tx.description}</h4>
                      <p className="text-[10px] text-slate-500 mt-0.5">전표번호: {tx.id.substring(0, 8)}...</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <span className="text-[10px] font-bold text-slate-500 block uppercase tracking-wider">대차 거래 총액</span>
                      <span className="text-base font-bold text-amber-500 font-mono">
                        {txTotalAmount.toLocaleString()}원
                      </span>
                    </div>
                    <span className="text-slate-600 text-sm transition-transform duration-200" style={{ transform: isExpanded ? 'rotate(180deg)' : 'rotate(0deg)' }}>
                      ▼
                    </span>
                  </div>
                </div>

                {/* 2. 전표 하위 차대변 상세 분개 (확장 영역) */}
                {isExpanded && (
                  <div className="px-4 pb-4 pt-1 bg-slate-900/20 border-t border-slate-900">
                    <div className="overflow-x-auto rounded-xl border border-slate-900 bg-slate-950/60">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="border-b border-slate-900 bg-slate-900/30 text-slate-500 font-semibold tracking-wider uppercase">
                            <th className="py-2.5 px-4 w-28">구분</th>
                            <th className="py-2.5 px-4 w-32">계정코드</th>
                            <th className="py-2.5 px-4 w-44">계정과목</th>
                            <th className="py-2.5 px-4 text-right w-36">차변금액 (De)</th>
                            <th className="py-2.5 px-4 text-right w-36">대변금액 (Cr)</th>
                            <th className="py-2.5 px-4">항목 적요/비고</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-900 text-slate-300 font-medium">
                          {tx.items.map((item) => (
                            <tr key={item.id} className="hover:bg-slate-900/10">
                              <td className="py-3 px-4">{getEntryTypeLabel(item.entry_type)}</td>
                              <td className="py-3 px-4 font-mono text-slate-400">{item.account_code}</td>
                              <td className="py-3 px-4 font-bold text-slate-200">{item.account_name}</td>
                              
                              {/* 차변 금액 */}
                              <td className="py-3 px-4 text-right font-mono font-bold text-slate-200">
                                {item.entry_type === 'DEBIT' ? `${item.amount.toLocaleString()}원` : '-'}
                              </td>
                              
                              {/* 대변 금액 */}
                              <td className="py-3 px-4 text-right font-mono font-bold text-slate-200">
                                {item.entry_type === 'CREDIT' ? `${item.amount.toLocaleString()}원` : '-'}
                              </td>

                              <td className="py-3 px-4 text-slate-400 italic">
                                {item.memo || '-'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
