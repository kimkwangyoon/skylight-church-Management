'use client';

import React, { useState, useMemo } from 'react';
import { Expense } from '../schemas/expense-schema';
import { ShieldAlert, TrendingDown } from 'lucide-react';

const getExpenseCategory = (accountId: string, accountName: string): string => {
  const name = accountName || '';
  if (['501', '506', '507', '508'].includes(accountId) || name.includes('예배') || name.includes('선교') || name.includes('상회') || name.includes('사례')) {
    return '예배/선교';
  }
  if (['502', '505', '509', '510', '511'].includes(accountId) || name.includes('임대') || name.includes('공과') || name.includes('사무') || name.includes('비품') || name.includes('차량')) {
    return '관리/운영';
  }
  if (['503', '512'].includes(accountId) || name.includes('교육') || name.includes('활동') || name.includes('세미나')) {
    return '교육/활동';
  }
  if (['504', '513'].includes(accountId) || name.includes('구제') || name.includes('봉사') || name.includes('복지')) {
    return '복지/구제';
  }
  return '관리/운영';
};

const getCategoryBadgeColor = (val: string) => {
  if (val === '예배/선교') {
    return 'bg-amber-500/10 text-amber-400 border-amber-500/20';
  } else if (val === '관리/운영') {
    return 'bg-sky-500/10 text-sky-400 border-sky-500/20';
  } else if (val === '교육/활동') {
    return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20';
  } else if (val === '복지/구제') {
    return 'bg-rose-500/10 text-rose-450 border-rose-500/20';
  }
  return 'bg-slate-800 text-slate-400 border-slate-700';
};

interface ExpenseTableProps {
  rowData: Expense[];
  onDelete: (id: string) => void;
  onEdit?: (expense: Expense) => void;
}

export default function ExpenseTable({ rowData, onDelete, onEdit }: ExpenseTableProps) {
  const [sortField, setSortField] = useState<keyof Expense>('transaction_date');
  const [sortAsc, setSortAsc] = useState<boolean>(false); // 최신 지출 기록이 맨 위로 오도록 내림차순 기본값

  const handleSort = (field: keyof Expense) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(true);
    }
  };

  const sortedData = useMemo(() => {
    return [...rowData].sort((a, b) => {
      let aVal = a[sortField] || '';
      let bVal = b[sortField] || '';

      if (sortField === 'amount') {
        aVal = Number(aVal);
        bVal = Number(bVal);
      }

      if (aVal < bVal) return sortAsc ? -1 : 1;
      if (aVal > bVal) return sortAsc ? 1 : -1;
      return 0;
    });
  }, [rowData, sortField, sortAsc]);

  const getBadgeColor = (val: string) => {
    if (val.includes('예배') || val.includes('선교')) {
      return 'bg-amber-500/10 text-amber-400 border-amber-500/20';
    } else if (val.includes('관리') || val.includes('운영')) {
      return 'bg-sky-500/10 text-sky-400 border-sky-500/20';
    } else if (val.includes('교육') || val.includes('활동')) {
      return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20';
    } else if (val.includes('복지') || val.includes('구제')) {
      return 'bg-rose-500/10 text-rose-450 border-rose-500/20';
    }
    return 'bg-violet-500/10 text-violet-400 border-violet-500/20';
  };

  return (
    <div className="w-full rounded-2xl border border-slate-900 bg-slate-950/20 backdrop-blur-md overflow-hidden shadow-2xl">
      {rowData.length === 0 ? (
        <div className="py-20 text-center flex flex-col items-center justify-center gap-3">
          <ShieldAlert className="h-10 w-10 text-slate-600" />
          <span className="text-xs text-slate-500 font-semibold tracking-wider">등록된 지출 내역이 없습니다.</span>
        </div>
      ) : (
        <div className="overflow-x-auto scrollbar-thin scrollbar-track-slate-950 scrollbar-thumb-slate-900">
          <table className="w-full text-left text-xs border-collapse min-w-[900px]">
            <thead className="bg-slate-950/80 text-slate-400 font-bold border-b border-slate-900 uppercase tracking-wider select-none">
              <tr>
                <th className="p-4 cursor-pointer hover:text-slate-200 transition w-36" onClick={() => handleSort('transaction_date')}>
                  지출일자 {sortField === 'transaction_date' ? (sortAsc ? '▲' : '▼') : ''}
                </th>
                <th className="p-4 text-slate-400 transition w-36">
                  대분류
                </th>
                <th className="p-4 cursor-pointer hover:text-slate-200 transition w-44" onClick={() => handleSort('account_name')}>
                  지출 항목 (과목) {sortField === 'account_name' ? (sortAsc ? '▲' : '▼') : ''}
                </th>
                <th className="p-4 cursor-pointer hover:text-slate-200 transition w-40" onClick={() => handleSort('asset_account_name')}>
                  결제 수단 {sortField === 'asset_account_name' ? (sortAsc ? '▲' : '▼') : ''}
                </th>
                <th className="p-4 cursor-pointer hover:text-slate-200 transition w-40" onClick={() => handleSort('amount')}>
                  지출 금액 {sortField === 'amount' ? (sortAsc ? '▲' : '▼') : ''}
                </th>
                <th className="p-4 cursor-pointer hover:text-slate-200 transition" onClick={() => handleSort('description')}>
                  지출 적요 (적요 내용) {sortField === 'description' ? (sortAsc ? '▲' : '▼') : ''}
                </th>
                <th className="p-4 text-center w-36">관리 액션</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-900/40 text-slate-350 bg-slate-950/5">
              {sortedData.map((expense) => {
                return (
                  <tr key={expense.id} className="hover:bg-rose-500/[0.01] hover:text-slate-100 transition duration-155">
                    <td className="p-4 font-mono text-slate-400">
                      {expense.transaction_date ? new Date(expense.transaction_date).toLocaleDateString('ko-KR', {
                        year: 'numeric',
                        month: '2-digit',
                        day: '2-digit'
                      }) : '-'}
                    </td>
                    <td className="p-4">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${getCategoryBadgeColor(getExpenseCategory(expense.account_id, expense.account_name))}`}>
                        {getExpenseCategory(expense.account_id, expense.account_name)}
                      </span>
                    </td>
                    <td className="p-4">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${getBadgeColor(expense.account_name)}`}>
                        {expense.account_name}
                      </span>
                    </td>
                    <td className="p-4 font-semibold text-slate-200">
                      💳 {expense.asset_account_name}
                    </td>
                    <td className="p-4 font-mono font-bold text-rose-400 text-sm">
                      ₩{Math.round(Number(expense.amount || 0)).toLocaleString()}원
                    </td>
                    <td className="p-4 text-slate-300 font-medium truncate max-w-[250px]" title={expense.description || ''}>
                      {expense.description}
                    </td>
                    <td className="p-4 text-center">
                      <div className="flex gap-2 items-center justify-center">
                        {onEdit && (
                          <button
                            onClick={() => onEdit(expense)}
                            className="px-2.5 py-1 text-xs rounded-lg bg-slate-900 border border-slate-800 hover:border-slate-700 text-slate-355 hover:text-slate-100 transition cursor-pointer"
                          >
                            수정
                          </button>
                        )}
                        <button
                          onClick={() => {
                            if (confirm(`해당 지출 수납 기록을 삭제하시겠습니까?\n삭제 시 회계 장부 복식 분개 전표도 함께 삭제됩니다.`)) {
                              onDelete(expense.id);
                            }
                          }}
                          className="px-2.5 py-1 text-xs rounded-lg bg-red-950/20 border border-red-900/25 hover:border-red-800/40 text-red-400 hover:text-red-300 transition cursor-pointer"
                        >
                          삭제
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
