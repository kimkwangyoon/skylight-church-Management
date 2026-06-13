'use client';

import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import AccountTree from '@/features/finance/components/account-tree';
import LedgerTable from '@/features/finance/components/ledger-table';
import TransactionForm from '@/features/finance/components/transaction-form';
import TrialBalance from '@/features/finance/components/trial-balance';
import { getTrialBalance, createTransaction } from '@/features/finance/actions/finance-ledger-actions';
import { TransactionFormValues } from '@/features/finance/schemas/finance-schema';

type TabType = 'trial-balance' | 'record-transaction' | 'ledger' | 'account-tree';

export default function FinancePage() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<TabType>('trial-balance');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // 실시간 요약 카드를 위한 당해 연도 시산표 데이터 미리 로드
  const currentYear = new Date().getFullYear().toString();
  const { data: trialBalance } = useQuery({
    queryKey: ['finance-trial-balance-summary', currentYear],
    queryFn: () => getTrialBalance(currentYear),
  });

  // 요약 메트릭 계산
  const totalAssets = trialBalance
    ?.filter(r => r.type === 'Asset' && !r.is_group)
    .reduce((sum, r) => sum + r.debit_balance, 0) || 0;

  const totalRevenue = trialBalance
    ?.filter(r => r.type === 'Revenue' && !r.is_group)
    .reduce((sum, r) => sum + r.credit_balance, 0) || 0;

  const totalExpense = trialBalance
    ?.filter(r => r.type === 'Expense' && !r.is_group)
    .reduce((sum, r) => sum + r.debit_balance, 0) || 0;

  const totalDebitTotal = trialBalance?.reduce((sum, r) => sum + r.debit_total, 0) || 0;
  const totalCreditTotal = trialBalance?.reduce((sum, r) => sum + r.credit_total, 0) || 0;
  const isBalanced = Math.abs(totalDebitTotal - totalCreditTotal) < 0.01;

  // 전표 등록 제출 처리기
  const handleTransactionSubmit = async (values: TransactionFormValues) => {
    setIsSubmitting(true);
    try {
      const result = await createTransaction(values);
      if (result.success) {
        // 캐시 무효화로 재정 데이터 실시간 리프레시
        queryClient.invalidateQueries({ queryKey: ['finance-trial-balance'] });
        queryClient.invalidateQueries({ queryKey: ['finance-trial-balance-summary'] });
        queryClient.invalidateQueries({ queryKey: ['finance-general-ledger'] });
        queryClient.invalidateQueries({ queryKey: ['finance-accounts-tree-view'] });
        
        alert('전표가 완벽히 균형을 이루며 성공적으로 회계 장부에 기입되었습니다!');
        setActiveTab('ledger'); // 기입 완료 후 원장 탭으로 이동
        return { success: true };
      } else {
        alert(result.error || '전표 기입 중 오류가 발생했습니다.');
        return { success: false, error: result.error };
      }
    } catch (err: any) {
      alert('서버 처리 오류가 발생했습니다: ' + err.message);
      return { success: false, error: err.message };
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex-1 w-full max-w-7xl mx-auto p-4 md:p-8 space-y-8">
      {/* 1. 네비게이션 헤더 */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-900 pb-6">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-500 uppercase tracking-wider mb-2">
            <span>🏛️</span> 하늘빛교회 ERP <span>&gt;</span> 재정본부 <span>&gt;</span> 복식부기 회계
          </div>
          <h1 className="text-3xl font-extrabold text-slate-100 tracking-tight flex items-center gap-2">
            회계 관리 및 복식 장부
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            체계적이고 투명한 재정을 위한 복식 전표 기입, 실시간 합계잔액시산표 및 총계정원장 관리 시스템입니다.
          </p>
        </div>
        
        {/* 신규 전표 작성 단추 (바로 탭 이동) */}
        {activeTab !== 'record-transaction' && (
          <button
            onClick={() => setActiveTab('record-transaction')}
            className="px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold focus:outline-none focus:ring-2 focus:ring-amber-500 transition-all duration-200 text-sm flex items-center justify-center gap-2 shadow-lg shadow-amber-500/10 md:self-end"
          >
            <span>📝</span> 신규 복식 전표 기입
          </button>
        )}
      </div>

      {/* 2. 대시보드 실시간 주요 메트릭 카드 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* 회계 상태 */}
        <div className="p-5 rounded-2xl border border-slate-900 bg-slate-950/40 backdrop-blur-md flex items-center gap-4">
          <div className="p-3 rounded-xl bg-slate-900 border border-slate-850 text-xl">⚖️</div>
          <div>
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">장부 건전성</span>
            <div className="flex items-center gap-1.5 mt-0.5">
              {isBalanced ? (
                <>
                  <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                  <span className="text-sm font-extrabold text-emerald-400">대차 완벽 일치</span>
                </>
              ) : (
                <>
                  <span className="h-2 w-2 rounded-full bg-red-500" />
                  <span className="text-sm font-extrabold text-red-400">대차 오차 발생</span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* 자산 잔액 */}
        <div className="p-5 rounded-2xl border border-slate-900 bg-slate-950/40 backdrop-blur-md flex items-center gap-4">
          <div className="p-3 rounded-xl bg-slate-900 border border-slate-850 text-xl text-blue-400">🏢</div>
          <div>
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">자산 총액 (Asset)</span>
            <span className="text-base font-extrabold font-mono text-slate-100 block mt-0.5">
              {totalAssets.toLocaleString()}원
            </span>
          </div>
        </div>

        {/* 수입 누적 */}
        <div className="p-5 rounded-2xl border border-slate-900 bg-slate-950/40 backdrop-blur-md flex items-center gap-4">
          <div className="p-3 rounded-xl bg-slate-900 border border-slate-850 text-xl text-amber-500">🪙</div>
          <div>
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">수입 총액 (Revenue)</span>
            <span className="text-base font-extrabold font-mono text-amber-500 block mt-0.5">
              {totalRevenue.toLocaleString()}원
            </span>
          </div>
        </div>

        {/* 지출 집행 */}
        <div className="p-5 rounded-2xl border border-slate-900 bg-slate-950/40 backdrop-blur-md flex items-center gap-4">
          <div className="p-3 rounded-xl bg-slate-900 border border-slate-850 text-xl text-rose-400">💸</div>
          <div>
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">지출 집행 (Expense)</span>
            <span className="text-base font-extrabold font-mono text-slate-100 block mt-0.5">
              {totalExpense.toLocaleString()}원
            </span>
          </div>
        </div>
      </div>

      {/* 3. 복식 회계 주요 탭 메뉴 컨트롤러 */}
      <div className="flex border-b border-slate-900 overflow-x-auto scrollbar-none">
        <button
          onClick={() => setActiveTab('trial-balance')}
          className={`px-5 py-3 text-xs font-bold uppercase tracking-wider border-b-2 transition whitespace-nowrap ${
            activeTab === 'trial-balance'
              ? 'border-amber-500 text-amber-500 bg-amber-500/5'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          📊 합계잔액시산표 (Trial Balance)
        </button>
        <button
          onClick={() => setActiveTab('record-transaction')}
          className={`px-5 py-3 text-xs font-bold uppercase tracking-wider border-b-2 transition whitespace-nowrap ${
            activeTab === 'record-transaction'
              ? 'border-amber-500 text-amber-500 bg-amber-500/5'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          ✍️ 복식 전표 기입 (Record)
        </button>
        <button
          onClick={() => setActiveTab('ledger')}
          className={`px-5 py-3 text-xs font-bold uppercase tracking-wider border-b-2 transition whitespace-nowrap ${
            activeTab === 'ledger'
              ? 'border-amber-500 text-amber-500 bg-amber-500/5'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          📖 총계정원장 (General Ledger)
        </button>
        <button
          onClick={() => setActiveTab('account-tree')}
          className={`px-5 py-3 text-xs font-bold uppercase tracking-wider border-b-2 transition whitespace-nowrap ${
            activeTab === 'account-tree'
              ? 'border-amber-500 text-amber-500 bg-amber-500/5'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          📁 계정과목 체계 (Account Tree)
        </button>
      </div>

      {/* 4. 활성화된 탭 패널 컨텐츠 렌더러 */}
      <div className="space-y-6">
        {activeTab === 'trial-balance' && (
          <div className="space-y-4">
            <div className="flex flex-col gap-1.5">
              <h2 className="text-lg font-bold text-slate-100 flex items-center gap-2">
                <span>📊</span> 합계잔액시산표
              </h2>
              <p className="text-slate-400 text-xs">
                모든 계정과목의 차변 및 대변의 누적 합계와 잔액을 대조하여 회계상 장부 오류를 검출하는 최종 검증 문서입니다.
              </p>
            </div>
            <TrialBalance />
          </div>
        )}

        {activeTab === 'record-transaction' && (
          <div className="p-6 md:p-8 rounded-2xl border border-slate-900 bg-slate-950/40 backdrop-blur-md space-y-6">
            <div className="flex flex-col gap-1.5 border-b border-slate-900 pb-4">
              <h2 className="text-lg font-bold text-slate-100 flex items-center gap-2">
                <span>✍️</span> 신규 복식 회계 전표 기입
              </h2>
              <p className="text-slate-400 text-xs">
                복식부기의 대차균형의 원리에 입각하여, 차변(Debit)과 대변(Credit)의 거래 가치 합계가 반드시 일치해야 장부에 확정 기입됩니다.
              </p>
            </div>
            <TransactionForm 
              onSubmit={handleTransactionSubmit} 
              onCancel={() => setActiveTab('trial-balance')}
              isLoading={isSubmitting}
            />
          </div>
        )}

        {activeTab === 'ledger' && (
          <div className="space-y-4">
            <div className="flex flex-col gap-1.5">
              <h2 className="text-lg font-bold text-slate-100 flex items-center gap-2">
                <span>📖</span> 총계정원장 거래 세부 내역
              </h2>
              <p className="text-slate-400 text-xs">
                발생한 모든 전표의 건별 세부 차대변 분개 상세 내역을 일자별 역순으로 조회하고 추적할 수 있습니다.
              </p>
            </div>
            <LedgerTable />
          </div>
        )}

        {activeTab === 'account-tree' && (
          <div className="space-y-4">
            <div className="flex flex-col gap-1.5">
              <h2 className="text-lg font-bold text-slate-100 flex items-center gap-2">
                <span>📁</span> 교인 재정 계정과목 체계 (Chart of Accounts)
              </h2>
              <p className="text-slate-400 text-xs">
                하늘빛교회 ERP 시스템에서 정의된 자산, 부채, 자본, 수입, 지출 계정과목 분류 구조입니다.
              </p>
            </div>
            <AccountTree />
          </div>
        )}
      </div>
    </div>
  );
}
