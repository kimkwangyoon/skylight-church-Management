'use client';

import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getAttendanceSheet, saveBulkAttendance } from '../actions/attendance-actions';
import { MemberAttendanceState } from '../types';

export default function AttendanceSheet() {
  const queryClient = useQueryClient();
  
  // 오늘 날짜 기본 세팅
  const getTodayDateStr = () => {
    const d = new Date();
    return d.toISOString().substring(0, 10);
  };

  const [date, setDate] = useState(getTodayDateStr());
  const [eventType, setEventType] = useState('주일대예배');
  const [sheetData, setSheetData] = useState<MemberAttendanceState[]>([]);
  const [isChanged, setIsChanged] = useState(false);

  // 1. TanStack Query 데이터 로딩
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['attendance', { date, eventType }],
    queryFn: () => getAttendanceSheet(date, eventType),
  });

  // 데이터 로딩 성공 시 로컬 상태에 깊은 복사 이식
  useEffect(() => {
    if (data) {
      setSheetData(JSON.parse(JSON.stringify(data)));
      setIsChanged(false);
    }
  }, [data]);

  // 2. 일괄 업데이트 Mutation
  const saveMutation = useMutation({
    mutationFn: (records: any[]) => saveBulkAttendance({ records }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['attendance'] });
      setIsChanged(false);
      alert('출석 장부가 성공적으로 저장되었습니다!');
    },
    onError: (err: any) => {
      alert('저장 중 오류가 발생했습니다: ' + err.message);
    },
  });

  // 상태값 변경 핸들러
  const handleStatusChange = (memberId: string, status: 'ATTEND' | 'ABSENT' | 'LATE') => {
    setSheetData(prev =>
      prev.map(m => (m.memberId === memberId ? { ...m, status } : m))
    );
    setIsChanged(true);
  };

  // 메모 변경 핸들러
  const handleMemoChange = (memberId: string, memo: string) => {
    setSheetData(prev =>
      prev.map(m => (m.memberId === memberId ? { ...m, memo } : m))
    );
    setIsChanged(true);
  };

  // 일괄 저장 트리거
  const handleSaveAll = () => {
    const formattedRecords = sheetData.map(m => ({
      id: m.recordId || undefined,
      member_id: m.memberId,
      event_date: date,
      event_type: eventType,
      status: m.status,
      memo: m.memo || null,
    }));
    saveMutation.mutate(formattedRecords);
  };

  // 일괄 상태 일괄 적용 단추 (예: '모두 출석' 처리용)
  const applyStatusToAll = (status: 'ATTEND' | 'ABSENT' | 'LATE') => {
    if (confirm(`현재 명단의 모든 교인의 상태를 [${status === 'ATTEND' ? '출석' : status === 'LATE' ? '지각' : '결석'}]으로 변경하시겠습니까?`)) {
      setSheetData(prev => prev.map(m => ({ ...m, status })));
      setIsChanged(true);
    }
  };

  // 날짜 빠른 이동 헬퍼
  const handleShortcutDate = (daysAgo: number) => {
    const d = new Date();
    d.setDate(d.getDate() - daysAgo);
    setDate(d.toISOString().substring(0, 10));
  };

  // 실시간 통계 산출
  const totalCount = sheetData.length;
  const attendCount = sheetData.filter(m => m.status === 'ATTEND').length;
  const lateCount = sheetData.filter(m => m.status === 'LATE').length;
  const absentCount = sheetData.filter(m => m.status === 'ABSENT').length;
  const attendanceRate = totalCount > 0 ? ((attendCount + lateCount) / totalCount * 100).toFixed(1) : '0.0';

  return (
    <div className="space-y-6">
      {/* 1. 상단 장부 헤더 및 빠른 필터 컨트롤 */}
      <div className="p-5 rounded-2xl bg-slate-900/50 border border-slate-800/80 backdrop-blur-md flex flex-wrap items-center justify-between gap-6">
        <div className="flex flex-wrap items-center gap-4 w-full md:w-auto">
          {/* 일자 지정 */}
          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">기입 기준일</label>
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 transition-all"
              />
              {/* 지름길 단추 */}
              <button onClick={() => handleShortcutDate(0)} className="px-2 py-1 text-xs rounded bg-slate-850 hover:bg-slate-800 text-slate-400">오늘</button>
              <button
                onClick={() => {
                  // 지난 주일 찾기
                  const d = new Date();
                  d.setDate(d.getDate() - d.getDay()); // 이번 주 일요일
                  setDate(d.toISOString().substring(0, 10));
                }}
                className="px-2 py-1 text-xs rounded bg-slate-850 hover:bg-slate-800 text-slate-400"
              >
                주일(Sun)
              </button>
            </div>
          </div>

          {/* 예배/부서 선택 */}
          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">부서 / 예배 구분</label>
            <select
              value={eventType}
              onChange={(e) => setEventType(e.target.value)}
              className="px-4 py-2 rounded-lg bg-slate-950 border border-slate-800 text-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 transition-all min-w-[150px]"
            >
              <option value="주일대예배">주일대예배</option>
              <option value="주일오후예배">주일오후예배</option>
              <option value="수요예배">수요예배</option>
              <option value="금요철야예배">금요철야예배</option>
              <option value="주일학교">주일학교</option>
              <option value="중고등부">중고등부</option>
              <option value="청년회">청년회</option>
            </select>
          </div>
        </div>

        {/* 원클릭 일괄 적용 단추 */}
        <div className="flex items-center gap-2 w-full md:w-auto md:self-end">
          <button
            onClick={() => applyStatusToAll('ATTEND')}
            className="px-3 py-1.5 rounded-lg border border-emerald-500/20 bg-emerald-500/5 text-emerald-400 hover:bg-emerald-500/10 transition text-xs font-semibold"
          >
            ✅ 전원 출석 적용
          </button>
          <button
            onClick={() => applyStatusToAll('ABSENT')}
            className="px-3 py-1.5 rounded-lg border border-red-500/20 bg-red-500/5 text-red-400 hover:bg-red-500/10 transition text-xs font-semibold"
          >
            ❌ 전원 결석 적용
          </button>
        </div>
      </div>

      {/* 2. 통계 위젯 지표 카드 */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="p-4 rounded-xl bg-slate-900/30 border border-slate-850">
          <div className="text-[10px] font-bold text-slate-500 tracking-wider uppercase">총원</div>
          <div className="text-2xl font-bold mt-1 text-slate-200">{totalCount}명</div>
        </div>
        <div className="p-4 rounded-xl bg-slate-900/30 border border-slate-850 border-l-4 border-l-emerald-500">
          <div className="text-[10px] font-bold text-slate-500 tracking-wider uppercase text-emerald-500">출석</div>
          <div className="text-2xl font-bold mt-1 text-emerald-400">{attendCount}명</div>
        </div>
        <div className="p-4 rounded-xl bg-slate-900/30 border border-slate-850 border-l-4 border-l-amber-500">
          <div className="text-[10px] font-bold text-slate-500 tracking-wider uppercase text-amber-500">지각</div>
          <div className="text-2xl font-bold mt-1 text-amber-400">{lateCount}명</div>
        </div>
        <div className="p-4 rounded-xl bg-slate-900/30 border border-slate-850 border-l-4 border-l-red-500">
          <div className="text-[10px] font-bold text-slate-500 tracking-wider uppercase text-red-500">결석</div>
          <div className="text-2xl font-bold mt-1 text-red-400">{absentCount}명</div>
        </div>
        <div className="col-span-2 lg:col-span-1 p-4 rounded-xl bg-gradient-to-br from-slate-900/40 to-slate-900/10 border border-slate-800 flex flex-col justify-center">
          <div className="text-[10px] font-bold text-amber-500 tracking-wider uppercase">현재 출석률</div>
          <div className="text-2xl font-extrabold mt-1 text-amber-400">{attendanceRate}%</div>
        </div>
      </div>

      {/* 3. 출석부 기입 격자 그리드 */}
      <div className="rounded-2xl border border-slate-800/80 bg-slate-900/20 backdrop-blur-md overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-900/40 text-slate-400 font-semibold text-xs tracking-wider uppercase">
                <th className="py-4 px-6 w-1/4">성도 성명</th>
                <th className="py-4 px-6 w-1/6">직분</th>
                <th className="py-4 px-6 text-center w-1/3">출결 상태 체크</th>
                <th className="py-4 px-6 w-1/4">특이사항 (비고)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-900 text-slate-200">
              {isLoading ? (
                <tr>
                  <td colSpan={4} className="py-24 text-center text-slate-500">
                    <div className="flex flex-col items-center gap-3">
                      <svg className="animate-spin h-8 w-8 text-amber-500" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                      </svg>
                      <span>실시간 출석 장부를 불러오는 중입니다...</span>
                    </div>
                  </td>
                </tr>
              ) : isError ? (
                <tr>
                  <td colSpan={4} className="py-20 text-center text-red-400">
                    출석 데이터 집계 중 에러가 발생했습니다.
                  </td>
                </tr>
              ) : sheetData.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-20 text-center text-slate-500">
                    활동 상태의 교적이 존재하지 않습니다. 먼저 교적을 등록해 주세요.
                  </td>
                </tr>
              ) : (
                sheetData.map((m) => (
                  <tr key={m.memberId} className="hover:bg-slate-900/30 transition-colors duration-150">
                    {/* 성명 */}
                    <td className="py-3 px-6 font-bold text-slate-100">{m.memberName}</td>
                    
                    {/* 직분 배지 */}
                    <td className="py-3 px-6">
                      <span className="px-2 py-0.5 text-xs rounded bg-slate-850 text-slate-400 border border-slate-800">
                        {m.position}
                      </span>
                    </td>

                    {/* 출결 체크 스위치 */}
                    <td className="py-3 px-6">
                      <div className="flex justify-center items-center gap-1.5 max-w-[280px] mx-auto bg-slate-950 p-1 rounded-lg border border-slate-850">
                        {/* 출석 */}
                        <button
                          type="button"
                          onClick={() => handleStatusChange(m.memberId, 'ATTEND')}
                          className={`flex-1 py-1.5 text-xs font-bold rounded-md transition-all duration-150 focus:outline-none ${
                            m.status === 'ATTEND'
                              ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/10'
                              : 'text-slate-500 hover:text-slate-300'
                          }`}
                        >
                          출석
                        </button>
                        {/* 지각 */}
                        <button
                          type="button"
                          onClick={() => handleStatusChange(m.memberId, 'LATE')}
                          className={`flex-1 py-1.5 text-xs font-bold rounded-md transition-all duration-150 focus:outline-none ${
                            m.status === 'LATE'
                              ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/10'
                              : 'text-slate-500 hover:text-slate-300'
                          }`}
                        >
                          지각
                        </button>
                        {/* 결석 */}
                        <button
                          type="button"
                          onClick={() => handleStatusChange(m.memberId, 'ABSENT')}
                          className={`flex-1 py-1.5 text-xs font-bold rounded-md transition-all duration-150 focus:outline-none ${
                            m.status === 'ABSENT'
                              ? 'bg-red-500 text-slate-950 shadow-md shadow-red-500/10'
                              : 'text-slate-500 hover:text-slate-300'
                          }`}
                        >
                          결석
                        </button>
                      </div>
                    </td>

                    {/* 비고 기입란 */}
                    <td className="py-3 px-6">
                      <input
                        type="text"
                        value={m.memo}
                        onChange={(e) => handleMemoChange(m.memberId, e.target.value)}
                        placeholder="특이사항 입력 (예: 출장, 병가 등)..."
                        className="w-full px-3 py-1.5 rounded bg-slate-950 border border-slate-850 focus:border-amber-500 focus:outline-none text-xs text-slate-300 transition"
                      />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 4. 플로팅 일괄 저장 제어 바 */}
      {isChanged && (
        <div className="fixed bottom-6 left-1/2 transform -translate-x-1/2 z-40 bg-slate-950/90 border border-amber-500/30 rounded-2xl px-6 py-4 flex items-center gap-6 shadow-2xl backdrop-blur-md animate-bounce-short max-w-lg w-full justify-between">
          <div className="flex items-center gap-2">
            <span className="flex h-2 w-2 relative">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500"></span>
            </span>
            <span className="text-xs font-semibold text-slate-300">출석 변동 사항이 존재합니다.</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                if (data) {
                  setSheetData(JSON.parse(JSON.stringify(data)));
                  setIsChanged(false);
                }
              }}
              className="px-3 py-1.5 rounded-lg border border-slate-800 text-slate-400 hover:text-slate-200 text-xs"
            >
              되돌리기
            </button>
            <button
              onClick={handleSaveAll}
              disabled={saveMutation.isPending}
              className="px-4 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs shadow-lg shadow-amber-500/10 flex items-center gap-1"
            >
              {saveMutation.isPending ? '저장 중...' : '💾 일괄 저장'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
