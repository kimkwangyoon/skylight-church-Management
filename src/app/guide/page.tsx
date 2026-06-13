'use client';

import React, { useState } from 'react';
import { 
  BookOpen, Download, Settings, Users, Coins, CreditCard, 
  BarChart3, Database, ShieldAlert, AlertTriangle, Info,
  Printer, Apple, Monitor, Keyboard, Cpu, ChevronRight, HelpCircle
} from 'lucide-react';

export default function GuidePage() {
  const [activeSection, setActiveSection] = useState<string>('installation');

  const scrollToSection = (id: string) => {
    setActiveSection(id);
    const element = document.getElementById(id);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const printManual = () => {
    if (typeof window !== 'undefined') {
      window.print();
    }
  };

  return (
    <div className="min-h-screen bg-[#07090e] text-slate-100 flex flex-col justify-between font-sans selection:bg-amber-500/30 selection:text-amber-200">
      
      {/* 상단 네비게이션 */}
      <header className="border-b border-slate-900/60 bg-[#07090e]/80 backdrop-blur-md sticky top-0 z-50 px-6 py-3 flex items-center justify-between print:hidden">
        <div className="flex items-center gap-3">
          <span className="h-9 w-9 rounded-xl bg-amber-500/10 text-amber-500 border border-amber-500/20 flex items-center justify-center text-lg shadow-lg">
            📘
          </span>
          <div>
            <h1 className="text-xs md:text-sm font-black text-slate-100 tracking-wider">
              하늘빛 ERP 사용설명서 & 설치 가이드
            </h1>
            <span className="text-[9px] text-slate-500 block tracking-wider uppercase font-semibold">
              Built-in System Documentation
            </span>
          </div>
        </div>
        
        <div>
          <button
            onClick={printManual}
            className="px-3 py-1.5 text-[10.5px] rounded-lg border border-slate-850 hover:border-slate-700 text-amber-500 hover:text-amber-400 hover:bg-slate-900/60 transition font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5" />
            A4 용지 인쇄하기
          </button>
        </div>
      </header>

      {/* 메인 콘텐츠 영역 */}
      <div className="flex-1 max-w-7xl w-full mx-auto p-6 md:p-8 grid grid-cols-1 lg:grid-cols-4 gap-8">
        
        {/* 왼쪽 목차 사이드바 (데스크톱 전용) */}
        <aside className="lg:col-span-1 space-y-4 print:hidden sticky top-20 h-fit">
          <div className="p-4 rounded-2xl border border-slate-900 bg-slate-950/20 backdrop-blur-md">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block mb-4">
              문서 목차
            </span>
            <nav className="flex flex-col gap-1">
              {[
                { id: 'installation', name: '1. 운영체제별 설치', icon: Download },
                { id: 'init-config', name: '2. 최초 환경 설정', icon: Settings },
                { id: 'core-features', name: '3. 핵심 기능 설명', icon: BookOpen },
                { id: 'backup-restore', name: '4. 백업 및 복구', icon: Database },
              ].map((item) => {
                const Icon = item.icon;
                const isActive = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => scrollToSection(item.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-bold transition duration-200 text-left cursor-pointer ${
                      isActive 
                        ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20 shadow-md' 
                        : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/30 border border-transparent'
                    }`}
                  >
                    <Icon className={`h-4 w-4 ${isActive ? 'text-amber-500' : 'text-slate-500'}`} />
                    {item.name}
                  </button>
                );
              })}
            </nav>
          </div>
          
          <div className="p-4 rounded-2xl border border-slate-900 bg-slate-950/10 text-[10px] text-slate-500 leading-relaxed">
            📢 <strong>도움말 안내</strong><br />
            이 설명서는 프로그램 내부에 내장되어 오프라인 상태에서도 언제든지 확인할 수 있습니다. 인쇄 시 종이 양식에 맞게 화면 구성이 자동 최적화됩니다.
          </div>
        </aside>

        {/* 오른쪽 본문 설명서 본체 */}
        <main className="lg:col-span-3 space-y-12 bg-slate-950/15 border border-slate-900/80 rounded-3xl p-6 md:p-8 backdrop-blur-md print:border-none print:bg-white print:text-black print:p-0 print:shadow-none">
          
          {/* 타이틀 헤더 */}
          <div className="space-y-2 pb-6 border-b border-slate-900/60 print:pb-2 print:border-black">
            <h2 className="text-xl md:text-2xl font-black text-slate-100 flex items-center gap-2 print:text-black">
              ⛪ 하늘빛 재정/사역 ERP 데스크톱 사용설명서
            </h2>
            <p className="text-xs text-slate-400 print:text-slate-600">
              중소규모 교회가 100% 로컬 오프라인 환경에서도 안전하고 편리하게 사역을 관리하도록 제작된 단독 실행형 시스템입니다.
            </p>
          </div>

          {/* 1. 설치 및 최초 실행 */}
          <section id="installation" className="scroll-margin-top space-y-6 scroll-mt-24">
            <h3 className="text-sm md:text-base font-black text-slate-100 flex items-center gap-2 pb-2 border-b border-slate-900/40 print:text-black print:border-black">
              <Download className="h-4 w-4 text-amber-500" />
              1. 운영체제별 설치 및 최초 실행
            </h3>
            <p className="text-xs text-slate-400 leading-relaxed print:text-slate-700">
              본 프로그램은 개발자 공식 디지털 서명이 등록되지 않은 독립 실행형 소프트웨어이므로, 최초 실행 시 각 운영체제의 보안 필터가 실행을 차단할 수 있습니다. 아래의 안전한 우회 방법을 따라 <strong>최초 1회만 승인</strong>해 주시면 다음부터는 일반 프로그램처럼 더블 클릭만으로 바로 열립니다.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* macOS */}
              <div className="p-4 rounded-xl border border-slate-900 bg-slate-950/45 space-y-3 flex flex-col justify-between print:border-slate-300 print:bg-white">
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-200 print:text-black">
                    <Apple className="h-4 w-4 text-slate-400" />
                    macOS (맥북 / 아이맥)
                  </div>
                  <ol className="list-decimal pl-4 text-[11px] text-slate-400 space-y-1.5 print:text-slate-700">
                    <li>다운로드받은 <code>SkylightERP-0.1.0-arm64.dmg</code> 파일을 실행합니다.</li>
                    <li>설치 창이 나타나면 앱 아이콘을 우측의 <strong>Applications(응용 프로그램)</strong> 폴더로 드래그합니다.</li>
                    <li><strong>보안 경고 우회 (1회 필수)</strong>:
                      <ul className="list-disc pl-4 mt-1 text-[10px] text-slate-500 print:text-slate-600">
                        <li>앱을 그냥 더블 클릭하면 <i>"확인되지 않은 개발자..."</i> 메시지와 함께 차단됩니다.</li>
                        <li><strong>해결</strong>: 아이콘을 마우스 <strong>우클릭(혹은 트랙패드 두 손가락 클릭)</strong>하여 나타나는 메뉴에서 <strong>[열기]</strong>를 클릭합니다. 경고창에서 한번 더 <strong>[열기]</strong>를 누릅니다.</li>
                      </ul>
                    </li>
                  </ol>
                </div>
                <div className="p-2.5 rounded bg-amber-500/5 border border-amber-500/10 text-[9.5px] text-amber-400/90 flex gap-1.5 items-start print:border-slate-350">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  <span>최초 1회 승인 후에는 일반 앱처럼 더블 클릭으로 실행됩니다.</span>
                </div>
              </div>

              {/* Windows */}
              <div className="p-4 rounded-xl border border-slate-900 bg-slate-950/45 space-y-3 flex flex-col justify-between print:border-slate-300 print:bg-white">
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-200 print:text-black">
                    <Monitor className="h-4 w-4 text-sky-400" />
                    Windows (윈도우 PC)
                  </div>
                  <ol className="list-decimal pl-4 text-[11px] text-slate-400 space-y-1.5 print:text-slate-700">
                    <li>전달받은 <code>SkylightERP-0.1.0-win.zip</code> 압축 파일을 원하는 경로에 해제합니다.</li>
                    <li>해제된 폴더 내의 <code>SkylightERP.exe</code> 실행 파일을 찾아서 실행합니다.</li>
                    <li><strong>보안 경고 우회 (1회 필수)</strong>:
                      <ul className="list-disc pl-4 mt-1 text-[10px] text-slate-500 print:text-slate-600">
                        <li>실행 시 파란색 경고 창으로 <i>"Windows의 PC 보호"</i> 스마트스크린이 뜹니다.</li>
                        <li><strong>해결</strong>: 파란 경고창 본문 내의 <strong>[추가 정보]</strong> 링크를 클릭한 후, 하단에 새롭게 생성된 <strong>[실행]</strong> 버튼을 누르면 가동됩니다.</li>
                      </ul>
                    </li>
                  </ol>
                </div>
                <div className="p-2.5 rounded bg-amber-500/5 border border-amber-500/10 text-[9.5px] text-amber-400/90 flex gap-1.5 items-start print:border-slate-350">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  <span>독립 실행형 프로그램을 윈도우가 미인증 앱으로 자동 감지하여 발생한 것이며 안심하셔도 됩니다.</span>
                </div>
              </div>
            </div>
          </section>

          {/* 2. 환경 설정 */}
          <section id="init-config" className="scroll-margin-top space-y-4 scroll-mt-24">
            <h3 className="text-sm md:text-base font-black text-slate-100 flex items-center gap-2 pb-2 border-b border-slate-900/40 print:text-black print:border-black">
              <Settings className="h-4 w-4 text-amber-500" />
              2. 최초 실행 시 교회 전용 초기 설정
            </h3>
            
            <div className="space-y-4">
              <div className="p-4 rounded-xl border border-slate-900 bg-slate-950/20 space-y-2 print:border-slate-300">
                <h4 className="text-xs font-bold text-slate-200 flex items-center gap-1.5 print:text-black">
                  <span className="h-4 w-4 rounded-full bg-amber-500/10 text-amber-500 flex items-center justify-center text-[10px]">1</span>
                  데모 데이터 청소 (전산 초기화)
                </h4>
                <p className="text-[11px] text-slate-400 leading-relaxed print:text-slate-700">
                  처음 실행하면 프로그램 기능 체험을 돕기 위해 임시 정보가 탑재되어 있습니다. 우리 교회의 실제 데이터를 기입하기 전에 이를 깔끔하게 밀어야 합니다.<br />
                  <strong>[시스템 설정] 메뉴 ➡️ [데이터 및 전산 초기화] 탭 ➡️ 입력창에 &ldquo;전산 초기화 승인&rdquo; 입력 ➡️ [모든 데이터 초기화 실행] 클릭</strong>을 차례로 수행합니다.
                </p>
              </div>

              <div className="p-4 rounded-xl border border-slate-900 bg-slate-950/20 space-y-2 print:border-slate-300">
                <h4 className="text-xs font-bold text-slate-200 flex items-center gap-1.5 print:text-black">
                  <span className="h-4 w-4 rounded-full bg-amber-500/10 text-amber-500 flex items-center justify-center text-[10px]">2</span>
                  우리 교회 정보 및 공식 직인(도장) 등록
                </h4>
                <p className="text-[11px] text-slate-400 leading-relaxed print:text-slate-700">
                  기부금 영수증 출력에 인쇄될 교회 정보를 지정해야 합니다.<br />
                  <strong>[시스템 설정] ➡️ [교회 기본 정보] 탭</strong>에서 교회명, 사업자 번호, 담임목사명, 교회 주소, 대표 연락처를 기입한 후 저장하고, 기부금 발급란에 날인될 <strong>배경이 투명한 붉은색 직인 이미지 파일(PNG)</strong>을 [직인 등록]을 눌러 업로드합니다.
                </p>
              </div>
            </div>
          </section>

          {/* 3. 핵심 기능 설명 */}
          <section id="core-features" className="scroll-margin-top space-y-6 scroll-mt-24">
            <h3 className="text-sm md:text-base font-black text-slate-100 flex items-center gap-2 pb-2 border-b border-slate-900/40 print:text-black print:border-black">
              <BookOpen className="h-4 w-4 text-amber-500" />
              3. 업무 영역별 핵심 기능 설명
            </h3>

            <div className="space-y-4">
              {/* 교인 */}
              <div className="flex gap-4 items-start">
                <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 print:border-slate-350">
                  <Users className="h-4 w-4" />
                </div>
                <div className="space-y-1">
                  <h4 className="text-xs font-bold text-slate-200 print:text-black">교인 카드 교적 관리 및 사용자 정의 분류</h4>
                  <p className="text-[11px] text-slate-400 leading-relaxed print:text-slate-700">
                    성도 목록에서 성함, 생년월일, 직분 등을 등록 관리합니다. 구역이나 인도자, 세례 일자 등 개별 교회의 특별한 관리 기준이 필요하다면, <strong>[설정] ➡️ [메타데이터 설정]</strong>에서 나만의 커스텀 컬럼을 만들어 추가 연동할 수 있습니다.
                  </p>
                </div>
              </div>

              {/* 헌금 */}
              <div className="flex gap-4 items-start">
                <div className="p-2 rounded-lg bg-amber-500/10 text-amber-500 border border-amber-500/20 print:border-slate-350">
                  <Keyboard className="h-4 w-4" />
                </div>
                <div className="space-y-1">
                  <h4 className="text-xs font-bold text-slate-200 print:text-black">키보드 위주의 초고속 헌금 연속 기입 (단축 동선)</h4>
                  <p className="text-[11px] text-slate-400 leading-relaxed print:text-slate-700">
                    마우스 없이 오직 키보드 조작만으로 수백 건의 주일 헌금을 초고속 연속 기입할 수 있습니다.<br />
                    이름 칸에서 자동 완성 제공 ➡️ <span className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-[10px] font-semibold font-mono print:border-slate-300">Tab</span> 키로 금액 이동 및 덮어쓰기 ➡️ 금액 타이핑 후 <span className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-[10px] font-semibold font-mono print:border-slate-300">Enter</span>를 누르면 날짜 고정 상태로 커서가 이름 칸으로 즉각 리턴됩니다.
                  </p>
                </div>
              </div>

              {/* 지출 OCR */}
              <div className="flex gap-4 items-start">
                <div className="p-2 rounded-lg bg-sky-500/10 text-sky-500 border border-sky-500/20 print:border-slate-350">
                  <Cpu className="h-4 w-4" />
                </div>
                <div className="space-y-1">
                  <h4 className="text-xs font-bold text-slate-200 print:text-black">영수증 AI 자동 인식 (OCR) 및 자동 분개</h4>
                  <p className="text-[11px] text-slate-400 leading-relaxed print:text-slate-700">
                    지출 내역 기입 시 스마트폰으로 촬영한 영수증 이미지를 서식 위로 드래그하면, AI가 날짜, 금액, 사용 적요를 1초 내에 스캔하여 작성 폼에 채워줍니다. 형태소를 분석해 예배선교비, 교육비 등 알맞은 지출 계정과목을 자동 매칭해 복식 전표를 구성합니다.
                  </p>
                </div>
              </div>

              {/* 인쇄 */}
              <div className="flex gap-4 items-start">
                <div className="p-2 rounded-lg bg-rose-500/10 text-rose-500 border border-rose-500/20 print:border-slate-350">
                  <Printer className="h-4 w-4" />
                </div>
                <div className="space-y-1">
                  <h4 className="text-xs font-bold text-slate-200 print:text-black">A4 세로 모드 최적화 인쇄 (Page-Break 방지)</h4>
                  <p className="text-[11px] text-slate-400 leading-relaxed print:text-slate-700">
                    기부금 영수증 및 재정 리포트를 출력할 때 웹 서식이 필터링되어 A4 종이 규격에 여백 없이 피팅됩니다. 또한 인쇄 도중 종이 경계선 부근에서 텍스트 줄이 반으로 쪼개져 깨져 인쇄되는 오류를 원천 차단했습니다.
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* 4. 데이터 안전 백업 */}
          <section id="backup-restore" className="scroll-margin-top space-y-6 scroll-mt-24">
            <h3 className="text-sm md:text-base font-black text-slate-100 flex items-center gap-2 pb-2 border-b border-slate-900/40 print:text-black print:border-black">
              <Database className="h-4 w-4 text-amber-500" />
              4. 데이터 백업 및 복구 (안전 가이드)
            </h3>
            
            <div className="p-3.5 rounded-xl bg-red-500/5 border border-red-500/10 text-[10.5px] text-red-400 flex gap-2 items-start print:border-slate-350 print:bg-white print:text-black">
              <ShieldAlert className="h-4 w-4 shrink-0 text-red-500" />
              <div>
                <strong>필독 알림:</strong> 본 ERP는 데이터 유출 방지를 위해 전적으로 개인용 PC 하드디스크 로컬에만 장부를 보관합니다. 따라서 컴퓨터 고장이나 분실에 대비하여, 사용자가 직접 백업용 USB 메모리에 정기 복사하셔야 데이터가 보호됩니다.
              </div>
            </div>

            <div className="space-y-4">
              <div className="space-y-2">
                <h4 className="text-xs font-bold text-slate-200 print:text-black">📁 데이터 저장 비밀 경로 찾기</h4>
                <p className="text-[11px] text-slate-400 leading-relaxed print:text-slate-700">
                  컴퓨터 바탕화면이 아닌 숨겨진 시스템 홈 폴더 내에 데이터베이스가 구축되어 있습니다. 아래 경로를 찾아 진입하세요.
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                  <div className="p-3 bg-slate-900 rounded-lg space-y-1 border border-slate-850 print:border-slate-300 print:bg-white">
                    <span className="text-[10px] font-bold text-slate-300 block print:text-black">macOS (맥 전용 경로)</span>
                    <code className="text-[10px] block text-rose-400 py-1 font-mono">~/.skylight-erp/</code>
                    <span className="text-[8.5px] text-slate-500 block">※ Finder에서 [이동] ➡️ [폴더로 이동] 메뉴에 주소를 입력하고 엔터</span>
                  </div>
                  <div className="p-3 bg-slate-900 rounded-lg space-y-1 border border-slate-850 print:border-slate-300 print:bg-white">
                    <span className="text-[10px] font-bold text-slate-300 block print:text-black">Windows (윈도우 전용 경로)</span>
                    <code className="text-[10px] block text-rose-400 py-1 font-mono">%USERPROFILE%\.skylight-erp\</code>
                    <span className="text-[8.5px] text-slate-500 block">※ 파일 탐색기 상단 주소창에 주소를 붙여넣고 엔터</span>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <h4 className="text-xs font-bold text-slate-200 print:text-black">💾 백업 및 복구 실제 동작 절차</h4>
                <ul className="list-disc pl-5 text-[11px] text-slate-400 space-y-2 print:text-slate-700">
                  <li><strong>USB로 이중 백업</strong>: 위의 해당 경로로 진입하여 안에 위치한 <strong><code>.skylight-erp</code> 폴더 전체를 통째로 복사</strong>해 백업용 USB 드라이브 또는 인터넷 개인 보관 드라이브에 안전하게 복사해 보관합니다.</li>
                  <li><strong>컴퓨터 교체 및 포맷 시 복구</strong>: 새 PC에 본 프로그램을 최초 설치 및 1회 가동 후 종료합니다. (동일 구조 폴더가 생성됩니다.) 그 후, 새 PC의 동일 데이터 비밀 경로 위치에 백업해 둔 <strong><code>.skylight-erp</code> 폴더를 복사하여 덮어쓰기(Overwrite)</strong> 합니다. 프로그램을 켜면 이전 모든 교적 정보와 회계 장부가 완벽 연동됩니다.</li>
                </ul>
              </div>
            </div>
          </section>

        </main>
      </div>

      <footer className="border-t border-slate-900/60 bg-slate-950 py-4 text-center text-[9px] text-slate-500 tracking-widest font-semibold flex flex-col md:flex-row items-center justify-between px-6 gap-2 print:hidden mt-12">
        <span>하늘빛 재정/사역 ERP 독립실행 가이드 &bull; ALL RIGHTS RESERVED.</span>
      </footer>

    </div>
  );
}
