'use client';

import React, { useState } from 'react';
import DonationReceiptView from '@/features/reports/components/donation-receipt-view';
import FinancialReports from '@/features/reports/components/financial-reports';

type TabType = 'receipts' | 'financial-stats';

export default function ReportsPage() {
  const [activeTab, setActiveTab] = useState<TabType>('receipts');

  return (
    <div className="flex-1 w-full max-w-7xl mx-auto p-4 md:p-8 space-y-8 no-bg-print">
      {/* 1. 네비게이션 헤더 */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-900 pb-6 no-print">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-500 uppercase tracking-wider mb-2">
            <span>🏛️</span> 하늘빛교회 ERP <span>&gt;</span> 행정본부 <span>&gt;</span> 결산 및 발급 보고서
          </div>
          <h1 className="text-3xl font-extrabold text-slate-100 tracking-tight flex items-center gap-2">
            재정 결산 및 기부금 영수증
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            성도들의 기부금 영수증을 국세청 법정 서식에 맞춰 발급하고, 주간 재정 주보 생성 및 부서 예산 집행률 보고서를 한눈에 조회합니다.
          </p>
        </div>
      </div>

      {/* 2. 메인 탭 메뉴 컨트롤러 */}
      <div className="flex border-b border-slate-900 overflow-x-auto scrollbar-none no-print">
        <button
          onClick={() => setActiveTab('receipts')}
          className={`px-5 py-3 text-xs font-bold uppercase tracking-wider border-b-2 transition whitespace-nowrap ${
            activeTab === 'receipts'
              ? 'border-amber-500 text-amber-500 bg-amber-500/5'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          📄 연말정산 기부금 영수증 (Donation Receipt)
        </button>
        <button
          onClick={() => setActiveTab('financial-stats')}
          className={`px-5 py-3 text-xs font-bold uppercase tracking-wider border-b-2 transition whitespace-nowrap ${
            activeTab === 'financial-stats'
              ? 'border-amber-500 text-amber-500 bg-amber-500/5'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          📈 재정 주보 복사 & 예산 집행 보고서 (Reports)
        </button>
      </div>

      {/* 3. 활성화된 탭 패널 컨텐츠 렌더러 */}
      <div className="space-y-6">
        {activeTab === 'receipts' && (
          <div className="space-y-4">
            <div className="flex flex-col gap-1.5 no-print">
              <h2 className="text-lg font-bold text-slate-100 flex items-center gap-2">
                <span>📄</span> 국세청 법정 기부금 영수증 발급
              </h2>
              <p className="text-slate-400 text-xs">
                성도의 성명을 검색하면 해당 연도의 헌금 기록이 자동 합산되고, 교회 직인이 오버레이 레이아웃된 영수증이 로드됩니다. [인쇄] 버튼을 누르면 A4 한 장에 완벽히 딱 맞춰 출력됩니다.
              </p>
            </div>
            <DonationReceiptView />
          </div>
        )}

        {activeTab === 'financial-stats' && (
          <div className="space-y-4 no-print">
            <div className="flex flex-col gap-1.5">
              <h2 className="text-lg font-bold text-slate-100 flex items-center gap-2">
                <span>📈</span> 주간 재정 결산 및 예산 집행률 모니터
              </h2>
              <p className="text-slate-400 text-xs">
                매주 수납된 재정 내역을 복사 가능한 주보용 텍스트 양식으로 내보내고, 연간 부서 예산 대비 실제 전표 지출액의 집행 흐름을 실시간으로 추적합니다.
              </p>
            </div>
            <FinancialReports />
          </div>
        )}
      </div>
    </div>
  );
}
