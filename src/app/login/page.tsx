'use client';

import React, { useState } from 'react';
import { login } from '@/app/auth/actions';
import { Church, Lock, Mail, Eye, EyeOff, Loader2 } from 'lucide-react';

export default function LoginPage() {
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    const formData = new FormData(e.currentTarget);
    try {
      await login(formData);
    } catch (err: any) {
      setError(err.message || '로그인에 실패했습니다.');
      setIsLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen flex items-center justify-center bg-[#0a0f1d] overflow-hidden font-sans">
      {/* 배경 장식용 그라데이션 원 */}
      <div className="absolute top-[-20%] left-[-10%] w-[50%] h-[60%] rounded-full bg-blue-600/10 blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-20%] right-[-10%] w-[50%] h-[60%] rounded-full bg-violet-600/10 blur-[120px] pointer-events-none" />

      {/* 로그인 카드 컨테이너 */}
      <div className="relative w-full max-w-md px-6 py-10 mx-4 bg-[#121829]/60 backdrop-blur-xl border border-white/5 rounded-2xl shadow-2xl transition-all duration-300 hover:border-white/10">
        
        {/* 로고 및 제목 */}
        <div className="flex flex-col items-center mb-8 text-center">
          <div className="flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white shadow-lg shadow-blue-500/20 mb-4">
            <Church className="w-7 h-7" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white mb-2">하늘빛교회 목회지원시스템</h1>
          <p className="text-sm text-slate-400">교회 ERP 및 행정 원장 시스템 로그인</p>
        </div>

        {/* 에러 메시지 출력 영역 */}
        {error && (
          <div className="mb-6 p-4 rounded-xl bg-red-950/40 border border-red-500/30 text-red-200 text-xs leading-relaxed animate-shake">
            <span className="font-semibold text-red-400 block mb-1">로그인 오류</span>
            {error}
          </div>
        )}

        {/* 로그인 폼 */}
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* 이메일 입력 */}
          <div className="space-y-2">
            <label className="text-xs font-semibold tracking-wider uppercase text-slate-400 block" htmlFor="email">
              이메일 주소
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-500 pointer-events-none">
                <Mail className="w-4 h-4" />
              </span>
              <input
                id="email"
                name="email"
                type="email"
                required
                className="w-full pl-10 pr-4 py-3 bg-[#0d1222]/80 border border-slate-800 text-slate-100 placeholder-slate-500 text-sm rounded-xl focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all duration-200"
                placeholder="admin@church.kr"
              />
            </div>
          </div>

          {/* 비밀번호 입력 */}
          <div className="space-y-2">
            <label className="text-xs font-semibold tracking-wider uppercase text-slate-400 block" htmlFor="password">
              비밀번호
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-500 pointer-events-none">
                <Lock className="w-4 h-4" />
              </span>
              <input
                id="password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                required
                className="w-full pl-10 pr-10 py-3 bg-[#0d1222]/80 border border-slate-800 text-slate-100 placeholder-slate-500 text-sm rounded-xl focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all duration-200"
                placeholder="••••••••"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-500 hover:text-slate-300 transition-colors"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* 로그인 버튼 */}
          <button
            type="submit"
            disabled={isLoading}
            className="w-full flex items-center justify-center py-3 px-4 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-medium text-sm shadow-lg shadow-blue-600/20 hover:shadow-blue-600/30 active:scale-[0.98] transition-all duration-200 disabled:opacity-50 disabled:pointer-events-none"
          >
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                로그인 중...
              </>
            ) : (
              '시스템 로그인'
            )}
          </button>
        </form>

        {/* 오프라인 알림 상자 */}
        <div className="mt-8 p-4 rounded-xl bg-blue-950/20 border border-blue-900/30 text-slate-400 text-xs">
          <p className="font-semibold text-blue-400 mb-1">📢 오프라인 테스트 안내</p>
          Supabase 연결 설정(`.env.local`)이 비어 있거나 localhost인 경우 오프라인 테스트 모드로 진입합니다.
          <div className="mt-2 bg-[#0a0f1d]/60 p-2 rounded-lg font-mono text-[11px] text-blue-300">
            ID: admin@church.kr<br />
            PW: admin123
          </div>
        </div>
      </div>
    </div>
  );
}
