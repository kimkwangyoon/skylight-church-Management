'use client';

import React, { useState, useMemo } from 'react';
import { Expense } from '../schemas/expense-schema';
import { Account } from '../schemas/finance-single-schema';
import { batchUpdateExpenses } from '../actions/finance-actions';
import { X, AlertTriangle } from 'lucide-react';

interface ExpenseBatchModalProps {
  expenses: Expense[];
  currentSearchTerm: string;
  currentTypeFilter: string;
  accounts: Account[];
  onClose: () => void;
  onSuccess: () => void;
}

export default function ExpenseBatchModal({
  expenses,
  currentSearchTerm,
  currentTypeFilter,
  accounts,
  onClose,
  onSuccess,
}: ExpenseBatchModalProps) {
  const [filterSearch, setFilterSearch] = useState(currentSearchTerm);
  const [filterAccountId, setFilterAccountId] = useState(
    currentTypeFilter === 'ALL' ? '' : currentTypeFilter
  );

  const [targetCategory, setTargetCategory] = useState('');
  const [targetAccountId, setTargetAccountId] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const expenseAccounts = useMemo(() => {
    return accounts.filter((a) => a.type === 'expense');
  }, [accounts]);

  // 대분류 판정 헬퍼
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

  // 대분류 카테고리별 그룹
  const groupedExpenseAccounts = useMemo(() => {
    const groups: Record<string, Account[]> = {
      '예배/선교': [],
      '관리/운영': [],
      '교육/활동': [],
      '복지/구제': []
    };
    expenseAccounts.forEach(acc => {
      const grp = acc.category || getExpenseCategory(acc.id, acc.name);
      if (!groups[grp]) {
        groups[grp] = [];
      }
      groups[grp].push(acc);
    });
    return groups;
  }, [expenseAccounts]);

  // 타겟 대분류 선택 시 타겟 소분류 자동 기입
  const handleTargetCategoryChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newCat = e.target.value;
    setTargetCategory(newCat);
    const grpList = groupedExpenseAccounts[newCat] || [];
    if (grpList.length > 0) {
      setTargetAccountId(grpList[0].id);
    } else {
      setTargetAccountId('');
    }
  };

  // 조건에 매칭되는 대상 지출 내역 필터링 및 건수 산출
  const matchedExpenses = useMemo(() => {
    return expenses.filter((e) => {
      const desc = e.description || '';
      const spender = e.spender || '';
      
      const matchText =
        !filterSearch ||
        desc.toLowerCase().includes(filterSearch.toLowerCase()) ||
        spender.toLowerCase().includes(filterSearch.toLowerCase()) ||
        getExpenseCategory(e.account_id, e.account_name).toLowerCase().includes(filterSearch.toLowerCase());

      const matchAcc = !filterAccountId || e.account_id === filterAccountId;
      return matchText && matchAcc;
    });
  }, [expenses, filterSearch, filterAccountId]);

  const handleExecute = async () => {
    if (matchedExpenses.length === 0) {
      setErrorMsg('일괄 수정 대상 내역이 존재하지 않습니다.');
      return;
    }
    if (!targetAccountId) {
      setErrorMsg('변경할 지출 항목을 선택해 주세요.');
      return;
    }

    const matchedAcc = expenseAccounts.find(a => a.id === targetAccountId);
    if (!matchedAcc) {
      setErrorMsg('올바르지 않은 계정과목입니다.');
      return;
    }

    const confirmMsg = `정말로 조건에 일치하는 지출 내역 ${matchedExpenses.length}건을 일괄적으로 '${matchedAcc.name}'(으)로 수정하시겠습니까?\n연동된 복식부기 회계 전표 차변(비용)도 함께 자동 갱신됩니다.`;
    if (!confirm(confirmMsg)) return;

    setIsSubmitting(true);
    setErrorMsg(null);

    const ids = matchedExpenses.map(e => e.id);
    try {
      const res = await batchUpdateExpenses(ids, targetAccountId);
      if (res.success) {
        alert(`성공적으로 ${res.successCount}건의 지출이 일괄 수정되었습니다.`);
        onSuccess();
        onClose();
      } else {
        setErrorMsg(res.error || '일부 데이터 갱신 중 에러가 발생했습니다.');
      }
    } catch (e: any) {
      setErrorMsg(e.message || '일괄 수정 중 시스템 에러가 발생했습니다.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#07090e]/85 backdrop-blur-md flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-3xl border border-slate-900 bg-slate-950/80 p-6 shadow-2xl relative overflow-hidden animate-fade-in">
        {/* 닫기 버튼 */}
        <button
          onClick={onClose}
          disabled={isSubmitting}
          className="absolute top-4 right-4 text-slate-500 hover:text-slate-200 cursor-pointer disabled:opacity-30"
        >
          <X className="h-5 w-5" />
        </button>

        {/* 타이틀 */}
        <div className="space-y-1 mb-5">
          <h3 className="text-base font-black text-slate-100 flex items-center gap-2">
            <span>🔄</span> 지출 내역 조건별 일괄 수정
          </h3>
          <p className="text-[10px] text-slate-400 leading-relaxed">
            잘못 입력된 지출 항목을 검색 필터 조건(적요 단어 및 기존 계정)에 맞춰 한 번에 일괄 갱신합니다.
          </p>
        </div>

        {errorMsg && (
          <div className="p-3 mb-4 rounded-xl border border-red-500/20 bg-red-500/5 text-[11px] text-red-400 font-semibold flex items-start gap-1.5">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="space-y-4 text-xs">
          {/* 1단계: 조건 지정 */}
          <div className="p-4 rounded-2xl bg-slate-900/40 border border-slate-850 space-y-3">
            <h4 className="font-bold text-amber-500 flex items-center gap-1">
              <span>1.</span> 일괄 수정 대상 조건 지정
            </h4>
            
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-semibold text-slate-400 mb-1">적요 / 지출자 검색 단어</label>
                <input
                  type="text"
                  value={filterSearch}
                  onChange={(e) => setFilterSearch(e.target.value)}
                  placeholder="예: 마이크, 임대, 차량..."
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-slate-200 placeholder-slate-600 text-xs focus:outline-none focus:ring-1 focus:ring-amber-500 h-[36px]"
                />
              </div>

              <div>
                <label className="block text-[10px] font-semibold text-slate-400 mb-1">기존 지출 항목 (계정과목)</label>
                <select
                  value={filterAccountId}
                  onChange={(e) => setFilterAccountId(e.target.value)}
                  className="w-full px-2 py-2 rounded-lg bg-slate-950 border border-slate-800 text-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-amber-500 cursor-pointer h-[36px]"
                >
                  <option value="">전체 지출 종류</option>
                  {expenseAccounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* 실시간 영향 건수 프리뷰 */}
            <div className="pt-2 border-t border-slate-850/50 flex justify-between items-center text-[11px]">
              <span className="text-slate-400 font-medium">선택 조건에 부합하는 내역:</span>
              <span className="font-black text-amber-500 font-mono text-sm bg-amber-500/5 px-2 py-0.5 rounded border border-amber-500/10">
                {matchedExpenses.length}건
              </span>
            </div>
          </div>

          {/* 2단계: 변경 목표 */}
          <div className="p-4 rounded-2xl bg-slate-900/40 border border-slate-850 space-y-3">
            <h4 className="font-bold text-emerald-450 flex items-center gap-1">
              <span>2.</span> 변경할 지출 항목 지정
            </h4>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-semibold text-slate-400 mb-1">변경할 대분류</label>
                <select
                  value={targetCategory}
                  onChange={handleTargetCategoryChange}
                  className="w-full px-2 py-2 rounded-lg bg-slate-950 border border-slate-800 text-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-emerald-500 cursor-pointer h-[36px]"
                >
                  <option value="">-- 대분류 선택 --</option>
                  <option value="예배/선교">예배/선교</option>
                  <option value="관리/운영">관리/운영</option>
                  <option value="교육/활동">교육/활동</option>
                  <option value="복지/구제">복지/구제</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-semibold text-slate-400 mb-1">변경할 소분류 (지출 항목)</label>
                <select
                  value={targetAccountId}
                  onChange={(e) => setTargetAccountId(e.target.value)}
                  className="w-full px-2 py-2 rounded-lg bg-slate-950 border border-slate-800 text-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-emerald-500 cursor-pointer h-[36px]"
                  disabled={!targetCategory}
                >
                  <option value="">-- 항목 선택 --</option>
                  {targetCategory && (groupedExpenseAccounts[targetCategory] || []).map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </div>

        {/* 액션 버튼 */}
        <div className="flex justify-end gap-2.5 pt-4 mt-5 border-t border-slate-900">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="px-4 py-2 rounded-xl border border-slate-850 text-slate-400 hover:text-slate-200 hover:bg-slate-900 transition font-bold text-[11px] cursor-pointer disabled:opacity-40"
          >
            취소
          </button>
          <button
            type="button"
            onClick={handleExecute}
            disabled={isSubmitting || matchedExpenses.length === 0 || !targetAccountId}
            className="px-5 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-bold transition text-[11px] shadow-lg shadow-amber-500/10 cursor-pointer disabled:from-slate-800 disabled:to-slate-850 disabled:text-slate-500 disabled:cursor-not-allowed disabled:shadow-none"
          >
            {isSubmitting ? '수정 적용 중...' : '일괄 수정 실행'}
          </button>
        </div>
      </div>
    </div>
  );
}
