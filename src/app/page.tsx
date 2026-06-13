'use client';

import React from 'react';
import Link from 'next/link';

export default function HomePage() {
  return (
    <div className="flex-1 w-full min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-between font-sans">
      {/* 1. 상단 장엄한 히어로 헤더 */}
      <header className="relative overflow-hidden py-16 px-4 border-b border-slate-900 bg-gradient-to-b from-slate-900/60 to-slate-950/20">
        {/* 장식용 글래스 블러 백그라운드 원 */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] rounded-full bg-amber-500/5 blur-[120px] pointer-events-none" />
        
        <div className="max-w-4xl mx-auto text-center space-y-6 relative z-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-xs font-bold text-amber-400 animate-pulse">
            <span>✨</span> 하늘빛교회 통합 관리 플랫폼 v1.2
          </div>
          
          <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight bg-gradient-to-r from-slate-100 via-amber-200 to-slate-200 bg-clip-text text-transparent">
            하늘빛교회 통합 ERP 시스템
          </h1>
          
          <p className="text-slate-400 max-w-2xl mx-auto text-sm md:text-base leading-relaxed">
            성도들의 교적 관리부터 실시간 출석 통계, 수납 대장 기록, 그리고 복식부기 기반의 투명한 재정 회계까지—교회 행정을 하나의 통합된 ERP로 완벽하게 자동화합니다.
          </p>
        </div>
      </header>

      {/* 2. 대시보드 4대 핵심 모듈 메뉴 */}
      <main className="max-w-6xl mx-auto px-4 py-12 flex-1 w-full space-y-12">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          
          {/* 👥 교인 본부 */}
          <Link href="/members" className="group block">
            <div className="h-full p-6 md:p-8 rounded-2xl border border-slate-900 bg-slate-950/40 hover:bg-slate-900/20 hover:border-slate-800/80 backdrop-blur-md transition-all duration-300 hover:shadow-xl hover:shadow-slate-950/50 flex flex-col justify-between space-y-6">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="p-3 rounded-xl bg-slate-900 border border-slate-850 text-2xl group-hover:scale-110 transition-transform duration-200">
                    👥
                  </div>
                  <span className="text-[10px] font-bold text-amber-500 bg-amber-500/5 px-2.5 py-1 rounded border border-amber-500/10 tracking-wider">교적 관리</span>
                </div>
                <h3 className="text-xl font-bold text-slate-100 group-hover:text-amber-400 transition-colors">
                  성도교적본부 (Members)
                </h3>
                <p className="text-slate-400 text-xs md:text-sm leading-relaxed">
                  성도들의 연락처, 생년월일, 직분 및 기부금 발급 고유번호를 체계적으로 기록하고 관리합니다. 신규 성도 등록 및 실시간 정보 수정이 가능합니다.
                </p>
              </div>
              <div className="text-xs font-bold text-slate-500 group-hover:text-slate-300 flex items-center gap-1">
                교인 관리 대장 열기 <span className="transform group-hover:translate-x-1 transition-transform">→</span>
              </div>
            </div>
          </Link>

          {/* 📋 예배 출석 관리 */}
          <Link href="/attendance" className="group block">
            <div className="h-full p-6 md:p-8 rounded-2xl border border-slate-900 bg-slate-950/40 hover:bg-slate-900/20 hover:border-slate-800/80 backdrop-blur-md transition-all duration-300 hover:shadow-xl hover:shadow-slate-950/50 flex flex-col justify-between space-y-6">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="p-3 rounded-xl bg-slate-900 border border-slate-850 text-2xl group-hover:scale-110 transition-transform duration-200">
                    📋
                  </div>
                  <span className="text-[10px] font-bold text-amber-500 bg-amber-500/5 px-2.5 py-1 rounded border border-amber-500/10 tracking-wider">출석 본부</span>
                </div>
                <h3 className="text-xl font-bold text-slate-100 group-hover:text-amber-400 transition-colors">
                  예배 출석부 (Attendance)
                </h3>
                <p className="text-slate-400 text-xs md:text-sm leading-relaxed">
                  매주 주일예배 및 각 부서 예배의 출석 인원을 신속하게 체크하고, 주간/월간 단위의 출석 통계를 실시간으로 집계 및 시각화합니다.
                </p>
              </div>
              <div className="text-xs font-bold text-slate-500 group-hover:text-slate-300 flex items-center gap-1">
                출석부 및 대시보드 열기 <span className="transform group-hover:translate-x-1 transition-transform">→</span>
              </div>
            </div>
          </Link>

          {/* 🪙 헌금 수납 대장 */}
          <Link href="/offerings" className="group block">
            <div className="h-full p-6 md:p-8 rounded-2xl border border-slate-900 bg-slate-950/40 hover:bg-slate-900/20 hover:border-slate-800/80 backdrop-blur-md transition-all duration-300 hover:shadow-xl hover:shadow-slate-950/50 flex flex-col justify-between space-y-6">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="p-3 rounded-xl bg-slate-900 border border-slate-850 text-2xl group-hover:scale-110 transition-transform duration-200">
                    🪙
                  </div>
                  <span className="text-[10px] font-bold text-amber-500 bg-amber-500/5 px-2.5 py-1 rounded border border-amber-500/10 tracking-wider">헌금 원장</span>
                </div>
                <h3 className="text-xl font-bold text-slate-100 group-hover:text-amber-400 transition-colors">
                  헌금 수납 대장 (Offerings)
                </h3>
                <p className="text-slate-400 text-xs md:text-sm leading-relaxed">
                  십일조, 감사헌금, 주일헌금 등 성도별/목적별 헌금 수납 내역을 통합 기입합니다. 기입과 동시에 회계 시스템 전표와 100% 자동 연동됩니다.
                </p>
              </div>
              <div className="text-xs font-bold text-slate-500 group-hover:text-slate-300 flex items-center gap-1">
                헌금 수납 및 전표 대조 열기 <span className="transform group-hover:translate-x-1 transition-transform">→</span>
              </div>
            </div>
          </Link>

          {/* ⚖️ 복식부기 재정 본부 */}
          <Link href="/finance" className="group block">
            <div className="h-full p-6 md:p-8 rounded-2xl border border-slate-900 bg-slate-950/40 hover:bg-slate-900/20 hover:border-slate-800/80 backdrop-blur-md transition-all duration-300 hover:shadow-xl hover:shadow-slate-950/50 flex flex-col justify-between space-y-6">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="p-3 rounded-xl bg-slate-900 border border-slate-850 text-2xl group-hover:scale-110 transition-transform duration-200">
                    ⚖️
                  </div>
                  <span className="text-[10px] font-bold text-amber-500 bg-amber-500/5 px-2.5 py-1 rounded border border-amber-500/10 tracking-wider">재정 회계</span>
                </div>
                <h3 className="text-xl font-bold text-slate-100 group-hover:text-amber-400 transition-colors">
                  복식부기 재정 본부 (Finance)
                </h3>
                <p className="text-slate-400 text-xs md:text-sm leading-relaxed">
                  차대변 균형이 완벽히 검증되는 전표 기입, 계정과목 분류 트리 설계, 실시간 총계정원장 조회 및 합계잔액시산표 자동 생성 기능을 제공합니다.
                </p>
              </div>
              <div className="text-xs font-bold text-slate-500 group-hover:text-slate-300 flex items-center gap-1">
                재정 및 시산표 분석 열기 <span className="transform group-hover:translate-x-1 transition-transform">→</span>
              </div>
            </div>
          </Link>

          {/* 📋 성도 심방 관리 */}
          <Link href="/visitations" className="group block">
            <div className="h-full p-6 md:p-8 rounded-2xl border border-slate-900 bg-slate-950/40 hover:bg-slate-900/20 hover:border-slate-800/80 backdrop-blur-md transition-all duration-300 hover:shadow-xl hover:shadow-slate-950/50 flex flex-col justify-between space-y-6">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="p-3 rounded-xl bg-slate-900 border border-slate-850 text-2xl group-hover:scale-110 transition-transform duration-200">
                    📋
                  </div>
                  <span className="text-[10px] font-bold text-amber-500 bg-amber-500/5 px-2.5 py-1 rounded border border-amber-500/10 tracking-wider">목양 관리</span>
                </div>
                <h3 className="text-xl font-bold text-slate-100 group-hover:text-amber-400 transition-colors">
                  성도 심방 관리 (Visitations)
                </h3>
                <p className="text-slate-400 text-xs md:text-sm leading-relaxed">
                  교역자들이 심방 중 성도들과 나눈 영적 상담 요지, 말씀 성경구절 및 간절한 합심 기도 제목을 체계적으로 영구 기록 보존하고 분류 추적합니다.
                </p>
              </div>
              <div className="text-xs font-bold text-slate-500 group-hover:text-slate-300 flex items-center gap-1">
                심방 관리 기록부 열기 <span className="transform group-hover:translate-x-1 transition-transform">→</span>
              </div>
            </div>
          </Link>

          {/* 📥 대량 데이터 임포터 */}
          <Link href="/imports" className="group block">
            <div className="h-full p-6 md:p-8 rounded-2xl border border-slate-900 bg-slate-950/40 hover:bg-slate-900/20 hover:border-slate-800/80 backdrop-blur-md transition-all duration-300 hover:shadow-xl hover:shadow-slate-950/50 flex flex-col justify-between space-y-6">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="p-3 rounded-xl bg-slate-900 border border-slate-850 text-2xl group-hover:scale-110 transition-transform duration-200">
                    📥
                  </div>
                  <span className="text-[10px] font-bold text-amber-500 bg-amber-500/5 px-2.5 py-1 rounded border border-amber-500/10 tracking-wider">행정 이관</span>
                </div>
                <h3 className="text-xl font-bold text-slate-100 group-hover:text-amber-400 transition-colors">
                  대량 데이터 임포터 (Imports)
                </h3>
                <p className="text-slate-400 text-xs md:text-sm leading-relaxed">
                  기존 수기 작성하던 대형 엑셀 파일들을 SheetJS 파서로 고속 임포트하며, Zod 밸리데이션 및 교인 매칭 오류를 AG Grid로 즉시 편집 수정해 일괄 저장합니다.
                </p>
              </div>
              <div className="text-xs font-bold text-slate-500 group-hover:text-slate-300 flex items-center gap-1">
                데이터 가져오기 마법사 열기 <span className="transform group-hover:translate-x-1 transition-transform">→</span>
              </div>
            </div>
          </Link>

          {/* 📄 기부금 영수증 및 결산 보고서 (와이드형 마스터 카드) */}
          <Link href="/reports" className="group block md:col-span-2">
            <div className="p-6 md:p-8 rounded-2xl border border-slate-900 bg-gradient-to-r from-slate-950 via-slate-950/60 to-amber-500/5 hover:bg-slate-900/20 hover:border-slate-800/80 backdrop-blur-md transition-all duration-300 hover:shadow-xl hover:shadow-slate-950/50 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
              <div className="space-y-3 max-w-2xl">
                <div className="flex items-center gap-3">
                  <div className="p-3 rounded-xl bg-slate-900 border border-slate-850 text-2xl group-hover:scale-110 transition-transform duration-200">
                    📄
                  </div>
                  <span className="text-[10px] font-bold text-amber-500 bg-amber-500/5 px-2.5 py-1 rounded border border-amber-500/10 tracking-wider">결산 및 세무</span>
                </div>
                <h3 className="text-xl font-bold text-slate-100 group-hover:text-amber-400 transition-colors">
                  연말정산 기부금 영수증 발급 및 종합 보고서 (Reports)
                </h3>
                <p className="text-slate-400 text-xs md:text-sm leading-relaxed">
                  국세청 지정 기부금 영수증(별지 제63호의3 서식)에 성도별 연간 헌금 총합과 인적사항을 실시간 매핑하고 투명 배경 교회 직인을 자동 날인하여 A4 정밀 규격 PDF/인쇄물로 출력합니다. 주보용 재정 집계 복사 및 지출 예산 대비 집행률 보고서도 포함되어 있습니다.
                </p>
              </div>
              <div className="text-xs font-bold text-slate-500 group-hover:text-slate-300 flex items-center gap-1 shrink-0">
                기부금 영수증 및 결산 본부 열기 <span className="transform group-hover:translate-x-1 transition-transform">→</span>
              </div>
            </div>
          </Link>

        </div>

        {/* 3. 시스템 연동 흐름 맵 */}
        <div className="p-6 md:p-8 rounded-2xl border border-slate-900 bg-slate-900/10 backdrop-blur-md space-y-6">
          <h4 className="text-sm font-bold text-slate-300 flex items-center gap-2">
            <span>🔄</span> 실시간 ERP 유기적 데이터 파이프라인 흐름
          </h4>
          
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 text-xs text-slate-400 leading-relaxed font-medium">
            <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-900 space-y-2">
              <div className="font-bold text-slate-200 flex items-center gap-1.5">
                <span className="text-amber-500">1.</span> 교적 등록 및 연동
              </div>
              <p>성도가 교적에 등록되면 고유 기부금 번호가 자동 할당되며, 헌금 및 출석부 체크 시 자동완성 및 조회 대상이 됩니다.</p>
            </div>
            <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-900 space-y-2">
              <div className="font-bold text-slate-200 flex items-center gap-1.5">
                <span className="text-amber-500">2.</span> 헌금 수납 자동 분개
              </div>
              <p>헌금 대장에 성도의 수납 내역을 기입하면, 백엔드 트리거가 [현금(차변) / 헌금수입(대변)] 복식 전표를 실시간 자동 생성하여 원장에 기록합니다.</p>
            </div>
            <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-900 space-y-2">
              <div className="font-bold text-slate-200 flex items-center gap-1.5">
                <span className="text-amber-500">3.</span> 시산표 & 예산 대조
              </div>
              <p>기입된 모든 전표는 합계잔액시산표에 즉시 반영되며, 부서별 지출 전표 기입 시 예산 대비 실제 집행률이 수학적으로 자동 대조 검산됩니다.</p>
            </div>
          </div>
        </div>
      </main>

      {/* 4. 장엄한 풋터 */}
      <footer className="py-8 px-4 border-t border-slate-900 bg-slate-950 text-center text-xs text-slate-600">
        <p>© 2026 하늘빛교회 행정정보원 & 통합 ERP 본부. All rights reserved.</p>
        <p className="mt-1 text-[10px] text-slate-700">Powered by Next.js 16 App Router & Supabase Postgres Engine</p>
      </footer>
    </div>
  );
}
