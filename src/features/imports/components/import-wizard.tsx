'use client';

import React, { useState, useRef, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getImportMappings, bulkInsertMembers, bulkInsertOfferings } from '../actions/import-actions';
import { memberImportSchema, offeringImportSchema } from '../schemas/import-schema';
import { AgGridReact } from 'ag-grid-react';
import 'ag-grid-community/styles/ag-grid.css';
import 'ag-grid-community/styles/ag-theme-alpine.css';
import * as XLSX from 'xlsx';

type TargetType = 'members' | 'offerings';
type StepType = 'target-upload' | 'column-mapping' | 'preview-validate' | 'success';

interface FieldSpec {
  field: string;
  label: string;
  required: boolean;
  synonyms: string[];
}

export default function ImportWizard() {
  const queryClient = useQueryClient();
  const [step, setStep] = useState<StepType>('target-upload');
  const [target, setTarget] = useState<TargetType>('members');
  
  // 엑셀 파싱 원본 데이터
  const [fileName, setFileName] = useState('');
  const [headers, setHeaders] = useState<string[]>([]);
  const [sheetData, setSheetData] = useState<any[]>([]); // 1행(헤더) 제외한 데이터 리스트
  
  // 컬럼 매핑 정보 (expectedField -> excelColumnIndex)
  const [mappings, setMappings] = useState<Record<string, number>>({});
  
  // 검증 및 변환 완료된 미리보기 데이터
  const [gridData, setGridData] = useState<any[]>([]);
  const [importSummary, setImportSummary] = useState({ total: 0, valid: 0, invalid: 0 });
  const [isExecuting, setIsExecuting] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // 1. 매핑 참조 메타데이터 쿼리 로딩 (교인 리스트 & 수입 계정과목)
  const { data: mappingsMetadata, refetch: refetchMappings } = useQuery({
    queryKey: ['import-mappings-metadata'],
    queryFn: () => getImportMappings(),
    enabled: false, // 필요할 때만 수동 트리거
  });

  // 대상 필드 명세 선언
  const memberFields: FieldSpec[] = [
    { field: 'name', label: '성도명', required: true, synonyms: ['이름', '성명', '성도명', '교인명', 'name', 'Name'] },
    { field: 'birthdate', label: '생년월일', required: false, synonyms: ['생년월일', '생일', 'birthdate', 'birth'] },
    { field: 'phone', label: '연락처', required: false, synonyms: ['연락처', '휴대폰', '전화번호', '핸드폰', 'phone', 'Phone'] },
    { field: 'address', label: '주소', required: false, synonyms: ['주소', '거주지', 'address', 'Address'] },
    { field: 'position', label: '직분', required: false, synonyms: ['직분', '직책', 'position', 'Position'] },
    { field: 'role', label: '역할군', required: false, synonyms: ['역할', '역할군', '권한', 'role', 'Role'] },
    { field: 'donation_receipt_no', label: '기부금 번호', required: false, synonyms: ['기부금번호', '기부금고유번호', 'donation_receipt_no', 'donation_no'] },
    { field: 'status', label: '상태', required: false, synonyms: ['상태', '교적상태', 'status', 'Status'] },
    { field: 'registered_at', label: '등록일자', required: false, synonyms: ['등록일자', '가입일자', 'date', 'registered_at'] },
  ];

  const offeringFields: FieldSpec[] = [
    { field: 'offering_date', label: '헌금일자', required: true, synonyms: ['헌금일자', '일자', '날짜', 'date', 'offering_date'] },
    { field: 'offering_type', label: '헌금구분', required: true, synonyms: ['헌금구분', '구분', '종류', '헌금종류', 'type', 'offering_type'] },
    { field: 'amount', label: '헌금액(원)', required: true, synonyms: ['금액', '액수', '헌금액', 'amount', 'Amount'] },
    { field: 'is_anonymous', label: '무명 여부', required: false, synonyms: ['무명', '무명여부', '무명구분', 'is_anonymous', 'anonymous'] },
    { field: 'member_name', label: '성도명', required: false, synonyms: ['납부성도', '성도명', '이름', '납부자', 'member_name'] },
    { field: 'donation_receipt_no', label: '기부금 번호', required: false, synonyms: ['기부금번호', '영수증번호', 'donation_receipt_no'] },
    { field: 'memo', label: '적요/비고', required: false, synonyms: ['적요', '비고', '메모', 'memo', 'Memo'] },
  ];

  const currentFields = target === 'members' ? memberFields : offeringFields;

  // 2. 파일 로딩 및 SheetJS 파싱
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const data = evt.target?.result;
        const workbook = XLSX.read(data, { type: 'array' });
        const sheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];
        
        // 2차원 배열 형태로 시트 로드 [ [col1, col2], [val1, val2] ]
        const rawRows = XLSX.utils.sheet_to_json<any[]>(sheet, { header: 1, defval: '' });
        
        if (rawRows.length === 0) {
          alert('비어 있는 엑셀 시트입니다.');
          return;
        }

        const rawHeaders = rawRows[0].map(h => String(h || '').trim());
        const rawData = rawRows.slice(1).filter(row => row.some(cell => cell !== '')); // 완전히 비어있지 않은 행만 필터

        setHeaders(rawHeaders);
        setSheetData(rawData);

        // 컬럼명 유사어 사전을 기반으로 한 지능형 자동 매핑 알고리즘
        const initialMappings: Record<string, number> = {};
        currentFields.forEach((spec) => {
          // 유사어 중 매칭되는 가장 첫 컬럼 검색
          const matchedIdx = rawHeaders.findIndex(header => 
            spec.synonyms.some(syn => header.toLowerCase().includes(syn.toLowerCase()))
          );
          if (matchedIdx !== -1) {
            initialMappings[spec.field] = matchedIdx;
          } else if (spec.required) {
            initialMappings[spec.field] = -1; // 미지정 필수 마크
          }
        });

        setMappings(initialMappings);
        
        // 매핑 룩업 쿼리 수동 활성화
        refetchMappings();
        setStep('column-mapping');
      } catch (err: any) {
        alert('엑셀 파일을 파싱하는 데 실패했습니다: ' + err.message);
      }
    };
    reader.readAsArrayBuffer(file);
  };

  // 3. 컬럼 매핑 수동 조작
  const handleMappingChange = (field: string, colIdx: number) => {
    setMappings(prev => ({
      ...prev,
      [field]: colIdx
    }));
  };

  // 4. 유효성 검증 엔진 구동 및 미리보기 데이터 생성 (Zod 및 Supabase 데이터 크로스 레퍼런스 검사)
  const executeValidation = () => {
    // 필수 매핑 누락 여부 확인
    const missingFields = currentFields.filter(f => f.required && (mappings[f.field] === undefined || mappings[f.field] === -1));
    if (missingFields.length > 0) {
      alert(`필수 기입 필드 [${missingFields.map(f => f.label).join(', ')}]의 엑셀 컬럼 매핑이 미지정 상태입니다.`);
      return;
    }

    const parsedRows = sheetData.map((row, rIdx) => {
      const mappedRow: any = { _grid_id: `row-${rIdx}`, _errors: {}, _isValid: true };
      
      // (1) 엑셀의 열 데이터를 명세 필드로 복제 매핑
      currentFields.forEach(spec => {
        const colIdx = mappings[spec.field];
        let val = (colIdx !== undefined && colIdx !== -1) ? row[colIdx] : undefined;

        // 타입 정제
        if (val !== undefined && val !== null) {
          if (typeof val === 'string') val = val.trim();
          // 날짜 타입이 엑셀 숫자 포맷일 때 SheetJS 변환 보정
          if (spec.field.includes('date') || spec.field === 'birthdate' || spec.field === 'registered_at') {
            if (typeof val === 'number') {
              // 엑셀 날짜 코드를 JS Date 문자열로 보정
              const jsDate = new Date((val - 25569) * 86400 * 1000);
              val = jsDate.toISOString().substring(0, 10);
            }
          }
          if (spec.field === 'amount') {
            val = Number(val) || 0;
          }
          if (spec.field === 'is_anonymous') {
            if (typeof val === 'string') {
              val = ['y', 'yes', 'true', '1', '무명', '무'].includes(val.toLowerCase());
            } else {
              val = Boolean(val);
            }
          }
        }
        mappedRow[spec.field] = val !== undefined ? val : '';
      });

      // (2) 로우 데이터 유효성 검사 수행
      validateSingleRow(mappedRow);

      return mappedRow;
    });

    updateSummaryMetrics(parsedRows);
    setGridData(parsedRows);
    setStep('preview-validate');
  };

  // 단일 행 유효성 검증 함수 (AG Grid 인라인 편집 시 재호출될 수 있도록 격리)
  const validateSingleRow = (row: any) => {
    row._errors = {};
    row._isValid = true;

    // 1. Zod 기본 제약조건 검증
    const schema = target === 'members' ? memberImportSchema : offeringImportSchema;
    
    // Zod는 string number 구분이 엄격하므로 타입 캐스팅 보정
    const testData = { ...row };
    if (testData.amount !== undefined) testData.amount = Number(testData.amount) || 0;
    if (testData.is_anonymous !== undefined) testData.is_anonymous = Boolean(testData.is_anonymous);

    const result = schema.safeParse(testData);
    if (!result.success) {
      row._isValid = false;
      const flatErrors = result.error.flatten().fieldErrors;
      Object.entries(flatErrors).forEach(([field, msgs]) => {
        row._errors[field] = msgs?.[0] || '유효하지 않은 입력값';
      });
    }

    // 2. Supabase 크로스 레퍼런스 비즈니스 검증 (헌금 수납 전용)
    if (target === 'offerings' && mappingsMetadata) {
      // (A) 수입 계정과목 매칭 검증
      const offeringTypeStr = row.offering_type || '';
      const matchedAcc = mappingsMetadata.accounts.find(
        (acc: any) => acc.name.replace(/\s+/g, '') === offeringTypeStr.replace(/\s+/g, '') || acc.code === offeringTypeStr
      );

      if (matchedAcc) {
        row.account_id = matchedAcc.id; // 매핑된 계정 ID 바인딩
      } else if (offeringTypeStr) {
        row._isValid = false;
        row._errors['offering_type'] = '등록되지 않은 헌금 종류입니다. (예: 십일조, 감사헌금)';
      }

      // (B) 기명/무명에 따른 교인 등록 여부 대조 검증
      const isAnon = Boolean(row.is_anonymous);
      if (!isAnon) {
        const memberName = row.member_name || '';
        const receiptNo = row.donation_receipt_no || '';
        
        let matchedMember = null;
        if (receiptNo) {
          // 기부금 번호 우선 대조
          matchedMember = mappingsMetadata.members.find((m: any) => m.donation_receipt_no === receiptNo);
        }
        if (!matchedMember && memberName) {
          // 성도명 대조
          matchedMember = mappingsMetadata.members.find((m: any) => m.name === memberName);
        }

        if (matchedMember) {
          row.member_id = matchedMember.id; // 매핑된 교인 ID 바인딩
        } else {
          row._isValid = false;
          row._errors['member_name'] = '하늘빛교회 교적으로 조회되지 않는 성도명입니다. (오타 확인 필수)';
        }
      } else {
        row.member_id = null; // 무명은 null
      }
    }
  };

  const updateSummaryMetrics = (rows: any[]) => {
    const total = rows.length;
    const invalid = rows.filter(r => !r._isValid).length;
    const valid = total - invalid;
    setImportSummary({ total, valid, invalid });
  };

  // 5. AG Grid 인라인 셀 편집 핸들러 (사용자가 그리드 상에서 더블클릭하여 바로 교정 가능)
  const onCellValueChanged = (event: any) => {
    const updatedRow = { ...event.data };
    
    // 수정된 셀 값의 데이터 타입 보정
    if (event.colDef.field === 'amount') {
      updatedRow.amount = Number(event.newValue) || 0;
    }
    if (event.colDef.field === 'is_anonymous') {
      updatedRow.is_anonymous = ['true', 'y', 'yes', '1', 'true', true].includes(event.newValue);
    }

    // 밸리데이션 재평가
    validateSingleRow(updatedRow);

    // 전체 미리보기 데이터 상태 갱신
    const nextGridData = gridData.map(r => r._grid_id === updatedRow._grid_id ? updatedRow : r);
    setGridData(nextGridData);
    updateSummaryMetrics(nextGridData);

    // 그리드 행 갱신 지시
    event.api.applyTransaction({ update: [updatedRow] });
  };

  // 6. DB 전사적 일괄 삽입 실행 프로세스 (Server Action 호출)
  const handleBulkInsert = async () => {
    if (importSummary.invalid > 0) {
      alert('검증 오류가 발생한 셀이 존재합니다. 오류를 모두 교정한 후에 일괄 저장이 가능합니다.');
      return;
    }

    setIsExecuting(true);
    try {
      // 불필요한 메타 필드(_grid_id, _errors, _isValid)를 걸러내고 순수 데이터 행만 추출
      const cleanRows = gridData.map(row => {
        const clean: any = {};
        currentFields.forEach(f => {
          clean[f.field] = row[f.field];
        });
        // 헌금인 경우 내부 매핑 결과 필드 추가 바인딩
        if (target === 'offerings') {
          clean.account_id = row.account_id;
          clean.member_id = row.member_id;
          clean.is_anonymous = Boolean(row.is_anonymous);
        }
        return clean;
      });

      let res;
      if (target === 'members') {
        res = await bulkInsertMembers(cleanRows);
      } else {
        res = await bulkInsertOfferings(cleanRows);
      }

      if (res.success) {
        // 캐시 무효화
        queryClient.invalidateQueries({ queryKey: [target] });
        queryClient.invalidateQueries({ queryKey: ['finance'] });
        setStep('success');
      } else {
        alert(res.error || '대량 데이터 등록 중 에러가 발생했습니다.');
      }
    } catch (err: any) {
      alert('서버 처리 오류가 발생했습니다: ' + err.message);
    } finally {
      setIsExecuting(false);
    }
  };

  // AG Grid 컬럼 정의 동적 구성
  const getColumnDefs = () => {
    return currentFields.map(f => ({
      field: f.field,
      headerName: `${f.label}${f.required ? ' *' : ''}`,
      editable: true,
      flex: 1,
      minWidth: 140,
      // Zod/DB 유효성 위반 시 셀 스타일 빨간 테두리 링으로 하이라이트
      cellClassRules: {
        'bg-red-500/10 border border-red-500/40 text-red-300 font-semibold rounded-md': (params: any) => {
          return !!(params.data._errors && params.data._errors[f.field]);
        }
      },
      // 툴팁으로 구체적인 유효성 에러 메시지 바인딩
      tooltipValueGetter: (params: any) => {
        return params.data._errors && params.data._errors[f.field] ? `⚠️ ${params.data._errors[f.field]}` : null;
      }
    }));
  };

  return (
    <div className="space-y-8">
      {/* 진행 프로세스 시각화 인디케이터 */}
      <div className="flex justify-between items-center max-w-xl mx-auto border-b border-slate-900 pb-4">
        {[
          { key: 'target-upload', label: '1. 파일 올리기' },
          { key: 'column-mapping', label: '2. 열 매핑 매칭' },
          { key: 'preview-validate', label: '3. 검증 및 수정' },
          { key: 'success', label: '4. 완료' }
        ].map((item, idx) => (
          <div key={item.key} className="flex items-center gap-2">
            <span className={`h-6 w-6 rounded-full text-xs font-bold flex items-center justify-center border ${
              step === item.key 
                ? 'bg-amber-500 border-amber-500 text-slate-950 shadow-md' 
                : 'border-slate-800 text-slate-500'
            }`}>
              {idx + 1}
            </span>
            <span className={`text-xs font-bold ${step === item.key ? 'text-amber-500' : 'text-slate-500'}`}>
              {item.label}
            </span>
          </div>
        ))}
      </div>

      {/* STEP 1: 타겟 및 파일 업로드 */}
      {step === 'target-upload' && (
        <div className="max-w-2xl mx-auto p-6 md:p-8 rounded-2xl border border-slate-900 bg-slate-950/40 backdrop-blur-md space-y-8">
          <div className="space-y-2 text-center">
            <h2 className="text-xl font-bold text-slate-100">가져오기 대상 및 엑셀 파일 선택</h2>
            <p className="text-slate-400 text-xs">
              대량 기입할 데이터 대장 형식(교적 또는 헌금)을 고른 후, 엑셀(.xlsx) 또는 CSV 파일을 업로드해 주세요.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <button
              onClick={() => setTarget('members')}
              className={`p-5 rounded-2xl border transition-all text-center flex flex-col items-center gap-3 ${
                target === 'members'
                  ? 'bg-amber-500/10 border-amber-500 text-amber-500 shadow-md'
                  : 'bg-slate-900/30 border-slate-900 text-slate-400 hover:border-slate-800'
              }`}
            >
              <span className="text-3xl">👥</span>
              <div>
                <span className="font-bold text-sm block">교인 명부 일괄 임포트</span>
                <span className="text-[10px] text-slate-500">성도 교적 카드 벌크 삽입</span>
              </div>
            </button>

            <button
              onClick={() => setTarget('offerings')}
              className={`p-5 rounded-2xl border transition-all text-center flex flex-col items-center gap-3 ${
                target === 'offerings'
                  ? 'bg-amber-500/10 border-amber-500 text-amber-500 shadow-md'
                  : 'bg-slate-900/30 border-slate-900 text-slate-400 hover:border-slate-800'
              }`}
            >
              <span className="text-3xl">🪙</span>
              <div>
                <span className="font-bold text-sm block">헌금 수납 대장 일괄 임포트</span>
                <span className="text-[10px] text-slate-500">수납 내역 및 전표 자동 연동</span>
              </div>
            </button>
          </div>

          {/* 업로드 존 */}
          <div 
            onClick={() => fileInputRef.current?.click()}
            className="border-2 border-dashed border-slate-850 hover:border-amber-500 rounded-2xl p-12 text-center bg-slate-900/10 cursor-pointer transition-all duration-200"
          >
            <input
              type="file"
              accept=".xlsx, .xls, .csv"
              className="hidden"
              ref={fileInputRef}
              onChange={handleFileChange}
            />
            <span className="text-4xl block mb-4">📥</span>
            <span className="font-bold text-slate-200 block text-sm">마우스로 엑셀 파일을 여기에 끌어놓거나 클릭하세요</span>
            <span className="text-xs text-slate-500 mt-2 block">지원 포맷: Excel (.xlsx, .xls), CSV</span>
          </div>
        </div>
      )}

      {/* STEP 2: 컬럼 매핑 매칭 */}
      {step === 'column-mapping' && (
        <div className="max-w-3xl mx-auto p-6 md:p-8 rounded-2xl border border-slate-900 bg-slate-950/40 backdrop-blur-md space-y-6">
          <div className="flex justify-between items-center border-b border-slate-900 pb-4">
            <div>
              <h2 className="text-lg font-bold text-slate-100 flex items-center gap-2">
                <span>🪄</span> 엑셀 열 매핑 매칭 설정
              </h2>
              <p className="text-slate-400 text-xs mt-0.5">
                교회 ERP 데이터베이스 필드(좌측)에 해당되는 엑셀 시트의 열 이름(우측)을 선택해 맞추어 주세요.
              </p>
            </div>
            <span className="text-xs text-amber-500 font-bold bg-amber-500/5 px-2.5 py-1 rounded border border-amber-500/10">
              파일명: {fileName}
            </span>
          </div>

          <div className="space-y-3 max-h-[380px] overflow-y-auto pr-2">
            {currentFields.map((spec) => {
              const matchedVal = mappings[spec.field] !== undefined ? mappings[spec.field] : -1;
              return (
                <div key={spec.field} className="flex items-center justify-between p-3 rounded-xl border border-slate-900 bg-slate-950/20 gap-4">
                  <div className="w-1/2">
                    <span className="font-bold text-xs text-slate-200 flex items-center gap-1.5">
                      {spec.label}
                      {spec.required && <span className="text-amber-500 text-[10px]">* 필수</span>}
                    </span>
                    <span className="text-[10px] text-slate-500 block font-mono mt-0.5">({spec.field})</span>
                  </div>
                  
                  <div className="w-1/2">
                    <select
                      value={matchedVal}
                      onChange={(e) => handleMappingChange(spec.field, Number(e.target.value))}
                      className={`w-full px-3 py-2 rounded-lg bg-slate-900 border text-xs text-slate-300 focus:outline-none focus:ring-2 focus:ring-amber-500 ${
                        spec.required && matchedVal === -1 ? 'border-red-500/50 text-red-400' : 'border-slate-800'
                      }`}
                    >
                      <option value="-1">-- 매핑 안 함 / 데이터 없음 --</option>
                      {headers.map((h, hIdx) => (
                        <option key={hIdx} value={hIdx}>
                          [엑셀 {hIdx + 1}열] {h}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              );
            })}
          </div>

          {/* 컨트롤 하단 단추 */}
          <div className="flex justify-end gap-3 border-t border-slate-900 pt-5">
            <button
              onClick={() => setStep('target-upload')}
              className="px-5 py-2.5 rounded-lg border border-slate-800 text-slate-400 hover:text-slate-200 hover:bg-slate-900 text-sm font-medium transition"
            >
              이전 단계
            </button>
            <button
              onClick={executeValidation}
              className="px-6 py-2.5 rounded-lg bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-bold text-sm shadow-lg transition"
            >
              ⚙️ 검증 및 미리보기 생성
            </button>
          </div>
        </div>
      )}

      {/* STEP 3: 검증 오류 수정 및 미리보기 (AG Grid 탑재) */}
      {step === 'preview-validate' && (
        <div className="space-y-6">
          <div className="p-5 rounded-2xl bg-slate-900/50 border border-slate-800/80 backdrop-blur-md flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-6">
              <div>
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">총 가져올 데이터</span>
                <span className="text-base font-bold font-mono text-slate-100">{importSummary.total}행</span>
              </div>
              <div className="text-slate-700 text-xl font-thin">|</div>
              <div>
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">저장 가능 (정상)</span>
                <span className="text-base font-bold font-mono text-emerald-400">{importSummary.valid}행</span>
              </div>
              <div className="text-slate-700 text-xl font-thin">|</div>
              <div>
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">오류 조치 필요</span>
                <span className={`text-base font-bold font-mono ${importSummary.invalid === 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                  {importSummary.invalid}행
                </span>
              </div>
            </div>

            <div>
              {importSummary.invalid === 0 ? (
                <span className="px-3 py-1.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-xs font-bold flex items-center gap-1.5 animate-pulse">
                  <span className="h-2 w-2 rounded-full bg-emerald-400" />
                  모든 데이터 무결성 검증 통과! 일괄 저장 가능
                </span>
              ) : (
                <span className="px-3 py-1.5 rounded-full bg-red-500/10 text-red-400 border border-red-500/20 text-xs font-bold flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-red-400" />
                  셀 오류 빨간색 표시: 더블클릭하여 바로 수정 가능
                </span>
              )}
            </div>
          </div>

          {/* AG Grid 영역 */}
          <div className="rounded-2xl border border-slate-900 overflow-hidden shadow-2xl relative">
            <div className="ag-theme-alpine-dark w-full h-[450px]">
              <AgGridReact
                rowData={gridData}
                columnDefs={getColumnDefs()}
                suppressCopyRowsToClipboard={true}
                tooltipShowDelay={0}
                onCellValueChanged={onCellValueChanged}
                getRowId={(params: any) => params.data._grid_id}
              />
            </div>
          </div>

          {/* 컨트롤 하단 단추 */}
          <div className="flex justify-end gap-3 pt-4 border-t border-slate-900">
            <button
              onClick={() => setStep('column-mapping')}
              disabled={isExecuting}
              className="px-5 py-2.5 rounded-lg border border-slate-800 text-slate-400 hover:text-slate-200 hover:bg-slate-900 text-sm font-medium transition disabled:opacity-40"
            >
              이전 단계 (재매핑)
            </button>
            <button
              onClick={handleBulkInsert}
              disabled={isExecuting || importSummary.invalid > 0}
              className="px-6 py-2.5 rounded-lg bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-bold text-sm shadow-lg transition disabled:opacity-30 disabled:cursor-not-allowed flex items-center gap-2"
            >
              {isExecuting ? '서버에 삽입 중...' : '💾 검증 완료 데이터 일괄 저장'}
            </button>
          </div>
        </div>
      )}

      {/* STEP 4: 일괄 임포트 완료 */}
      {step === 'success' && (
        <div className="max-w-md mx-auto p-8 rounded-2xl border border-slate-900 bg-slate-950/40 backdrop-blur-md space-y-6 text-center">
          <span className="text-5xl block animate-bounce">🎉</span>
          <h2 className="text-xl font-bold text-slate-100">대량 데이터 임포트 완료!</h2>
          <p className="text-slate-400 text-xs md:text-sm leading-relaxed">
            엑셀 시트에서 정제하고 검증한 총 <strong className="text-emerald-400 font-mono">{importSummary.total}</strong>건의 {target === 'members' ? '교인 명적' : '헌금 수납 기록'}이 유실 없이 안전하게 하늘빛교회 통합 ERP 시스템의 PostgreSQL 회계 데이터베이스에 최종 기입되었습니다.
          </p>
          
          <div className="pt-4 flex justify-center gap-4">
            <button
              onClick={() => {
                setStep('target-upload');
                setFileName('');
                setSheetData([]);
                setGridData([]);
              }}
              className="px-5 py-2.5 rounded-lg border border-slate-800 text-slate-300 hover:text-slate-100 hover:bg-slate-900 text-xs font-semibold transition"
            >
              🔄 추가 파일 가져오기
            </button>
            
            <a
              href={target === 'members' ? '/members' : '/offerings'}
              className="px-6 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition"
            >
              📁 대장 리스트로 이동
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
