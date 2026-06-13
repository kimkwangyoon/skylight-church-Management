'use client';

import React, { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getMembers } from '@/features/members/actions/member-actions';
import { getDonationReceipt } from '../actions/report-actions';
import { Member } from '@/features/members/types';

export default function DonationReceiptView() {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedMember, setSelectedMember] = useState<Member | null>(null);
  const [year, setYear] = useState(new Date().getFullYear().toString());
  const [purpose, setPurpose] = useState('연말정산 소득공제용');
  const [isSearchFocused, setIsSearchFocused] = useState(false);

  // 성도 검색 쿼리 연동
  const { data: memberSearchResult } = useQuery({
    queryKey: ['members-search-receipt', searchTerm],
    queryFn: () => getMembers({ search: searchTerm, limit: 5 }),
    enabled: searchTerm.length >= 1,
  });

  // 기부금 영수증 데이터 집계 쿼리 연동
  const { data: receiptData, isLoading, refetch } = useQuery({
    queryKey: ['donation-receipt-data', selectedMember?.id, year],
    queryFn: () => getDonationReceipt(selectedMember!.id, year),
    enabled: !!selectedMember?.id,
  });

  // 숫자 금액 한글 변환 헬퍼 (예: 6500000 -> 금 육백오십만 원정)
  const convertToKoreanNumber = (num: number): string => {
    if (num === 0) return '영';
    const units = ['', '십', '백', '천'];
    const bigUnits = ['', '만', '억', '조'];
    const digits = ['', '일', '이', '삼', '사', '오', '육', '칠', '팔', '구'];
    
    let result = '';
    let temp = num;
    let bigUnitIdx = 0;
    
    while (temp > 0) {
      const part = temp % 10000;
      temp = Math.floor(temp / 10000);
      
      if (part === 0) {
        bigUnitIdx++;
        continue;
      }
      
      let partStr = '';
      let partTemp = part;
      let unitIdx = 0;
      
      while (partTemp > 0) {
        const digit = partTemp % 10;
        partTemp = Math.floor(partTemp / 10);
        
        if (digit > 0) {
          // 일십, 일백 등은 '십', '백'으로 표기하도록 '일' 생략
          const digitStr = (digit === 1 && unitIdx > 0) ? '' : digits[digit];
          partStr = digitStr + units[unitIdx] + partStr;
        }
        unitIdx++;
      }
      
      result = partStr + bigUnits[bigUnitIdx] + result;
      bigUnitIdx++;
    }
    
    return `금 ${result} 원정`;
  };

  // 인쇄 명령 트리거
  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      {/* 1. 영수증 설정 패널 */}
      <div className="p-5 rounded-2xl bg-slate-900/50 border border-slate-800/80 backdrop-blur-md flex flex-wrap items-end gap-4 no-print">
        
        {/* 성도 검색 인풋 */}
        <div className="relative flex-1 min-w-[240px]">
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
            발급 대상 성도 검색
          </label>
          <div className="relative">
            <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
              🔍
            </span>
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                if (!e.target.value) {
                  setSelectedMember(null);
                }
              }}
              onFocus={() => setIsSearchFocused(true)}
              onBlur={() => setTimeout(() => setIsSearchFocused(false), 200)}
              placeholder="성명을 기입해 주세요..."
              className="w-full pl-9 pr-4 py-2.5 rounded-lg bg-slate-950 border border-slate-800 text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500 text-sm"
            />
          </div>

          {/* 검색 자동완성 팝오버 */}
          {isSearchFocused && memberSearchResult && memberSearchResult.members.length > 0 && (
            <div className="absolute left-0 right-0 mt-1.5 rounded-xl border border-slate-800 bg-slate-950 p-2 shadow-2xl z-50 divide-y divide-slate-900">
              {memberSearchResult.members.map((m) => (
                <div
                  key={m.id}
                  onClick={() => {
                    setSelectedMember(m);
                    setSearchTerm(m.name);
                  }}
                  className="p-2.5 rounded-lg hover:bg-slate-900 cursor-pointer text-xs flex justify-between items-center transition"
                >
                  <span className="font-bold text-slate-200">{m.name} <span className="text-slate-500 font-normal text-[10px]">({m.position})</span></span>
                  <span className="text-[10px] text-slate-500 font-mono">{m.phone || '연락처 없음'}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 대상 연도 */}
        <div className="w-32 shrink-0">
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
            기부 연도
          </label>
          <select
            value={year}
            onChange={(e) => setYear(e.target.value)}
            className="w-full px-3 py-2.5 rounded-lg bg-slate-950 border border-slate-800 text-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
          >
            <option value="2026">2026 년</option>
            <option value="2027">2027 년</option>
            <option value="2025">2025 년</option>
          </select>
        </div>

        {/* 용도 기입 */}
        <div className="flex-1 min-w-[150px]">
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
            제출 및 발급 용도
          </label>
          <input
            type="text"
            value={purpose}
            onChange={(e) => setPurpose(e.target.value)}
            className="w-full px-3 py-2.5 rounded-lg bg-slate-950 border border-slate-800 text-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
            placeholder="예: 연말정산 소득공제용"
          />
        </div>

        {/* 인쇄 동작 버튼 */}
        <button
          onClick={handlePrint}
          disabled={!receiptData}
          className="px-6 py-2.5 rounded-lg bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-bold focus:outline-none focus:ring-2 focus:ring-amber-500 focus:ring-offset-2 focus:ring-offset-slate-950 transition-all text-sm shadow-lg disabled:opacity-40 disabled:hover:from-amber-500 disabled:cursor-not-allowed flex items-center justify-center gap-2"
        >
          <span>🖨️</span> A4 영수증 인쇄 / PDF 저장
        </button>
      </div>

      {/* 2. 기부금 영수증 출력 A4 프레임 카드 */}
      <div className="flex justify-center py-4 bg-slate-900/10 rounded-3xl border border-slate-900 no-bg-print">
        {isLoading ? (
          <div className="py-32 text-center text-slate-500">
            <svg className="animate-spin h-8 w-8 text-amber-500 mx-auto mb-3" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
            </svg>
            <span>연도별 기부금 데이터를 실시간으로 합산하는 중입니다...</span>
          </div>
        ) : !receiptData ? (
          <div className="py-24 text-center text-slate-500 space-y-2">
            <span className="text-4xl block">📄</span>
            <p className="text-sm font-semibold">발급할 대상 성도를 상단 검색창에서 선택해 주세요.</p>
            <p className="text-xs text-slate-600">성도명을 입력하고 팝업 리스트에서 클릭하면 정식 영수증 문서가 로드됩니다.</p>
          </div>
        ) : (
          /* 실제 국세청 규격 영수증 A4 컨테이너 (인쇄 시 이 컴포넌트만 노출됨) */
          <div 
            id="donation-receipt-print-area"
            className="w-[210mm] min-h-[297mm] p-[20mm] bg-white text-black font-serif shadow-2xl relative flex flex-col justify-between text-xs leading-relaxed border border-slate-200 select-none print-container"
          >
            <style jsx global>{`
              @media print {
                body {
                  background: white !important;
                  color: black !important;
                }
                .no-print {
                  display: none !important;
                }
                .no-bg-print {
                  background: none !important;
                  border: none !important;
                  padding: 0 !important;
                }
                .print-container {
                  border: none !important;
                  box-shadow: none !important;
                  width: 100% !important;
                  height: 100% !important;
                  padding: 0 !important;
                  margin: 0 !important;
                }
                #donation-receipt-print-area {
                  border: none !important;
                  box-shadow: none !important;
                  width: 210mm !important;
                  height: 297mm !important;
                  padding: 15mm !important;
                  margin: 0 auto !important;
                  page-break-after: avoid;
                }
              }
            `}</style>

            <div className="space-y-8">
              {/* 문서 대제목 */}
              <div className="text-center relative">
                <h1 className="text-3xl font-extrabold tracking-[10px] underline underline-offset-8 border-b-2 border-double border-black pb-4">
                  기 부 금 영 수 증
                </h1>
                <span className="absolute top-0 right-0 text-[9px] font-sans text-gray-500 border border-gray-300 px-1 py-0.5">
                  [별지 제63호의3서식]
                </span>
              </div>

              {/* 1. 기부자 인적 사항 테이블 */}
              <div className="space-y-1.5">
                <h3 className="font-bold text-sm">1. 기부자 인적사항</h3>
                <table className="w-full border-collapse border border-black text-center text-[11px] table-fixed">
                  <tbody>
                    <tr className="h-10 border-b border-black">
                      <td className="w-[18%] bg-gray-100 font-bold border-r border-black">성 명</td>
                      <td className="w-[32%] border-r border-black font-sans font-bold text-left px-3">{receiptData.member.name}</td>
                      <td className="w-[18%] bg-gray-100 font-bold border-r border-black">주민등록번호</td>
                      <td className="w-[32%] font-sans text-left px-3 text-gray-400">
                        {receiptData.member.birthdate 
                          ? `${receiptData.member.birthdate.replace(/-/g, '')}-*******` 
                          : '생년월일 미등록'}
                      </td>
                    </tr>
                    <tr className="h-10 border-b border-black">
                      <td className="bg-gray-100 font-bold border-r border-black">주 소</td>
                      <td colSpan={3} className="text-left px-3">{receiptData.member.address || '교적에 등록된 주소가 존재하지 않습니다.'}</td>
                    </tr>
                    <tr className="h-10">
                      <td className="bg-gray-100 font-bold border-r border-black">교내 직분</td>
                      <td className="border-r border-black">{receiptData.member.position}</td>
                      <td className="bg-gray-100 font-bold border-r border-black">발급 고유번호</td>
                      <td className="font-sans font-bold text-left px-3">{receiptData.member.donation_receipt_no || '미발급'}</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* 2. 기부금 수령 단체 정보 테이블 */}
              <div className="space-y-1.5">
                <h3 className="font-bold text-sm">2. 기부금 수령 단체</h3>
                <table className="w-full border-collapse border border-black text-center text-[11px] table-fixed">
                  <tbody>
                    <tr className="h-10 border-b border-black">
                      <td className="w-[18%] bg-gray-100 font-bold border-r border-black">단 체 명</td>
                      <td className="w-[32%] border-r border-black text-left px-3 font-bold">{receiptData.church.name}</td>
                      <td className="w-[18%] bg-gray-100 font-bold border-r border-black">고유번호 (사업자)</td>
                      <td className="w-[32%] font-sans font-bold text-left px-3">{receiptData.church.registration_no}</td>
                    </tr>
                    <tr className="h-10 border-b border-black">
                      <td className="bg-gray-100 font-bold border-r border-black">소 재 지</td>
                      <td colSpan={3} className="text-left px-3">{receiptData.church.address}</td>
                    </tr>
                    <tr className="h-10">
                      <td className="bg-gray-100 font-bold border-r border-black">대 표 자</td>
                      <td className="border-r border-black">{receiptData.church.representative.replace(' 담임목사', '')}</td>
                      <td className="bg-gray-100 font-bold border-r border-black">연락처</td>
                      <td className="font-sans text-left px-3">{receiptData.church.phone}</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* 3. 기부금 영수 실적 합산 세부 테이블 */}
              <div className="space-y-1.5">
                <h3 className="font-bold text-sm">3. 기부금 영수 내역</h3>
                <table className="w-full border-collapse border border-black text-center text-[11px]">
                  <thead>
                    <tr className="h-10 border-b border-black bg-gray-100 font-bold">
                      <th className="border-r border-black w-[15%]">기부 연도</th>
                      <th className="border-r border-black w-[35%]">기부 헌금 구분 (계정명)</th>
                      <th className="border-r border-black w-[15%]">영수 건수</th>
                      <th className="w-[35%]">합산 기부 금액</th>
                    </tr>
                  </thead>
                  <tbody>
                    {receiptData.breakdown.length === 0 ? (
                      <tr className="h-16">
                        <td colSpan={4} className="text-center text-gray-500">지정한 연도의 헌금 수납 명세가 존재하지 않습니다.</td>
                      </tr>
                    ) : (
                      receiptData.breakdown.map((row, idx) => (
                        <tr key={idx} className="h-9 border-b border-gray-300">
                          <td className="border-r border-black font-sans">{receiptData.year}년</td>
                          <td className="border-r border-black font-bold">{row.account_name}</td>
                          <td className="border-r border-black font-sans">{row.count}건</td>
                          <td className="text-right px-4 font-sans font-bold">{row.total_amount.toLocaleString()} 원</td>
                        </tr>
                      ))
                    )}
                    {/* 최종 합계 */}
                    <tr className="h-11 bg-gray-50 border-t border-black font-bold">
                      <td colSpan={2} className="border-r border-black text-center text-xs">총 합 계 (Total Sum)</td>
                      <td className="border-r border-black font-sans text-center">
                        {receiptData.breakdown.reduce((sum, r) => sum + r.count, 0)}건
                      </td>
                      <td className="text-right px-4 font-sans text-xs text-amber-600 font-extrabold">
                        {receiptData.total_amount.toLocaleString()} 원
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* 합계 한글 표시 */}
              <div className="p-4 border border-black bg-gray-50 text-center font-bold text-sm tracking-widest flex items-center justify-center gap-4">
                <span>영 수 금 액 :</span>
                <span className="text-amber-700 font-extrabold underline underline-offset-4 decoration-amber-500">
                  {convertToKoreanNumber(receiptData.total_amount)}
                </span>
                <span className="text-gray-400 text-xs font-mono font-normal">(\ {receiptData.total_amount.toLocaleString()})</span>
              </div>

              {/* 기부금 유형 법적 공제 코드 안내 */}
              <div className="p-4 border border-gray-300 rounded-lg text-[10px] leading-relaxed text-gray-600 space-y-1">
                <p className="font-bold text-gray-700">※ 기부금 유형 법정 공제 구분 번호 안내</p>
                <p>• 종교단체 기부금은 **[종교단체 지정기부금 (코드 41번)]**에 해당되어 연말정산 소득공제 혜택을 제공받을 수 있습니다.</p>
                <p>• 본 영수증은 국세청 소득세법 시행규칙 별지 제63호의3 서식에 준하여 하늘빛교회 행정ERP시스템에서 데이터 무결성을 엄밀히 검증해 발급한 정식 증서입니다.</p>
              </div>
            </div>

            {/* 4. 하단 장엄한 날인 및 직인 합성 영역 */}
            <div className="pt-24 pb-8 space-y-10 text-center relative">
              
              {/* 발급일 정보 */}
              <p className="text-sm font-semibold tracking-wider font-sans">
                {new Date().getFullYear()}년 {new Date().getMonth() + 1}월 {new Date().getDate()}일
              </p>

              {/* 발행 단체 및 도장 합성 레이어 */}
              <div className="flex flex-col items-center justify-center relative">
                <h2 className="text-lg font-extrabold tracking-widest z-10">
                  대한예수교장로회 하늘빛교회 대표 <span className="text-xl tracking-[4px]">{receiptData.church.representative.replace(' 담임목사', '')}</span>
                </h2>
                
                {/* 직인(도장) 이미지 레이아웃 (정식 SVG 벡터 날인 워터마크) */}
                <div className="absolute right-[22%] bottom-[-16px] z-0 opacity-85 select-none pointer-events-none transform rotate-3 scale-110">
                  <svg width="64" height="64" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
                    {/* 도장 바깥쪽 굵은 붉은색 원 */}
                    <circle cx="50" cy="50" r="44" fill="none" stroke="#dc2626" strokeWidth="6" />
                    {/* 안쪽 얇은 구분선 원 */}
                    <circle cx="50" cy="50" r="38" fill="none" stroke="#dc2626" strokeWidth="1.5" strokeDasharray="3" />
                    {/* "하늘빛교회인" 한자체 서사 배치 */}
                    <text x="50" y="36" fontFamily="'Noto Serif KR', 'Nanum Myeongjo', serif" fontWeight="900" fontSize="21" fill="#dc2626" textAnchor="middle">하늘</text>
                    <text x="50" y="58" fontFamily="'Noto Serif KR', 'Nanum Myeongjo', serif" fontWeight="900" fontSize="21" fill="#dc2626" textAnchor="middle">빛교</text>
                    <text x="50" y="80" fontFamily="'Noto Serif KR', 'Nanum Myeongjo', serif" fontWeight="900" fontSize="21" fill="#dc2626" textAnchor="middle">회인</text>
                  </svg>
                </div>
              </div>
            </div>

          </div>
        )}
      </div>
    </div>
  );
}
