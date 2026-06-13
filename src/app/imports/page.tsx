'use client';

import React from 'react';
import ImportWizard from '@/features/imports/components/import-wizard';

export default function ImportsPage() {
  return (
    <div className="flex-1 w-full max-w-7xl mx-auto p-4 md:p-8 space-y-8">
      {/* 1. 네비게이션 헤더 */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-900 pb-6">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-500 uppercase tracking-wider mb-2">
            <span>🏛️</span> 하늘빛교회 ERP <span>&gt;</span> 행정본부 <span>&gt;</span> 데이터 가져오기
          </div>
          <h1 className="text-3xl font-extrabold text-slate-100 tracking-tight flex items-center gap-2">
            대량 엑셀/CSV 가져오기 마법사
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            기존에 사용하시던 엑셀 파일(.xlsx, .csv)의 성도 명부나 헌금 대장을 파싱하여, 오류를 인라인으로 조정한 뒤 교회 ERP 데이터베이스에 일괄 저장합니다.
          </p>
        </div>
      </div>

      {/* 2. 대량 데이터 가져오기 마법사 위젯 */}
      <ImportWizard />
    </div>
  );
}
