'use client';

import React, { useState, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { getChurchInfo } from '@/features/settings/actions/settings-actions';
import { logout } from '@/app/auth/actions';
import { 
  Building, Users, Coins, BarChart3, Settings, ShieldCheck, 
  ChevronLeft, ChevronRight, Menu, LogOut, User, BookOpen, CreditCard,
  HelpCircle
} from 'lucide-react';

export default function Sidebar() {
  const pathname = usePathname();
  
  if (pathname === '/expenses/mobile') {
    return null;
  }

  const [role, setRole] = useState<string>('super_admin');
  const [mounted, setMounted] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  
  const [dataMode, setDataMode] = useState<string>('demo');
  const [fiscalYear, setFiscalYear] = useState<string>('2026');

  const { data: churchInfo } = useQuery({
    queryKey: ['church-info'],
    queryFn: () => getChurchInfo()
  });

  useEffect(() => {
    if (churchInfo?.church_name) {
      localStorage.setItem('church_name', churchInfo.church_name);
    }
  }, [churchInfo]);

  // 쿠키 파싱/주입 클라이언트 헬퍼
  const setCookie = (name: string, value: string, days = 30) => {
    const d = new Date();
    d.setTime(d.getTime() + (days * 24 * 60 * 60 * 1000));
    let expires = "expires=" + d.toUTCString();
    document.cookie = name + "=" + value + ";" + expires + ";path=/";
  };

  const getCookie = (name: string): string => {
    if (typeof document === 'undefined') return '';
    const nameEQ = name + "=";
    const ca = document.cookie.split(';');
    for (let i = 0; i < ca.length; i++) {
      let c = ca[i];
      while (c.charAt(0) === ' ') c = c.substring(1, c.length);
      if (c.indexOf(nameEQ) === 0) return c.substring(nameEQ.length, c.length);
    }
    return '';
  };

  useEffect(() => {
    setMounted(true);
    const savedRole = localStorage.getItem('simulated_role') || 'super_admin';
    setRole(savedRole);

    const mode = getCookie('active_data_mode') || 'demo';
    setDataMode(mode);

    const year = getCookie('active_fiscal_year') || '2026';
    setFiscalYear(year);
  }, []);

  const handleLogout = async () => {
    if (confirm('로그아웃 하시겠습니까?')) {
      await logout();
    }
  };

  const getRoleLabel = (r: string) => {
    if (r === 'super_admin') return '최고관리자';
    if (r === 'finance_admin') return '재정부장';
    if (r === 'crm_admin') return '교적담당자';
    return '일반사역자';
  };

  const getRoleBadgeColor = (r: string) => {
    if (r === 'super_admin') return 'bg-red-500/10 text-red-400 border-red-500/20';
    if (r === 'finance_admin') return 'bg-amber-500/10 text-amber-400 border-amber-500/20';
    if (r === 'crm_admin') return 'bg-sky-500/10 text-sky-400 border-sky-500/20';
    return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20';
  };

  const menuItems = [
    { name: '대시보드 홈', path: '/', icon: Building },
    { name: '성도 교적 관리', path: '/members', icon: Users },
    { name: '심방 상담 기록', path: '/visitations', icon: BookOpen },
    { name: '헌금 수납 대장', path: '/offerings', icon: Coins },
    { name: '지출 수납 대장', path: '/expenses', icon: CreditCard },
    { name: '재정 분석 보고서', path: '/reports', icon: BarChart3 },
    { name: '시스템 설정', path: '/settings', icon: Settings },
    { name: '사용 설명서', path: '/guide', icon: HelpCircle },
  ];

  return (
    <aside 
      className={`h-screen bg-[#090e1a] border-r border-slate-900/80 hidden md:flex flex-col justify-between transition-all duration-300 z-40 shrink-0 print:hidden ${
        isCollapsed ? 'w-16' : 'w-64'
      }`}
    >
      {/* 상단 교회 로고 & 축소 버튼 */}
      <div>
        <div className="p-4 flex items-center justify-between border-b border-slate-900/60 h-16 shrink-0">
          <div className="flex items-center gap-3 overflow-hidden">
            <span className="h-8 w-8 rounded-lg bg-amber-500/10 text-amber-500 border border-amber-500/20 flex items-center justify-center text-sm shadow-md shrink-0">
              ⛪
            </span>
            {!isCollapsed && (
              <div className="flex flex-col">
                <h2 className="text-xs font-black text-slate-100 tracking-wider truncate w-40">
                  {churchInfo?.church_name || '하늘빛교회'} ERP
                </h2>
                <span className="text-[8px] text-slate-500 font-bold uppercase tracking-widest block">
                  Quick Hub Admin
                </span>
              </div>
            )}
          </div>

          {/* 축소 토글 버튼 (데스크톱 전용) */}
          {!isCollapsed ? (
            <button 
              onClick={() => setIsCollapsed(true)}
              className="hidden md:flex h-6 w-6 rounded-md border border-slate-900 hover:border-slate-800 text-slate-500 hover:text-slate-300 items-center justify-center transition cursor-pointer"
              title="사이드바 접기"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
          ) : (
            <button 
              onClick={() => setIsCollapsed(false)}
              className="hidden md:flex h-6 w-6 rounded-md border border-slate-900 hover:border-slate-800 text-slate-500 hover:text-slate-300 items-center justify-center transition cursor-pointer mx-auto"
              title="사이드바 펴기"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* 행정 환경 및 회기 연계 제어 박스 */}
        {!isCollapsed && mounted && (
          <div className="px-4 py-3 mx-2 mt-2 rounded-2xl bg-slate-950/45 border border-slate-900/60 space-y-3 shrink-0">
            {/* 회기 연도 셀렉터 */}
            <div className="space-y-1">
              <label className="text-[9px] font-bold text-slate-500 uppercase tracking-wider block">
                📅 활성 행정 회기
              </label>
              <select
                value={fiscalYear}
                onChange={(e) => {
                  const val = e.target.value;
                  setCookie('active_fiscal_year', val);
                  setFiscalYear(val);
                  window.location.reload();
                }}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-900 border border-slate-850 text-xs font-black text-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500 cursor-pointer"
              >
                {Array.from({ length: 11 }, (_, i) => 2026 - 5 + i).map((y) => (
                  <option key={y} value={y.toString()}>
                    {y}년도 사역 회기
                  </option>
                ))}
              </select>
            </div>

            {/* 환경 모드 스위처 */}
            <div className="space-y-1">
              <label className="text-[9px] font-bold text-slate-500 uppercase tracking-wider block">
                ⚙️ 전산 데이터 모드
              </label>
              <div className="grid grid-cols-2 bg-slate-900 rounded-lg p-0.5 border border-slate-850 text-[10px] font-bold relative select-none">
                <button
                  onClick={() => {
                    if (dataMode === 'demo') return;
                    setCookie('active_data_mode', 'demo');
                    setDataMode('demo');
                    window.location.reload();
                  }}
                  className={`py-1 rounded text-center cursor-pointer transition ${
                    dataMode === 'demo'
                      ? 'bg-amber-500/10 text-amber-400 border border-amber-500/15 font-black shadow-md'
                      : 'text-slate-500 hover:text-slate-400'
                  }`}
                >
                  시연 데모
                </button>
                <button
                  onClick={() => {
                    if (dataMode === 'real') return;
                    setCookie('active_data_mode', 'real');
                    setDataMode('real');
                    window.location.reload();
                  }}
                  className={`py-1 rounded text-center cursor-pointer transition ${
                    dataMode === 'real'
                      ? 'bg-rose-500/10 text-rose-450 border border-rose-500/15 font-black shadow-md'
                      : 'text-slate-500 hover:text-slate-400'
                  }`}
                >
                  실제 운영
                </button>
              </div>
            </div>
          </div>
        )}

        {isCollapsed && mounted && (
          <div className="flex flex-col items-center gap-2 mt-3 shrink-0">
            <span className="text-[9px] font-black text-amber-500 bg-amber-500/10 h-6 w-6 rounded-full flex items-center justify-center border border-amber-500/20" title={`${fiscalYear}년도 사역 회기`}>
              {fiscalYear.substring(2)}
            </span>
            <span className={`h-2 w-2 rounded-full animate-pulse ${dataMode === 'real' ? 'bg-rose-500 shadow-lg shadow-rose-500/50' : 'bg-amber-500 shadow-lg shadow-amber-500/50'}`} title={dataMode === 'real' ? '실제 운영 데이터 모드' : '시연용 데모 데이터 모드'} />
          </div>
        )}
      </div>

      {/* 중간 핵심 행정 퀵 네비게이션 */}
      <nav className="flex-1 py-4 px-2 space-y-1.5 overflow-y-auto">
        {menuItems.map((item) => {
          const isActive = pathname === item.path;
          const Icon = item.icon;
          return (
            <Link
              key={item.path}
              href={item.path}
              className={`w-full flex items-center gap-3.5 px-3 py-3 rounded-xl text-[13px] md:text-[13.5px] font-extrabold transition duration-200 group relative ${
                isActive 
                  ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20 shadow-lg shadow-amber-500/[0.02]' 
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-950/40 border border-transparent'
              }`}
            >
              <Icon className={`h-[18px] w-[18px] shrink-0 transition-transform group-hover:scale-105 ${
                isActive ? 'text-amber-500' : 'text-slate-500 group-hover:text-slate-350'
              }`} />
              
              {/* 접혀있을 때는 글자를 숨기고 툴팁 스타일로 대응 */}
              <span className={`transition-opacity duration-200 ${
                isCollapsed ? 'hidden' : 'inline md:inline hidden'
              }`}>
                {item.name}
              </span>

              {/* 접혀있을 때 마우스 호버용 툴팁 팝오버 */}
              {isCollapsed && (
                <div className="absolute left-full ml-3 px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-850 text-slate-200 text-[10px] font-bold opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity duration-200 whitespace-nowrap shadow-2xl z-50">
                  {item.name}
                </div>
              )}
            </Link>
          );
        })}
      </nav>

      {/* 하단 사역자 역할 프로필 배지 */}
      <div className="p-3 border-t border-slate-900/60 bg-slate-950/20 shrink-0">
        <div className={`flex ${isCollapsed ? 'flex-col items-center gap-2' : 'items-center justify-between gap-2'} overflow-hidden`}>
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div className="h-8 w-8 rounded-lg bg-slate-900 border border-slate-850 flex items-center justify-center text-slate-400 shrink-0">
              <User className="h-4 w-4" />
            </div>
            
            {!isCollapsed && mounted && (
              <div className="flex flex-col gap-0.5 overflow-hidden">
                <span className="text-[10px] font-black text-slate-200 truncate">
                  {role === 'super_admin' ? '김광윤 목사' : role === 'finance_admin' ? '김회계 집사' : role === 'crm_admin' ? '박사무 권사' : '사역자'}
                </span>
                <span className={`px-1.5 py-0.5 rounded text-[8px] font-black border uppercase tracking-wider w-fit mt-0.5 truncate ${getRoleBadgeColor(role)}`}>
                  {getRoleLabel(role)}
                </span>
              </div>
            )}
          </div>
          
          {mounted && (
            <button
              onClick={handleLogout}
              className="p-1.5 rounded-lg text-slate-500 hover:text-red-400 hover:bg-red-500/10 border border-transparent transition cursor-pointer"
              title="로그아웃"
            >
              <LogOut className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </aside>
  );
}
