'use client';

import React, { useState, useMemo } from 'react';
import { X, Clipboard, ArrowRightLeft, FileSpreadsheet, CheckCircle2, AlertTriangle, Loader2 } from 'lucide-react';
import { expenseSchema, ExpenseFormValues } from '../schemas/expense-schema';
import { Account } from '../schemas/finance-single-schema';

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

interface ExpenseImportModalProps {
  accounts: Account[];
  onClose: () => void;
  onImportComplete: (data: ExpenseFormValues[]) => Promise<{ success: boolean; error?: string; count?: number }>;
}

const DB_FIELDS = [
  { key: 'description', label: '지출 적요 (내용 필수)', required: true },
  { key: 'account_id', label: '지출항목 (계정과목 코드/명)', required: true },
  { key: 'asset_account_id', label: '결제수단 (자산 코드/명)', required: false },
  { key: 'amount', label: '지출금액 (필수)', required: true },
  { key: 'transaction_date', label: '지출일자 (YYYY-MM-DD 필수)', required: true },
  { key: 'spender', label: '지출부서/지출자 (선택)', required: false },
];

export default function ExpenseImportModal({ accounts, onClose, onImportComplete }: ExpenseImportModalProps) {
  const [pasteData, setPasteData] = useState('');
  const [step, setStep] = useState<1 | 2>(1); // 1: 붙여넣기, 2: 컬럼 매핑 & 프리뷰
  const [excelHeaders, setExcelHeaders] = useState<string[]>([]);
  const [excelRows, setExcelRows] = useState<string[][]>([]);
  const [columnMap, setColumnMap] = useState<Record<number, string>>({}); // Excel Index -> DB Field Key
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  // 계정과목 필터링
  const expenseAccounts = useMemo(() => accounts.filter(a => a.type === 'expense'), [accounts]);
  const assetAccounts = useMemo(() => accounts.filter(a => a.type === 'asset'), [accounts]);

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
      if (['적요', '내용', '설명', '지출내용', '지출 내용', 'description', 'note', 'memo'].some(k => hClean.includes(k))) {
        initialMap[idx] = 'description';
      } else if (['항목', '계정', '지출항목', '계정과목', 'account', 'type'].some(k => hClean.includes(k))) {
        initialMap[idx] = 'account_id';
      } else if (['수단', '결제', '자산', '은행', '통장', '결제수단', '지출수단', 'asset', 'bank'].some(k => hClean.includes(k))) {
        initialMap[idx] = 'asset_account_id';
      } else if (['금액', '지출금액', '지출 금액', '돈', '비용', 'amount', 'value', 'price'].some(k => hClean.includes(k))) {
        initialMap[idx] = 'amount';
      } else if (['일자', '날짜', '지출일자', '지출일', '연월일', 'date', 'time'].some(k => hClean.includes(k))) {
        initialMap[idx] = 'transaction_date';
      } else if (['부서', '지출부서', '지출자', '담당자', 'Spender', 'user'].some(k => hClean.includes(k))) {
        initialMap[idx] = 'spender';
      } else {
        initialMap[idx] = '';
      }
    });

    setColumnMap(initialMap);
    setStep(2);
  };

  const mappedDataList = useMemo(() => {
    const hasDateColumn = Object.values(columnMap).includes('transaction_date');
    return excelRows.map((row) => {
      const entry: any = {};
      if (!hasDateColumn) {
        entry.transaction_date = new Date().toISOString().substring(0, 10);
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

      // 날짜 포맷 정규화
      if (entry.transaction_date) {
        const norm = normalizeDateString(entry.transaction_date);
        if (norm) {
          entry.transaction_date = norm;
        }
      }

      // 지출 항목명 -> 지출 항목 ID 매칭 (코드 매치 우선, 그 다음 지식 매치)
      if (entry.account_id) {
        const val = String(entry.account_id).trim().toLowerCase().replace(/\s+/g, '');
        
        // 1. 데이터베이스에 등록된 계정 중 정확한 코드 또는 이름 매칭 우선 적용 (동적 추가 계정 완벽 연동)
        const exactMatch = expenseAccounts.find(a => 
          a.id === val || 
          a.name.toLowerCase().replace(/\s+/g, '') === val
        );

        if (exactMatch) {
          entry.account_id = exactMatch.id;
        } else {
          // 2. 정확히 부합하는 기존 계정이 없을 경우, 사전 정의된 동의어 및 축약어 매핑 시도
          let mappedId: string | undefined;
          if (['예배', '예배선교'].some(s => val.includes(s))) {
            mappedId = '501'; // 예배비
          } else if (['선교'].some(s => val.includes(s))) {
            mappedId = '507'; // 선교비
          } else if (['상회'].some(s => val.includes(s))) {
            mappedId = '506'; // 상회비
          } else if (['사례'].some(s => val.includes(s))) {
            mappedId = '508'; // 사례비
          } else if (['공과금', '세금', '전기세', '수도세', '공과'].some(s => val.includes(s))) {
            mappedId = '502'; // 공과금
          } else if (['사무'].some(s => val.includes(s))) {
            mappedId = '505'; // 사무비
          } else if (['임대료', '임대', '월세'].some(s => val.includes(s))) {
            mappedId = '509'; // 임대료
          } else if (['비품', '비품비', '소모품', '다이소'].some(s => val.includes(s))) {
            mappedId = '510'; // 비품비
          } else if (['차량', '주유', '차량관리', '스타렉스', '주유비', '기름'].some(s => val.includes(s))) {
            mappedId = '511'; // 차량관리
          } else if (['교육', '교육부', '활동비', '교육부활동', '유치', '아동', '학생', '청년'].some(s => val.includes(s))) {
            mappedId = '503'; // 교육활동
          } else if (['세미나', '훈련'].some(s => val.includes(s))) {
            mappedId = '512'; // 세미나
          } else if (['구제', '사회복지', '구제비', '복지비'].some(s => val.includes(s))) {
            mappedId = '504'; // 구제비
          } else if (['봉사', '봉사비'].some(s => val.includes(s))) {
            mappedId = '513'; // 봉사비
          }

          if (mappedId) {
            entry.account_id = mappedId;
          } else {
            // 3. 사전에도 없을 경우 부분 매칭 시도
            const fuzzyMatch = expenseAccounts.find(a => 
              a.name.toLowerCase().replace(/\s+/g, '').includes(val) || 
              val.includes(a.name.toLowerCase().replace(/\s+/g, ''))
            );
            entry.account_id = fuzzyMatch ? fuzzyMatch.id : entry.account_id;
          }
        }
      }

      // 결제 수단 -> 자산 계정 ID 매칭
      if (entry.asset_account_id) {
        const val = String(entry.asset_account_id).trim().toLowerCase().replace(/\s+/g, '');
        const matched = assetAccounts.find(a => 
          a.id === val || 
          a.name.toLowerCase().replace(/\s+/g, '').includes(val) || 
          val.includes(a.name.toLowerCase().replace(/\s+/g, ''))
        );
        entry.asset_account_id = matched ? matched.id : '103'; // 매치 안되면 보통예금 폴백
      } else {
        entry.asset_account_id = '103'; // 디폴트 보통예금
      }

      return entry;
    });
  }, [excelRows, columnMap, expenseAccounts, assetAccounts]);

  const validatedList = useMemo(() => {
    return mappedDataList.map((item) => {
      const validated = expenseSchema.safeParse(item);
      
      const accObj = expenseAccounts.find(a => a.id === item.account_id);
      const assetObj = assetAccounts.find(a => a.id === item.asset_account_id);

      if (validated.success && accObj && assetObj) {
        return {
          data: validated.data,
          isValid: true,
          errorMsg: null,
          account_name: accObj.name,
          asset_account_name: assetObj.name,
        };
      } else {
        let errorMsg = '';
        if (validated.success) {
          if (!accObj) {
            errorMsg = `계정과목 매칭 실패: '${item.account_id}'은(는) 등록되지 않은 항목명입니다.`;
          } else if (!assetObj) {
            errorMsg = `결제수단 매칭 실패: '${item.asset_account_id}'은(는) 등록되지 않은 자산입니다.`;
          }
        } else {
          const flatErrors: any = validated.error.flatten().fieldErrors;
          const firstField = Object.keys(flatErrors)[0];
          errorMsg = firstField 
            ? `${firstField}: ${flatErrors[firstField]?.[0] || '형식 오류'}` 
            : '유효성 검증 실패';
        }
        return {
          data: item,
          isValid: false,
          errorMsg,
          account_name: accObj ? accObj.name : item.account_id || '미확인 계정',
          asset_account_name: assetObj ? assetObj.name : item.asset_account_id || '보통예금',
        };
      }
    });
  }, [mappedDataList, expenseAccounts, assetAccounts]);

  const stats = useMemo(() => {
    const total = validatedList.length;
    const valid = validatedList.filter(v => v.isValid).length;
    const invalid = total - valid;
    return { total, valid, invalid };
  }, [validatedList]);

  const handleImportSubmit = async () => {
    const validExpenses = validatedList
      .filter(v => v.isValid)
      .map(v => v.data as ExpenseFormValues);

    if (validExpenses.length === 0) {
      setSubmitError('일괄 저장할 수 있는 유효한 지출 데이터가 없습니다. 형식과 매핑을 검토해 주세요.');
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);
    try {
      const res = await onImportComplete(validExpenses);
      if (res.success) {
        onClose();
      } else {
        setSubmitError(res.error || '지출 전표 벌크 적재 중 오류가 발생했습니다.');
      }
    } catch (e) {
      setSubmitError('서버 통신 중 오류가 발생했습니다.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-fade-in">
      <div 
        onClick={onClose}
        className="absolute inset-0 bg-slate-950/75 backdrop-blur-md" 
      />

      <div className="relative w-full max-w-4xl rounded-3xl border border-slate-900 bg-slate-950 p-6 md:p-8 shadow-2xl flex flex-col max-h-[85vh] overflow-hidden z-10">
        
        <div className="flex justify-between items-center border-b border-slate-900 pb-4 mb-6">
          <div className="flex items-center gap-3">
            <span className="h-10 w-10 rounded-xl bg-red-500/10 text-red-400 border border-red-500/20 flex items-center justify-center text-xl shadow-lg">
              💳
            </span>
            <div>
              <h3 className="text-base md:text-lg font-bold text-slate-100 flex items-center gap-2">
                지출 전표 대장 Excel 일괄 가져오기
              </h3>
              <span className="text-[10px] text-slate-400 block tracking-wider mt-0.5">
                Excel이나 Google Sheets에서 지출 결의서 목록을 복사해와 계정 연계 후 일괄 장부에 적재합니다.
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
                  ? 'border-dashed border-red-500 bg-red-500/[0.02] scale-[1.01]' 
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
                  지출 항목명(예: &apos;선교비&apos; &rarr; &apos;501 예배선교비&apos;)과 결제 수단(예: &apos;보통예금&apos; &rarr; &apos;103&apos;)을 지능적으로 대칭 연계하며, 결제 수단이 빈칸인 경우 <strong>보통예금(103)</strong>으로 자동 처리됩니다.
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
                placeholder="적요, 지출항목, 결제수단, 지출금액, 지출일자, 지출부서 구조를 복사해서 넣어주세요..."
                className="w-full flex-1 p-4 rounded-2xl bg-slate-900 border border-slate-850 text-slate-100 placeholder-slate-600 focus:outline-none focus:ring-2 focus:ring-red-500 transition-all font-mono text-xs leading-relaxed resize-none"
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
                className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-red-500 to-red-650 hover:from-red-400 hover:to-red-500 text-slate-100 font-bold text-xs disabled:opacity-40 shadow-lg shadow-red-500/10 cursor-pointer transition transform hover:-translate-y-0.5"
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
                <ArrowRightLeft className="h-4 w-4 text-red-400" />
                1단계: 엑셀 열 머리글과 DB 지출 필드 매칭 조율
              </h4>
              
              <div className="grid grid-cols-2 md:grid-cols-6 gap-2 max-h-[140px] overflow-y-auto pr-1">
                {excelHeaders.map((header, idx) => (
                  <div key={idx} className="p-2 rounded-lg bg-slate-900 border border-slate-850 space-y-1.5">
                    <span className="text-[9px] font-bold text-red-400 truncate block font-mono" title={header}>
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
                      className="w-full px-2 py-1 rounded bg-slate-950 border border-slate-800 text-[10px] text-slate-300 focus:outline-none focus:ring-1 focus:ring-red-500 cursor-pointer"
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
                  🔍 2단계: 실시간 지출/복식부기 Zod 검증 결과 프리뷰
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
                      <th className="p-3 w-32">지출 적요 (내용)</th>
                      <th className="p-3 w-28">지출 항목</th>
                      <th className="p-3 w-24">결제 수단</th>
                      <th className="p-3 w-24">지출 금액</th>
                      <th className="p-3 w-24">지출 일자</th>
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
                          {row.data.description || <span className="text-red-500 font-bold">누락</span>}
                          {row.data.spender && (
                            <span className="block text-[9px] text-slate-450 mt-0.5">지출부서: {row.data.spender}</span>
                          )}
                        </td>
                        <td className="p-3 font-semibold text-slate-300">
                          {row.account_name || <span className="text-red-500">지정 오류</span>}
                        </td>
                        <td className="p-3 font-semibold text-slate-400">
                          {row.asset_account_name}
                        </td>
                        <td className="p-3 font-mono font-bold text-slate-100">
                          {row.data.amount ? `₩${Number(row.data.amount).toLocaleString()}원` : <span className="text-red-500 font-mono">누락</span>}
                        </td>
                        <td className="p-3 font-mono text-slate-400">{row.data.transaction_date || '-'}</td>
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
                  ⚠️ <strong>주의</strong>: 형식 오류가 있는 지출 내역 {stats.invalid}건은 저장 시 자동 배제되며, 정상적으로 유효성이 통과된 <strong>{stats.valid}건만 일괄 저장 및 전표가 자동 전기</strong>됩니다.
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
                      지출 대장 및 복식 분개 저장 중...
                    </>
                  ) : (
                    `정상 지출 내역 일괄 가져오기 (${stats.valid}건)`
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
