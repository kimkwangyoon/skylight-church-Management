'use client';

import React, { useState, useMemo } from 'react';
import { X, Clipboard, ArrowRightLeft, FileSpreadsheet, CheckCircle2, AlertTriangle, Loader2 } from 'lucide-react';
import { offeringFormSchema, OfferingFormValues } from '../schemas/offering-schema';
import { Member } from '@/features/members/types';

// 다양한 날짜 형식을 YYYY-MM-DD 포맷으로 변환하는 유틸리티
function normalizeDateString(val: string): string | undefined {
  if (!val) return undefined;
  let str = val.trim();
  if (str === '') return undefined;

  // 끝에 있는 온점 제거 (예: "2026.05.29." -> "2026.05.29")
  str = str.replace(/\.$/, '');

  // 1. 한글 형식 처리 (예: "2026년 5월 29일" or "26년 5월 29일")
  const koMatch = str.match(/^(\d{2,4})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일?$/);
  if (koMatch) {
    let year = koMatch[1];
    let month = koMatch[2];
    let day = koMatch[3];
    if (year.length === 2) {
      year = Number(year) < 50 ? '20' + year : '19' + year;
    }
    month = month.padStart(2, '0');
    day = day.padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  // 2. 구분자 기호 형식 처리 (예: "2026.05.29", "2026/5/29", "2026-5-29")
  const sepMatch = str.match(/^(\d{2,4})\s*[\.\/\-]\s*(\d{1,2})\s*[\.\/\-]\s*(\d{1,2})$/);
  if (sepMatch) {
    let year = sepMatch[1];
    let month = sepMatch[2];
    let day = sepMatch[3];
    if (year.length === 2) {
      year = Number(year) < 50 ? '20' + year : '19' + year;
    }
    month = month.padStart(2, '0');
    day = day.padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  // 3. 자릿수 기입 형식 처리 (예: "20260529" or "260529")
  if (/^\d{8}$/.test(str)) {
    const year = str.substring(0, 4);
    const month = str.substring(4, 6);
    const day = str.substring(6, 8);
    return `${year}-${month}-${day}`;
  }
  if (/^\d{6}$/.test(str)) {
    let year = str.substring(0, 2);
    year = Number(year) < 50 ? '20' + year : '19' + year;
    const month = str.substring(2, 4);
    const day = str.substring(4, 6);
    return `${year}-${month}-${day}`;
  }

  // 4. ISO Date 및 자바스크립트 Date 기본 파싱 폴백
  const isoMatch = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;
  }

  const parsedDate = new Date(str);
  if (!isNaN(parsedDate.getTime())) {
    const year = parsedDate.getFullYear();
    const month = String(parsedDate.getMonth() + 1).padStart(2, '0');
    const day = String(parsedDate.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  return undefined;
}

interface OfferingImportModalProps {
  members: Member[];
  onClose: () => void;
  onImportComplete: (data: OfferingFormValues[]) => Promise<{ success: boolean; error?: string; count?: number }>;
}

const DB_FIELDS = [
  { key: 'member_name', label: '성도 이름 (일치하는 경우 자동 교적 연계)', required: false },
  { key: 'offering_type', label: '헌금종류 (주일헌금/십일조/감사헌금/선교헌금)', required: true },
  { key: 'amount', label: '헌금금액 (필수)', required: true },
  { key: 'offering_date', label: '수납일자 (YYYY-MM-DD 필수)', required: true },
  { key: 'note', label: '기도제목 / 비고 (선택)', required: false },
];

export default function OfferingImportModal({ members, onClose, onImportComplete }: OfferingImportModalProps) {
  const [pasteData, setPasteData] = useState('');
  const [step, setStep] = useState<1 | 2>(1); // 1: 붙여넣기, 2: 컬럼 매핑 & 프리뷰
  const [excelHeaders, setExcelHeaders] = useState<string[]>([]);
  const [excelRows, setExcelRows] = useState<string[][]>([]);
  const [columnMap, setColumnMap] = useState<Record<number, string>>({}); // Excel Index -> DB Field Key
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  // 성도 이름 -> 성도 ID 매핑 사전 준비
  const memberNameMap = useMemo(() => {
    return new Map(members.map(m => [m.name.trim(), m.id]));
  }, [members]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      setPasteData(text);
    };
    reader.readAsText(file, 'utf-8');
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    if (file.name.endsWith('.csv') || file.name.endsWith('.txt')) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const text = event.target?.result as string;
        setPasteData(text);
      };
      reader.readAsText(file, 'utf-8');
    }
  };

  const handleParse = () => {
    if (!pasteData.trim()) return;

    const lines = pasteData.split(/\r?\n/).filter(line => line.trim() !== '');
    if (lines.length === 0) return;

    const delimiter = lines[0].includes('\t') ? '\t' : ',';
    const parsedHeaders = lines[0].split(delimiter).map(h => h.trim().replace(/^["']|["']$/g, ''));
    
    const parsedRows = lines.slice(1).map(line => 
      line.split(delimiter).map(cell => cell.trim().replace(/^["']|["']$/g, ''))
    );

    setExcelHeaders(parsedHeaders);
    setExcelRows(parsedRows);

    // 자동 매핑 휴리스틱
    const initialMap: Record<number, string> = {};
    parsedHeaders.forEach((header, idx) => {
      const hClean = header.toLowerCase();
      if (['이름', '성명', '성도명', '성도 이름', '기명자', '헌금자', 'name'].some(k => hClean.includes(k))) {
        initialMap[idx] = 'member_name';
      } else if (['구분', '종류', '헌금종류', '헌금구분', 'type', 'offering_type'].some(k => hClean.includes(k))) {
        initialMap[idx] = 'offering_type';
      } else if (['금액', '헌금금액', '수납금액', 'amount', 'value'].some(k => hClean.includes(k))) {
        initialMap[idx] = 'amount';
      } else if (['일자', '날짜', '수납일자', '헌금일자', '수납일', '헌금일', '기입일', '일시', '연월일', 'date', 'offering_date'].some(k => hClean.includes(k))) {
        initialMap[idx] = 'offering_date';
      } else if (['기도제목', '비고', '적요', '메모', 'note', 'memo'].some(k => hClean.includes(k))) {
        initialMap[idx] = 'note';
      } else {
        initialMap[idx] = '';
      }
    });

    setColumnMap(initialMap);
    setStep(2);
  };

  const mappedDataList = useMemo(() => {
    const hasDateColumn = Object.values(columnMap).includes('offering_date');
    return excelRows.map((row) => {
      const entry: any = {
        offering_type: '주일헌금',
      };
      if (!hasDateColumn) {
        entry.offering_date = new Date().toISOString().substring(0, 10);
      }

      row.forEach((cell, idx) => {
        const fieldKey = columnMap[idx];
        if (fieldKey) {
          if (fieldKey === 'amount') {
            // 숫자로 파싱
            const num = Number(cell.replace(/,/g, ''));
            entry.amount = isNaN(num) ? undefined : num;
          } else {
            entry[fieldKey] = cell === '' ? undefined : cell;
          }
        }
      });

      // 날짜 포맷 강제 보합 (다양한 형식을 YYYY-MM-DD로 자동 정규화)
      if (entry.offering_date) {
        const norm = normalizeDateString(entry.offering_date);
        if (norm) {
          entry.offering_date = norm;
        }
      }

      // 1. 이름이 기재되어 있으면 교적 ID 자동 매치
      if (entry.member_name) {
        const matchedId = memberNameMap.get(entry.member_name.trim());
        entry.member_id = matchedId || ''; // 없으면 빈 문자열 (Zod 스키마에서 무명 대응)
      } else {
        entry.member_id = '';
      }

      // 2. 헌금 종류에 맞춰 계정과목(account_id) 자동 부여
      const t = entry.offering_type;
      if (t === '주일헌금' || t === '주정헌금') entry.account_id = '401';
      else if (t === '십일조') entry.account_id = '402';
      else if (t === '감사헌금') entry.account_id = '403';
      else if (t === '선교헌금') entry.account_id = '404';
      else if (t === '건축헌금') entry.account_id = '405';
      else if (t === '구제헌금') entry.account_id = '406';
      else if (t === '신년감사') entry.account_id = '411';
      else if (t === '맥추감사') entry.account_id = '412';
      else if (t === '부활감사') entry.account_id = '413';
      else if (t === '추수감사') entry.account_id = '414';
      else if (t === '성탄감사') entry.account_id = '415';
      else entry.account_id = '401'; // 기본 fallback

      return entry;
    });
  }, [excelRows, columnMap, memberNameMap]);

  const validatedList = useMemo(() => {
    return mappedDataList.map((item) => {
      const validated = offeringFormSchema.safeParse(item);
      if (validated.success) {
        return {
          data: validated.data,
          isValid: true,
          errorMsg: null,
          member_name: item.member_name || '무명'
        };
      } else {
        const flatErrors: any = validated.error.flatten().fieldErrors;
        const firstField = Object.keys(flatErrors)[0];
        const errorMsg = firstField 
          ? `${firstField}: ${flatErrors[firstField]?.[0] || '형식 오류'}` 
          : '유효성 검증 실패';
        return {
          data: item,
          isValid: false,
          errorMsg,
          member_name: item.member_name || '무명'
        };
      }
    });
  }, [mappedDataList]);

  const stats = useMemo(() => {
    const total = validatedList.length;
    const valid = validatedList.filter(v => v.isValid).length;
    const invalid = total - valid;
    return { total, valid, invalid };
  }, [validatedList]);

  const handleImportSubmit = async () => {
    const validOfferings = validatedList
      .filter(v => v.isValid)
      .map(v => {
        // member_id가 빈 문자열이면 null로 최종 가공
        return {
          ...v.data,
          member_id: v.data.member_id === '' ? null : v.data.member_id
        } as OfferingFormValues;
      });

    if (validOfferings.length === 0) {
      setSubmitError('일괄 저장할 수 있는 유효한 헌금 데이터가 없습니다. 형식과 매핑을 검토해 주세요.');
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);
    try {
      const res = await onImportComplete(validOfferings);
      if (res.success) {
        onClose();
      } else {
        setSubmitError(res.error || '헌금 대장 벌크 적재 중 오류가 발생했습니다.');
      }
    } catch (e) {
      setSubmitError('서버 통신 중 오류가 발생했습니다.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div 
        onClick={onClose}
        className="absolute inset-0 bg-slate-950/70 backdrop-blur-md" 
      />

      <div className="relative w-full max-w-4xl rounded-3xl border border-slate-900 bg-slate-950 p-6 md:p-8 shadow-2xl flex flex-col max-h-[85vh] overflow-hidden z-10">
        
        <div className="flex justify-between items-center border-b border-slate-900 pb-4 mb-6">
          <div className="flex items-center gap-3">
            <span className="h-10 w-10 rounded-xl bg-amber-500/10 text-amber-500 border border-amber-500/20 flex items-center justify-center text-xl shadow-lg">
              🪙
            </span>
            <div>
              <h3 className="text-base md:text-lg font-bold text-slate-100 flex items-center gap-2">
                헌금 수납 대장 Excel 일괄 가져오기
              </h3>
              <span className="text-[10px] text-slate-400 block tracking-wider mt-0.5">
                Excel이나 Google Sheets에서 헌금 기입 목록을 복사해와 매핑 후 일괄 장부에 적재합니다.
              </span>
            </div>
          </div>
          <button
            onClick={onClose}
            className="h-8 w-8 rounded-lg border border-slate-900 hover:border-slate-800 text-slate-500 hover:text-slate-300 transition flex items-center justify-center cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {submitError && (
          <div className="mb-4 p-3 rounded-xl border border-red-500/20 bg-red-500/5 text-xs text-red-400 font-semibold flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{submitError}</span>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-5 flex-1 flex flex-col overflow-hidden">
            <div 
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className={`p-5 rounded-2xl border transition-all duration-300 ${
                isDragging 
                  ? 'border-dashed border-amber-500 bg-amber-500/[0.02] scale-[1.01]' 
                  : 'border-slate-900 bg-slate-900/30'
              } flex flex-col sm:flex-row items-center justify-between gap-4`}
            >
              <div className="space-y-1 text-left">
                <h4 className="text-xs font-bold text-slate-200 flex items-center gap-2">
                  <FileSpreadsheet className="h-4 w-4 text-emerald-400" />
                  스프레드시트 영역 붙여넣기 및 파일 드롭
                </h4>
                <p className="text-[10px] text-slate-400 leading-relaxed font-medium">
                  엑셀에서 복사(Ctrl+C) 후 아래 텍스트박스에 기입하거나, <strong>CSV 파일</strong>을 이 영역에 끌어다 놓으세요. <br />
                  이름이 기존 성도 교적명과 같을 시 <strong>자동으로 해당 성도 교적과 연동</strong>되며, 공란이거나 일치하는 이름이 없을 시 <strong>무명 헌금</strong>으로 수납됩니다.
                </p>
              </div>

              <div className="shrink-0 w-full sm:w-auto">
                <input
                  type="file"
                  accept=".csv,.txt"
                  className="hidden"
                  id="csv-file-picker"
                  onChange={handleFileUpload}
                />
                <label
                  htmlFor="csv-file-picker"
                  className="px-4 py-2 rounded-xl bg-slate-950 hover:bg-slate-900 border border-slate-850 hover:border-slate-755 text-slate-300 hover:text-slate-100 font-bold text-[10.5px] cursor-pointer block text-center transition"
                >
                  📁 CSV 파일 선택
                </label>
              </div>
            </div>

            <div className="flex-1 flex flex-col relative min-h-[220px]">
              <textarea
                value={pasteData}
                onChange={(e) => setPasteData(e.target.value)}
                placeholder="성명, 헌금종류, 금액, 수납일자, 기도제목 구조를 복사해서 넣어주세요..."
                className="w-full flex-1 p-4 rounded-2xl bg-slate-900 border border-slate-850 text-slate-100 placeholder-slate-600 focus:outline-none focus:ring-2 focus:ring-amber-500 transition-all font-mono text-xs leading-relaxed resize-none"
              />
              {!pasteData && (
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-slate-600 gap-2">
                  <Clipboard className="h-8 w-8 animate-pulse text-slate-700" />
                  <span className="text-xs font-semibold">스프레드시트 복사본 대기 중 (Ctrl+V)</span>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-slate-900">
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 rounded-xl border border-slate-900 text-slate-400 hover:text-slate-200 hover:bg-slate-900 font-medium text-xs cursor-pointer transition"
              >
                취소
              </button>
              <button
                type="button"
                onClick={handleParse}
                disabled={!pasteData.trim()}
                className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-bold text-xs disabled:opacity-40 shadow-lg shadow-amber-500/10 cursor-pointer transition transform hover:-translate-y-0.5"
              >
                데이터 매핑 검토 및 파싱
              </button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-6 flex-1 flex flex-col overflow-hidden">
            
            <div className="space-y-3.5 bg-slate-950 rounded-2xl border border-slate-900 p-4">
              <h4 className="text-xs font-bold text-slate-300 flex items-center gap-2">
                <ArrowRightLeft className="h-4 w-4 text-amber-500" />
                1단계: 엑셀 열 머리글과 DB 헌금 필드 매칭 조율
              </h4>
              
              <div className="grid grid-cols-2 md:grid-cols-5 gap-3 max-h-[140px] overflow-y-auto pr-1">
                {excelHeaders.map((header, idx) => (
                  <div key={idx} className="p-2 rounded-lg bg-slate-900 border border-slate-850 space-y-1.5">
                    <span className="text-[9px] font-bold text-amber-500 truncate block font-mono" title={header}>
                      엑셀열: {header}
                    </span>
                    <select
                      value={columnMap[idx] || ''}
                      onChange={(e) => {
                        setColumnMap(prev => ({
                          ...prev,
                          [idx]: e.target.value
                        }));
                      }}
                      className="w-full px-2 py-1 rounded bg-slate-950 border border-slate-800 text-[10px] text-slate-300 focus:outline-none focus:ring-1 focus:ring-amber-500 cursor-pointer"
                    >
                      <option value="">-- 매핑 제외 --</option>
                      {DB_FIELDS.map(f => (
                        <option key={f.key} value={f.key}>
                          {f.label}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex-1 flex flex-col overflow-hidden space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-slate-300 flex items-center gap-2">
                  🔍 2단계: 실시간 헌금/복식부기 Zod 검증 결과 프리뷰
                </h4>
                
                <div className="flex gap-2 text-[10px] font-bold font-mono">
                  <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-400">
                    전체: {stats.total}행
                  </span>
                  <span className="px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center gap-1">
                    <CheckCircle2 className="h-3 w-3" /> 정상: {stats.valid}행
                  </span>
                  {stats.invalid > 0 && (
                    <span className="px-2 py-0.5 rounded bg-red-500/10 border border-red-500/20 text-red-400 flex items-center gap-1">
                      <AlertTriangle className="h-3 w-3" /> 오류: {stats.invalid}행
                    </span>
                  )}
                </div>
              </div>

              <div className="flex-1 border border-slate-900 rounded-2xl overflow-hidden bg-slate-900/10 max-h-[260px] overflow-y-auto">
                <table className="w-full text-left text-[11px] border-collapse">
                  <thead className="bg-slate-950/60 sticky top-0 border-b border-slate-900 text-slate-400 font-bold uppercase tracking-wider">
                    <tr>
                      <th className="p-3 text-center w-12">번호</th>
                      <th className="p-3 w-28">헌금자 이름</th>
                      <th className="p-3 w-24">헌금 구분</th>
                      <th className="p-3 w-32">헌금 금액</th>
                      <th className="p-3 w-28">수납 일자</th>
                      <th className="p-3">검증 피드백</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-900/40">
                    {validatedList.map((row, idx) => (
                      <tr 
                        key={idx}
                        className={`hover:bg-slate-900/10 transition-colors ${
                          row.isValid ? 'text-slate-300' : 'bg-red-500/[0.02] text-slate-450'
                        }`}
                      >
                        <td className="p-3 text-center text-slate-500 font-mono font-semibold">{idx + 1}</td>
                        <td className="p-3 font-semibold text-slate-200">
                          {row.member_name === '무명' ? (
                            <span className="text-slate-500 italic">무명 (비기명)</span>
                          ) : (
                            <span className="text-slate-100 font-bold">
                              {row.member_name} {row.data.member_id ? ' (교적 연계)' : ' (미등록)'}
                            </span>
                          )}
                        </td>
                        <td className="p-3 font-semibold">{row.data.offering_type}</td>
                        <td className="p-3 font-mono font-bold text-slate-350">
                          {row.data.amount ? `₩${Number(row.data.amount).toLocaleString()}원` : <span className="text-red-500 font-mono">누락</span>}
                        </td>
                        <td className="p-3 font-mono">{row.data.offering_date || '-'}</td>
                        <td className="p-3 font-semibold">
                          {row.isValid ? (
                            <span className="text-[9.5px] px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
                              ✓ 정상 및 전표 자동 분개 준비 완료
                            </span>
                          ) : (
                            <span className="text-[9.5px] px-2 py-0.5 rounded-full bg-red-500/10 border border-red-500/20 text-red-400 block w-fit">
                              ⚠️ {row.errorMsg}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {stats.invalid > 0 && (
                <div className="p-3 rounded-xl border border-amber-500/10 bg-amber-500/[0.02] text-[10px] text-amber-500 font-medium leading-relaxed">
                  ⚠️ <strong>주의</strong>: 형식 오류가 있는 헌금 내역 {stats.invalid}건은 저장 시 자동 배제되며, 정상적으로 유효성이 통과된 <strong>{stats.valid}건만 일괄 저장 및 전표가 자동 전기</strong>됩니다.
                </div>
              )}
            </div>

            <div className="flex justify-between gap-3 pt-4 border-t border-slate-900 items-center">
              <button
                type="button"
                onClick={() => setStep(1)}
                disabled={isSubmitting}
                className="px-5 py-2.5 rounded-xl border border-slate-900 text-slate-400 hover:text-slate-200 hover:bg-slate-900 font-medium text-xs disabled:opacity-40 transition cursor-pointer"
              >
                이전 단계로
              </button>
              
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={isSubmitting}
                  className="px-5 py-2.5 rounded-xl border border-slate-900 text-slate-500 hover:text-slate-300 font-medium text-xs disabled:opacity-40 transition cursor-pointer"
                >
                  닫기
                </button>
                <button
                  type="button"
                  onClick={handleImportSubmit}
                  disabled={isSubmitting || stats.valid === 0}
                  className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-emerald-500 text-slate-950 font-bold text-xs disabled:opacity-40 shadow-lg shadow-emerald-500/10 cursor-pointer transition transform hover:-translate-y-0.5 flex items-center gap-2"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin text-slate-950" />
                      헌금 대장 및 복식 분개 저장 중...
                    </>
                  ) : (
                    `정상 헌금 내역 일괄 가져오기 (${stats.valid}건)`
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
