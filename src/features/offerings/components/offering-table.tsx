'use client';

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getOfferings, deleteOffering, getOfferingAccounts } from '../actions/offering-actions';

export default function OfferingTable() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [accountId, setAccountId] = useState('ALL');
  const [page, setPage] = useState(1);
  const limit = 10;

  // 1. 헌금 유형 계정과목 필터 목록 로딩
  const { data: accounts } = useQuery({
    queryKey: ['offering-accounts-filter'],
    queryFn: () => getOfferingAccounts(),
  });

  // 2. 헌금 수납 목록 실시간 쿼리 데이터 연동
  const { data, isLoading, isError } = useQuery({
    queryKey: ['offerings', { search, startDate, endDate, accountId, page }],
    queryFn: () => getOfferings({ search, startDate, endDate, accountId, page, limit }),
  });

  // 3. 수납 기록 취소/삭제 Mutation
  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteOffering(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['offerings'] });
      // 회계 전표가 삭제되었으므로 전표 쿼리도 무효화 유도
      queryClient.invalidateQueries({ queryKey: ['finance'] });
      alert('헌금 기록 및 연동된 복식부기 회계 전표가 정상 취소 삭제되었습니다.');
    },
    onError: (err: any) => {
      alert('삭제 실패: ' + err.message);
    },
  });

  const handleDelete = (id: string, name: string, amount: number) => {
    if (confirm(`정말로 [${name}] 성도님의 [금 ${amount.toLocaleString()}원] 수납 건을 취소 삭제하시겠습니까?\n주의: 복식부기 연동 전표 및 분개 내역도 동시 소거됩니다.`)) {
      deleteMutation.mutate(id);
    }
  };

  // 현재 노출 중인 페이지 금액 합계
  const pageTotalAmount = data?.offerings.reduce((sum, o) => sum + o.amount, 0) || 0;

  return (
    <div className="space-y-6">
      {/* 헌금 수납 필터 제어 대시바 */}
      <div className="p-5 rounded-2xl bg-slate-900/50 border border-slate-800/80 backdrop-blur-md flex flex-wrap items-center justify-between gap-6">
        <div className="flex flex-wrap items-center gap-3 w-full xl:w-auto">
          {/* 헌금 수납 검색 */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 w-full sm:w-auto">
            <label className="text-xs font-bold text-slate-350 min-w-[100px] shrink-0">
              헌금 수납 검색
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
                placeholder="봉헌 성명 검색..."
                className="w-full pl-9 pr-4 py-2 rounded-lg bg-slate-950 border border-slate-800 text-slate-200 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500 text-sm h-[38px]"
              />
            </div>
          </div>

          {/* 헌금 종류 필터 */}
          <select
            value={accountId}
            onChange={(e) => {
              setAccountId(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-slate-300 focus:outline-none focus:ring-2 focus:ring-amber-500 text-sm w-full sm:w-auto h-[38px]"
          >
            <option value="ALL">전체 헌금 종류</option>
            {accounts?.map((acc: any) => (
              <option key={acc.id} value={acc.id}>{acc.name}</option>
            ))}
          </select>

          {/* 날짜 범위 지정 */}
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
      </div>

      {/* 헌금 수납 목록 그리드 테이블 */}
      <div className="rounded-2xl border border-slate-800/80 bg-slate-900/20 backdrop-blur-md overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-900/40 text-slate-400 font-semibold text-xs tracking-wider uppercase">
                <th className="py-4 px-6 w-1/6">봉헌 일자</th>
                <th className="py-4 px-6 w-1/6">봉헌 성도</th>
                <th className="py-4 px-6 w-1/6">직분</th>
                <th className="py-4 px-6 w-1/5">헌금 유형 (과목)</th>
                <th className="py-4 px-6 text-right w-1/5">봉헌 금액 (₩)</th>
                <th className="py-4 px-6 w-1/4">비고 (메모)</th>
                <th className="py-4 px-6 text-center">장부 작업</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-900 text-slate-200">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-24 text-center text-slate-500">
                    <div className="flex flex-col items-center gap-3">
                      <svg className="animate-spin h-8 w-8 text-amber-500" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                      </svg>
                      <span>헌금 원장 명세를 조회하는 중입니다...</span>
                    </div>
                  </td>
                </tr>
              ) : isError ? (
                <tr>
                  <td colSpan={7} className="py-20 text-center text-red-400">
                    헌금 대장 데이터 로딩 중 에러가 발생했습니다.
                  </td>
                </tr>
              ) : !data || data.offerings.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-20 text-center text-slate-500">
                    등록되어 있거나 필터와 부합하는 헌금 수납 기록이 없습니다.
                  </td>
                </tr>
              ) : (
                data.offerings.map((o) => (
                  <tr key={o.id} className="hover:bg-slate-900/30 transition-colors duration-150">
                    {/* 봉헌일 */}
                    <td className="py-3.5 px-6 font-mono text-slate-300">
                      {o.offering_date}
                    </td>

                    {/* 봉헌자 */}
                    <td className="py-3.5 px-6 font-bold">
                      {o.is_anonymous ? (
                        <span className="px-2 py-0.5 text-[10px] font-bold rounded bg-slate-800 text-slate-400 border border-slate-700 uppercase tracking-wide">
                          무명(익명)
                        </span>
                      ) : (
                        o.member_name
                      )}
                    </td>

                    {/* 직분 */}
                    <td className="py-3.5 px-6">
                      {!o.is_anonymous && o.member_position ? (
                        <span className="px-1.5 py-0.5 text-[10px] rounded bg-slate-850 text-slate-400 border border-slate-800">
                          {o.member_position}
                        </span>
                      ) : (
                        '-'
                      )}
                    </td>

                    {/* 유형 */}
                    <td className="py-3.5 px-6">
                      <span className="inline-flex items-center gap-1 text-slate-300 font-semibold">
                        <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                        {o.account_name}
                      </span>
                    </td>

                    {/* 금액 */}
                    <td className="py-3.5 px-6 text-right font-mono font-bold text-amber-400 text-base">
                      {o.amount.toLocaleString()}원
                    </td>

                    {/* 비고 */}
                    <td className="py-3.5 px-6 text-slate-400 text-xs truncate max-w-[180px]" title={o.memo || ''}>
                      {o.memo || '-'}
                    </td>

                    {/* 작업 단추 */}
                    <td className="py-3.5 px-6 text-center">
                      <button
                        onClick={() => handleDelete(o.id, o.member_name || '무명', o.amount)}
                        className="px-2.5 py-1.5 rounded bg-red-950/20 hover:bg-red-900/30 text-red-400 hover:text-red-300 text-xs font-semibold focus:outline-none transition"
                      >
                        🗑️ 수납 취소
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            {/* 합계 요약 푸터 행 */}
            {data && data.offerings.length > 0 && (
              <tfoot>
                <tr className="bg-slate-900/60 font-bold border-t border-slate-800 text-slate-300">
                  <td colSpan={4} className="py-4 px-6 text-center text-xs text-slate-400">
                    현재 페이지 헌금 합계액
                  </td>
                  <td className="py-4 px-6 text-right font-mono text-lg text-amber-400 font-extrabold">
                    {pageTotalAmount.toLocaleString()}원
                  </td>
                  <td colSpan={2}></td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>

        {/* 페이지네이션 바 */}
        {data && data.totalPages > 1 && (
          <div className="p-4 bg-slate-900/30 border-t border-slate-800/80 flex items-center justify-between">
            <span className="text-xs text-slate-400">
              총 <strong className="text-slate-200">{data.totalCount}</strong>건의 수납 명세 중 {(page - 1) * limit + 1} - {Math.min(page * limit, data.totalCount)}번째 내역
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
    </div>
  );
}
