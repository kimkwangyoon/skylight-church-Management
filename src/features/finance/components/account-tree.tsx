'use client';

import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { getAccounts } from '../actions/finance-ledger-actions';
import { FinanceAccount } from '../types';

export default function AccountTree() {
  const { data: accounts, isLoading, isError } = useQuery({
    queryKey: ['finance-accounts-tree-view'],
    queryFn: getAccounts,
  });

  if (isLoading) {
    return (
      <div className="py-20 text-center text-slate-500">
        <svg className="animate-spin h-8 w-8 text-amber-500 mx-auto mb-3" fill="none" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
        </svg>
        <span>계정과목 분류체계를 빌드하는 중입니다...</span>
      </div>
    );
  }

  if (isError) {
    return <div className="py-10 text-center text-red-400">분류 탐색 오류가 발생했습니다.</div>;
  }

  // 계정 유형별 그룹핑
  const categories: Record<string, { label: string; items: FinanceAccount[] }> = {
    Asset: { label: '🏢 자산 (Assets)', items: [] },
    Liability: { label: '⚖️ 부채 (Liabilities)', items: [] },
    Equity: { label: '✊ 자본 (Equity)', items: [] },
    Revenue: { label: '🪙 수입 (Revenue - 헌금 등)', items: [] },
    Expense: { label: '💸 지출 (Expense - 부서예산 등)', items: [] },
  };

  accounts?.forEach(acc => {
    if (categories[acc.type]) {
      categories[acc.type].items.push(acc);
    }
  });

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {Object.entries(categories).map(([typeKey, cat]) => (
        <div key={typeKey} className="p-5 rounded-2xl border border-slate-800/80 bg-slate-900/10 backdrop-blur-md space-y-4">
          <h3 className="text-base font-bold text-slate-200 border-b border-slate-900 pb-3 flex items-center justify-between">
            <span>{cat.label}</span>
            <span className="text-[10px] bg-slate-850 px-2 py-0.5 rounded text-slate-400 font-normal">
              총 {cat.items.length}개 과목
            </span>
          </h3>

          <div className="space-y-1 max-h-[350px] overflow-y-auto pr-2">
            {cat.items.length === 0 ? (
              <div className="text-xs text-slate-600 text-center py-6">등록된 계정과목이 없습니다.</div>
            ) : (
              cat.items.map(acc => {
                // 루트 부모 폴더가 아닌 계정은 20px 들여쓰기 마킹
                const isChild = acc.parent_id !== null;
                return (
                  <div
                    key={acc.id}
                    className={`flex items-center justify-between p-2.5 rounded-lg border transition ${
                      acc.is_group
                        ? 'bg-slate-900/40 border-slate-850 text-slate-300 font-bold'
                        : 'bg-slate-950/40 border-transparent text-slate-400 hover:bg-slate-900/20 hover:border-slate-800/60'
                    }`}
                    style={{ marginLeft: isChild ? '20px' : '0px' }}
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-slate-600 text-xs font-mono">{isChild ? '└─' : '📁'}</span>
                      <span className="font-mono text-xs text-slate-500 bg-slate-950 px-1.5 py-0.5 rounded border border-slate-900">
                        {acc.code}
                      </span>
                      <span className="text-xs text-slate-300">{acc.name}</span>
                    </div>

                    <div className="flex items-center gap-2">
                      {acc.is_group ? (
                        <span className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-850 text-[9px] font-bold text-slate-400 uppercase tracking-wide">
                          그룹 계정
                        </span>
                      ) : (
                        <>
                          {acc.type === 'Expense' && acc.budget_amount > 0 && (
                            <span className="text-[10px] text-amber-500/80 font-mono">
                              예산: {Number(acc.budget_amount).toLocaleString()}원
                            </span>
                          )}
                          <span className="px-1.5 py-0.5 rounded bg-amber-500/5 border border-amber-500/10 text-[9px] font-bold text-amber-400 uppercase tracking-wide">
                            전표 기입가능
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
