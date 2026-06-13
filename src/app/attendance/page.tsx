import React from 'react';
import AttendanceSheet from '@/features/attendance/components/attendance-sheet';

export const metadata = {
  title: '출석 관리 본부 - 하늘빛교회 ERP',
  description: '예배 및 각 전공/교육 부서별 실시간 교인 출결 원클릭 기입 및 통계 조회',
};

export default function AttendancePage() {
  return (
    <div className="flex-1 w-full max-w-7xl mx-auto p-4 md:p-8 space-y-8">
      {/* 1. 네비게이션 헤더 */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-900 pb-6">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-500 uppercase tracking-wider mb-2">
            <span>🏛️</span> 하늘빛교회 ERP <span>&gt;</span> 출석본부
          </div>
          <h1 className="text-3xl font-extrabold text-slate-100 tracking-tight flex items-center gap-2">
            주일 및 부서별 출석 기입 장부
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            부서나 예배 구분을 지정하고 성도들의 출석, 지각, 결석 여부를 간편하게 일괄 기입하며 통계를 집계합니다.
          </p>
        </div>
      </div>

      {/* 2. 대량 출석부 시트 컴포넌트 */}
      <AttendanceSheet />
    </div>
  );
}
