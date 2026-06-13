'use client';

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getMembers, deleteMember } from '../actions/member-actions';
import { Member } from '../types';

interface MemberTableProps {
  onEdit: (member: Member) => void;
  onAddNew: () => void;
}

export default function MemberTable({ onEdit, onAddNew }: MemberTableProps) {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [position, setPosition] = useState('ALL');
  const [status, setStatus] = useState('ALL');
  const [page, setPage] = useState(1);
  const limit = 10;

  // 1. TanStack Query를 활용한 선언적 서버 상태 동기화 및 캐싱
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['members', { search, position, status, page }],
    queryFn: () => getMembers({ search, position, status, page, limit }),
  });

  // 2. 가상 삭제 Mutation
  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteMember(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['members'] });
      alert('교적이 성공적으로 삭제(비활성화)되었습니다.');
    },
    onError: (err: any) => {
      alert('삭제 중 오류가 발생했습니다: ' + err.message);
    },
  });

  const handleDelete = (id: string, name: string) => {
    if (confirm(`정말로 ${name} 성도님의 교적을 삭제하시겠습니까?`)) {
      deleteMutation.mutate(id);
    }
  };

  // 직분별 컬러 배지 매핑 매트릭스
  const getPositionBadgeClass = (pos: string) => {
    switch (pos) {
      case '담임목사':
      case '목사':
        return 'bg-red-500/10 text-red-400 border-red-500/20';
      case '강도사':
      case '전도사':
        return 'bg-orange-500/10 text-orange-400 border-orange-500/20';
      case '장로':
        return 'bg-purple-500/10 text-purple-400 border-purple-500/20';
      case '권사':
        return 'bg-pink-500/10 text-pink-400 border-pink-500/20';
      case '안수집사':
      case '집사':
        return 'bg-blue-500/10 text-blue-400 border-blue-500/20';
      case '서리집사':
        return 'bg-teal-500/10 text-teal-400 border-teal-500/20';
      default:
        return 'bg-slate-500/10 text-slate-400 border-slate-500/20';
    }
  };

  // 권한별 컬러 배지 매핑 매트릭스
  const getRoleBadgeClass = (role: string) => {
    switch (role) {
      case '최고관리자':
        return 'bg-amber-500 text-slate-950 font-bold';
      case '재정부':
        return 'bg-blue-600 text-white font-medium';
      case '교역자':
        return 'bg-emerald-600 text-white font-medium';
      case '부서리더':
        return 'bg-purple-600 text-white font-medium';
      default:
        return 'bg-slate-800 text-slate-300';
    }
  };

  return (
    <div className="space-y-6">
      {/* 검색 및 필터 패널 */}
      <div className="p-5 rounded-2xl bg-slate-900/50 border border-slate-800/80 backdrop-blur-md flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto">
          {/* 교적 검색 */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 w-full sm:w-auto">
            <label className="text-xs font-bold text-slate-350 min-w-[100px] shrink-0">
              교적 검색
            </label>
            <div className="relative flex-1 min-w-[180px]">
              <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
                🔍
              </span>
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="성도 이름 검색..."
                className="w-full pl-9 pr-4 py-2 rounded-lg bg-slate-950 border border-slate-800 text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-amber-500 transition-all duration-200 text-sm h-[38px]"
              />
            </div>
          </div>

          {/* 직분 필터 */}
          <select
            value={position}
            onChange={(e) => {
              setPosition(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-slate-300 focus:outline-none focus:ring-2 focus:ring-amber-500 text-sm h-[38px]"
          >
            <option value="ALL">전체 직분</option>
            <option value="담임목사">담임목사</option>
            <option value="목사">목사</option>
            <option value="전도사">전도사</option>
            <option value="장로">장로</option>
            <option value="권사">권사</option>
            <option value="안수집사">안수집사</option>
            <option value="서리집사">서리집사</option>
            <option value="성도">성도</option>
          </select>

          {/* 상태 필터 */}
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-slate-300 focus:outline-none focus:ring-2 focus:ring-amber-500 text-sm h-[38px]"
          >
            <option value="ALL">전체 상태</option>
            <option value="활동">활동 교인</option>
            <option value="휴면">휴면 교인</option>
            <option value="이명">이명 교인</option>
          </select>
        </div>

        {/* 컨트롤 버튼 그룹 */}
        <div className="flex items-center gap-3 w-full sm:w-auto">
          <a
            href="/imports"
            className="w-full sm:w-auto px-4 py-2.5 rounded-lg border border-slate-800 hover:border-slate-700 bg-slate-900/40 text-slate-300 hover:text-slate-100 font-bold focus:outline-none transition-all duration-200 text-sm flex items-center justify-center gap-1.5 h-[38px]"
          >
            <span>📥</span> 엑셀 대량 가져오기
          </a>
          <button
            onClick={onAddNew}
            className="w-full sm:w-auto px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold focus:outline-none focus:ring-2 focus:ring-amber-500 transition-all duration-200 text-sm flex items-center justify-center gap-2 shadow-lg shadow-amber-500/10 h-[38px]"
          >
            <span>👤</span> 새 신자 교적 등록
          </button>
        </div>
      </div>

      {/* 테이블 그리드 패널 */}
      <div className="rounded-2xl border border-slate-800/80 bg-slate-900/20 backdrop-blur-md overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-900/40 text-slate-400 font-semibold text-xs tracking-wider uppercase">
                <th className="py-3.5 px-5">성명</th>
                <th className="py-3.5 px-5">직분</th>
                <th className="py-3.5 px-5">시스템 권한</th>
                <th className="py-3.5 px-5">연락처</th>
                <th className="py-3.5 px-5">주민번호 / 기부고유번호</th>
                <th className="py-3.5 px-5">등록일자</th>
                <th className="py-3.5 px-5">교적상태</th>
                <th className="py-3.5 px-5 text-center">동작</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-900 text-slate-200">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="py-20 text-center text-slate-500">
                    <div className="flex flex-col items-center gap-3">
                      <svg className="animate-spin h-8 w-8 text-amber-500" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                      </svg>
                      <span>실시간 교적 데이터를 로딩하는 중입니다...</span>
                    </div>
                  </td>
                </tr>
              ) : isError ? (
                <tr>
                  <td colSpan={8} className="py-20 text-center text-red-400">
                    데이터 조회 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.
                  </td>
                </tr>
              ) : !data || data.members.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-20 text-center text-slate-500">
                    등록되었거나 일치하는 교적 정보가 없습니다.
                  </td>
                </tr>
              ) : (
                data.members.map((member) => (
                  <tr key={member.id} className="hover:bg-slate-900/30 transition-colors duration-150">
                    {/* 성명 */}
                    <td className="py-4 px-5 font-bold text-slate-100">{member.name}</td>
                    
                    {/* 직분 배지 */}
                    <td className="py-4 px-5">
                      <span className={`px-2 py-1 text-xs rounded-md border font-medium ${getPositionBadgeClass(member.position)}`}>
                        {member.position}
                      </span>
                    </td>
                    
                    {/* 권한 */}
                    <td className="py-4 px-5">
                      <span className={`px-2 py-1 text-[11px] rounded font-semibold tracking-wide ${getRoleBadgeClass(member.role)}`}>
                        {member.role}
                      </span>
                    </td>
                    
                    {/* 연락처 */}
                    <td className="py-4 px-5 text-slate-300 font-mono">{member.phone || '-'}</td>
                    
                    {/* 영수 번호 */}
                    <td className="py-4 px-5 text-slate-400 text-xs font-mono">
                      {member.donation_receipt_no || '-'}
                    </td>
                    
                    {/* 등록일 */}
                    <td className="py-4 px-5 text-slate-400 text-xs">
                      {new Date(member.registered_at).toLocaleDateString('ko-KR')}
                    </td>
                    
                    {/* 교적 상태 */}
                    <td className="py-4 px-5">
                      <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                        member.status === '활동' ? 'text-emerald-400' : member.status === '휴면' ? 'text-amber-500' : 'text-slate-500'
                      }`}>
                        <span className={`h-1.5 w-1.5 rounded-full ${
                          member.status === '활동' ? 'bg-emerald-400' : member.status === '휴면' ? 'bg-amber-500' : 'bg-slate-500'
                        }`} />
                        {member.status}
                      </span>
                    </td>

                    {/* 제어 동작 */}
                    <td className="py-4 px-5">
                      <div className="flex justify-center items-center gap-2">
                        <button
                          onClick={() => onEdit(member)}
                          className="px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white font-medium text-xs focus:outline-none transition-all duration-150 flex items-center gap-1"
                        >
                          <span>✏️</span> 수정
                        </button>
                        <button
                          onClick={() => handleDelete(member.id, member.name)}
                          className="px-3 py-1.5 rounded bg-red-950/30 hover:bg-red-900/40 text-red-400 hover:text-red-300 font-medium text-xs focus:outline-none transition-all duration-150 flex items-center gap-1"
                        >
                          <span>🗑️</span> 삭제
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* 페이지네이션 조작 바 */}
        {data && data.totalPages > 1 && (
          <div className="p-4 bg-slate-900/30 border-t border-slate-800/80 flex items-center justify-between">
            <span className="text-xs text-slate-400">
              총 <strong className="text-slate-200">{data.totalCount}</strong>명 중 {(page - 1) * limit + 1} - {Math.min(page * limit, data.totalCount)}번째 성도
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setPage((p) => Math.max(p - 1, 1))}
                disabled={page === 1}
                className="p-1.5 rounded bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-slate-200 disabled:opacity-40 disabled:hover:bg-slate-900 focus:outline-none transition-all duration-150"
              >
                ◀️
              </button>
              <span className="text-xs font-semibold text-slate-200">
                {page} / {data.totalPages}
              </span>
              <button
                onClick={() => setPage((p) => Math.min(p + 1, data.totalPages))}
                disabled={page === data.totalPages}
                className="p-1.5 rounded bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-slate-200 disabled:opacity-40 disabled:hover:bg-slate-900 focus:outline-none transition-all duration-150"
              >
                ▶️
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
