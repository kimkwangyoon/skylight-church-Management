'use client';

import React, { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { usePathname } from 'next/navigation';
import { getChurchInfo } from '@/features/settings/actions/settings-actions';
import { getAccounts, createExpense } from '@/features/finance/actions/finance-actions';
import { Account } from '@/features/finance/schemas/finance-single-schema';

export default function MobileUploadPage() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pathname = usePathname();

  const { data: churchInfo } = useQuery({
    queryKey: ['church-info'],
    queryFn: () => getChurchInfo()
  });
  
  // 모드 설정: 'ocr' (영수증 촬영) | 'manual' (직접 입력)
  const [entryMode, setEntryMode] = useState<'ocr' | 'manual'>('ocr');
  
  // 저장 목적지 설정: 'direct' (지출대장 즉시 저장) | 'pairing' (PC 화면 전송)
  const [saveMode, setSaveMode] = useState<'direct' | 'pairing'>('direct');

  // DB에서 로드한 계정과목 리스트
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loadingAccounts, setLoadingAccounts] = useState(true);

  // 현재 선택된 계정과목
  const [selectedExpenseAccount, setSelectedExpenseAccount] = useState<string>('');
  const [selectedAssetAccount, setSelectedAssetAccount] = useState<string>('');
  
  // UI 단계: 'capture' | 'parsing' | 'review' | 'success' | 'error'
  const [step, setStep] = useState<'capture' | 'parsing' | 'review' | 'success' | 'error'>('capture');
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [isMobileDevice, setIsMobileDevice] = useState(true);
  const [focusedField, setFocusedField] = useState<string | null>(null);
  
  // 디버깅용 온스크린 로그 상태
  const [debugLogs, setDebugLogs] = useState<string[]>([]);
  const addLog = (msg: string) => {
    console.log(`[Mobile Log] ${msg}`);
    setDebugLogs(prev => [...prev.slice(-15), `${new Date().toLocaleTimeString()}: ${msg}`]);
  };
  
  // 입력 폼 상태
  const [formData, setFormData] = useState({
    description: '',
    amount: 0,
    transaction_date: '',
    spender: '',
    isSimulated: true
  });
  const [errorMsg, setErrorMsg] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // 계정과목 로드
  useEffect(() => {
    async function load() {
      try {
        addLog('[계정 로드] DB 조회 중...');
        const data = await getAccounts();
        setAccounts(data);
        
        // 기본값 자동 설정 (교육부활동비 503, 보통예금 103 우선 매칭)
        const defaultExp = data.find(a => a.type === 'expense' && a.id === '503')?.id || 
                           data.find(a => a.type === 'expense')?.id || '';
        const defaultAsset = data.find(a => a.type === 'asset' && a.id === '103')?.id || 
                             data.find(a => a.type === 'asset')?.id || '';
        setSelectedExpenseAccount(defaultExp);
        setSelectedAssetAccount(defaultAsset);
        addLog(`[계정 로드 완료] 총 ${data.length}개 계정 과목`);
      } catch (e: any) {
        console.error(e);
        addLog(`[계정 로드 실패] ${e.message || e}`);
      } finally {
        setLoadingAccounts(false);
      }
    }
    load();
    setFormData(prev => ({
      ...prev,
      transaction_date: new Date().toLocaleDateString('sv-SE') // KST YYYY-MM-DD
    }));
  }, []);

  // 모바일 디바이스 감지
  useEffect(() => {
    const userAgent = navigator.userAgent.toLowerCase();
    const isMobile = /iphone|ipad|ipod|android|blackberry|mini|windows\sphone|iemobile/i.test(userAgent);
    setIsMobileDevice(isMobile);
    addLog(`[장치 감지] 모바일 기기 여부: ${isMobile ? '예' : '아니오'}`);
  }, []);

  // 키워드 기반 자동 계정과목 매핑 함수
  const autoSelectCategory = (text: string, currentAccounts: Account[]): string => {
    const cleanText = text.toLowerCase();
    const mappings = [
      { accountId: '501', keywords: ["선교", "예배", "주일", "성가대", "찬양", "주보", "헌화", "기도", "성경", "강단"] },
      { accountId: '502', keywords: ["전기", "수도", "가스", "월세", "수리", "공사", "정수기", "인터넷", "복사기", "전화", "유지", "보수", "소모품", "인쇄", "용지", "청소", "주차", "임대", "정비"] },
      { accountId: '503', keywords: ["교육", "학생", "초등", "중등", "고등", "청년", "교재", "간식", "학용품", "도서", "마트", "식사", "식당", "커피", "음료", "김밥", "과자", "음식", "치킨", "피자", "빵", "카페", "편의점", "홈플러스", "이마트", "다이소", "음료수"] },
      { accountId: '504', keywords: ["구제", "선행", "복지", "기부", "돕기", "장학", "이웃", "경조", "위문", "선물", "화환", "조화", "축의금", "위로금"] }
    ];

    for (const map of mappings) {
      if (map.keywords.some(keyword => cleanText.includes(keyword))) {
        if (currentAccounts.some(acc => acc.id === map.accountId)) {
          return map.accountId;
        }
      }
    }
    return '';
  };

  // 클라이언트 사이드 이미지 압축
  const compressImage = (file: File, maxWidth = 1024, maxHeight = 1024, quality = 0.7): Promise<string> => {
    return new Promise((resolve, reject) => {
      addLog(`[압축 시작] Object URL 생성 중...`);
      const objectUrl = URL.createObjectURL(file);
      const img = new Image();
      
      const timeoutId = setTimeout(() => {
        URL.revokeObjectURL(objectUrl);
        addLog(`[압축 실패] 5초 타임아웃 발생`);
        reject(new Error('이미지 압축 처리 시간 초과 (5초)'));
      }, 5000);

      img.onload = () => {
        clearTimeout(timeoutId);
        addLog(`[압축] 이미지 객체 로드 완료 (${img.width}x${img.height})`);
        try {
          const canvas = document.createElement('canvas');
          let width = img.width;
          let height = img.height;

          if (width === 0 || height === 0) {
            URL.revokeObjectURL(objectUrl);
            reject(new Error('이미지 규격이 올바르지 않습니다.'));
            return;
          }

          if (width > height) {
            if (width > maxWidth) {
              height = Math.round((height * maxWidth) / width);
              width = maxWidth;
            }
          } else {
            if (height > maxHeight) {
              width = Math.round((width * maxHeight) / height);
              height = maxHeight;
            }
          }

          canvas.width = width;
          canvas.height = height;

          const ctx = canvas.getContext('2d');
          if (!ctx) {
            URL.revokeObjectURL(objectUrl);
            reject(new Error('Canvas 2D context를 생성하지 못했습니다.'));
            return;
          }

          addLog(`[압축] 캔버스 드로잉 및 JPEG 압축 중...`);
          ctx.drawImage(img, 0, 0, width, height);
          const compressedBase64 = canvas.toDataURL('image/jpeg', quality);
          URL.revokeObjectURL(objectUrl);
          resolve(compressedBase64);
        } catch (e: any) {
          URL.revokeObjectURL(objectUrl);
          reject(e);
        }
      };

      img.onerror = () => {
        clearTimeout(timeoutId);
        URL.revokeObjectURL(objectUrl);
        reject(new Error('이미지 객체 디코딩에 실패했습니다.'));
      };

      img.src = objectUrl;
    });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      processFile(e.target.files[0]);
    }
  };

  const processFile = async (file: File) => {
    setStep('parsing');
    setErrorMsg('');
    addLog(`[OCR 시작] 파일 인식됨: ${file.name}`);
    
    let base64ToSubmit = '';
    try {
      base64ToSubmit = await compressImage(file);
    } catch (compressErr: any) {
      addLog(`[압축 Fallback] 원본 이미지 전송 시도: ${compressErr.message || compressErr}`);
      try {
        base64ToSubmit = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.readAsDataURL(file);
          reader.onload = (e) => resolve(e.target?.result as string);
          reader.onerror = () => reject(new Error('원본 파일 로드 실패'));
        });
      } catch (fallbackErr: any) {
        setErrorMsg('이미지 파일을 읽을 수 없습니다: ' + fallbackErr.message);
        setStep('error');
        return;
      }
    }

    setImagePreview(base64ToSubmit);

    try {
      addLog(`[OCR API] /api/parse-receipt 호출 중...`);
      const response = await fetch('/api/parse-receipt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ base64Image: base64ToSubmit, fileName: file.name })
      });

      if (!response.ok) {
        throw new Error(`서버 응답 오류 (${response.status})`);
      }

      const res = await response.json();
      addLog(`[OCR 완료] success: ${res.success}`);
      
      if (res.success && res.data) {
        const desc = res.data.description || '';
        const amt = res.data.amount || 0;
        const txDate = res.data.transaction_date || new Date().toLocaleDateString('sv-SE');
        const spnd = res.data.spender || '';

        // 지출 키워드 기반 카테고리 자동 판단
        const matchedCategory = autoSelectCategory(desc, accounts);
        if (matchedCategory) {
          setSelectedExpenseAccount(matchedCategory);
          addLog(`[자동 분류] 키워드 매칭 성공 ➡️ [${matchedCategory}]`);
        }

        setFormData({
          description: desc,
          amount: amt,
          transaction_date: txDate,
          spender: spnd,
          isSimulated: res.isSimulated
        });
        setStep('review');
      } else {
        setErrorMsg('영수증 이미지에서 데이터를 추출하지 못했습니다.');
        setStep('error');
      }
    } catch (err: any) {
      addLog(`[OCR 에러] ${err.message || err}`);
      setErrorMsg(`영수증 판독 중 오류가 발생했습니다.\n상세: ${err.message || err}`);
      setStep('error');
    }
  };

  const handleInputChange = (field: string, val: string | number) => {
    setFormData(prev => ({ ...prev, [field]: val }));
  };

  // 가상 숫자 키패드 처리 함수
  const handleKeypadPress = (key: string) => {
    setFormData(prev => {
      let currentAmount = prev.amount;
      if (key === 'C') {
        currentAmount = 0;
      } else if (key === 'back') {
        currentAmount = Math.floor(currentAmount / 10);
      } else {
        const digit = Number(key);
        if (currentAmount === 0) {
          currentAmount = digit;
        } else {
          // 최대 10억 미만 제약
          const nextAmount = currentAmount * 10 + digit;
          if (nextAmount < 1000000000) {
            currentAmount = nextAmount;
          }
        }
      }
      return { ...prev, amount: currentAmount };
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.description || formData.description.trim().length < 2) {
      alert('지출 적요(내용)를 2글자 이상 입력해 주세요.');
      return;
    }
    if (formData.amount <= 0) {
      alert('지출 금액을 1원 이상 입력해 주세요.');
      return;
    }
    if (!formData.transaction_date) {
      alert('지출 일자를 선택해 주세요.');
      return;
    }
    if (!selectedExpenseAccount) {
      alert('지출 계정과목을 선택해 주세요.');
      return;
    }
    if (!selectedAssetAccount) {
      alert('결제 수단을 선택해 주세요.');
      return;
    }

    setIsSaving(true);
    addLog(`[지출 저장] 시작: ${saveMode === 'direct' ? 'DB 직접 저장' : 'PC 페어링'}`);
    
    try {
      if (saveMode === 'direct') {
        // DB 직접 저장 Action
        const result = await createExpense({
          description: formData.description,
          account_id: selectedExpenseAccount,
          asset_account_id: selectedAssetAccount,
          amount: formData.amount,
          transaction_date: formData.transaction_date
        });

        addLog(`[DB 직접 저장 결과] success: ${result.success}`);
        if (result.success) {
          setStep('success');
        } else {
          alert(result.error || 'DB 저장에 실패했습니다.');
        }
      } else {
        // PC 화면 연동 저장 API
        const response = await fetch('/api/save-receipt', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            description: formData.description,
            amount: formData.amount,
            transaction_date: formData.transaction_date,
            spender: formData.spender || '모바일',
            isSimulated: formData.isSimulated
          })
        });

        if (!response.ok) {
          throw new Error(`서버 응답 오류 (상태코드: ${response.status})`);
        }

        const res = await response.json();
        addLog(`[PC 전송 결과] success: ${res.success}`);
        if (res.success) {
          setStep('success');
        } else {
          alert(res.error || 'PC 전송에 실패했습니다.');
        }
      }
    } catch (err: any) {
      addLog(`[저장 실패] ${err.message || err}`);
      alert('지출 등록 중 에러가 발생했습니다: ' + (err.message || err));
    } finally {
      setIsSaving(false);
    }
  };

  const resetAll = () => {
    setImagePreview(null);
    setFormData({
      description: '',
      amount: 0,
      transaction_date: new Date().toLocaleDateString('sv-SE'),
      spender: '',
      isSimulated: true
    });
    
    const defaultExp = accounts.find(a => a.type === 'expense' && a.id === '503')?.id || 
                       accounts.find(a => a.type === 'expense')?.id || '';
    const defaultAsset = accounts.find(a => a.type === 'asset' && a.id === '103')?.id || 
                         accounts.find(a => a.type === 'asset')?.id || '';
    setSelectedExpenseAccount(defaultExp);
    setSelectedAssetAccount(defaultAsset);
    
    setStep('capture');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const triggerCamera = () => {
    if (fileInputRef.current) {
      fileInputRef.current.click();
    }
  };

  // 포커싱 여부에 따른 컴포넌트 불투명도 조절
  const getFieldOpacity = (fieldName: string) => {
    if (focusedField && focusedField !== fieldName) {
      return 'opacity-30 blur-[0.5px] transition-all duration-300';
    }
    return 'opacity-100 transition-all duration-300';
  };

  // 포커싱 여부에 따른 인풋 클래스 바인딩
  const getFieldClass = (fieldName: string) => {
    const isFocused = focusedField === fieldName;
    const base = "w-full px-4 py-3.5 rounded-xl bg-slate-900/60 border text-slate-100 text-sm transition-all duration-300 focus:outline-none";
    if (isFocused) {
      return `${base} border-amber-500/80 ring-2 ring-amber-500/20 shadow-[0_0_15px_rgba(245,158,11,0.15)] bg-slate-900`;
    }
    return `${base} border-slate-800/80 hover:border-slate-700 bg-slate-900/40`;
  };

  // 1. 카메라 대기 뷰
  const renderCaptureView = () => (
    <div className="space-y-8 text-center py-10 animate-fade-in">
      <div className="relative mx-auto w-40 h-40 rounded-[2.5rem] bg-gradient-to-tr from-slate-900 to-slate-900/40 border border-slate-800 flex items-center justify-center shadow-2xl overflow-hidden group">
        <div className="absolute inset-0 bg-gradient-to-tr from-amber-500/10 to-transparent opacity-0 group-hover:opacity-100 transition duration-300" />
        <span className="text-7xl group-hover:scale-110 transition duration-500 transform">🧾</span>
      </div>

      <div className="space-y-3 max-w-xs mx-auto">
        <h3 className="text-lg font-black text-slate-100 tracking-tight">영수증 카메라 자동인식</h3>
        <p className="text-xs text-slate-400 leading-relaxed">
          스마트폰 카메라로 실물 영수증을 촬영하세요.<br />
          AI가 날짜, 적요, 금액을 자동으로 채워줍니다.
        </p>
      </div>

      <div className="pt-4 max-w-xs mx-auto">
        <button
          onClick={triggerCamera}
          className="w-full py-4 rounded-2xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-black text-sm shadow-xl shadow-amber-500/20 flex items-center justify-center gap-2 transition transform active:scale-95 select-none"
        >
          📸 영수증 촬영하기
        </button>
      </div>
    </div>
  );

  // 2. OCR 인식 중 뷰
  const renderParsingView = () => (
    <div className="space-y-10 text-center py-12 animate-fade-in">
      <div className="relative mx-auto w-52 h-52 rounded-2xl overflow-hidden border border-slate-800/80 bg-slate-900/60 shadow-2xl flex items-center justify-center">
        {imagePreview && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={imagePreview}
            alt="Receipt Preview"
            className="w-full h-full object-contain p-2"
          />
        )}
        <div className="absolute inset-0 bg-amber-500/5" />
        <div className="scanner-line absolute left-0 w-full h-[3px] bg-gradient-to-r from-transparent via-amber-500 to-transparent shadow-[0_0_15px_#f59e0b] pointer-events-none" />
        <div className="absolute inset-0 bg-slate-950/70 flex items-center justify-center">
          <div className="flex flex-col items-center gap-3">
            <span className="inline-block animate-spin text-amber-500 text-3xl">🔄</span>
            <span className="text-[10px] text-amber-400 font-bold uppercase tracking-wider animate-pulse">Scanning...</span>
          </div>
        </div>
      </div>

      <div className="space-y-2 max-w-xs mx-auto">
        <h4 className="text-sm font-black text-amber-500">영수증 데이터 분석 중</h4>
        <p className="text-xs text-slate-400 leading-relaxed">
          AI 모델이 금액, 거래일자, 사용처 내역을 매핑 분석하고 있습니다. 잠시만 기다려 주세요.
        </p>
      </div>
    </div>
  );

  // 3. 지출 기입 폼 뷰 (Manual Mode 및 OCR Review 공용)
  const renderFormView = () => {
    const expenseAccounts = accounts.filter(a => a.type === 'expense');
    const assetAccounts = accounts.filter(a => a.type === 'asset');

    return (
      <form onSubmit={handleSave} className="space-y-6 animate-fade-in pb-10">
        
        {/* OCR 시뮬레이션 모드 경고창 */}
        {entryMode === 'ocr' && formData.isSimulated && (
          <div className="p-3.5 rounded-xl border border-blue-500/20 bg-blue-500/5 text-[11px] text-blue-400/90 leading-relaxed flex gap-2.5 items-start">
            <span className="text-sm">💡</span>
            <div>
              <p className="font-bold mb-0.5">시뮬레이션 데이터 안내</p>
              PC의 API Key 미설정으로 미리 지정된 데모용 영수증 정보가 로드되었습니다. 아래 내용을 알맞게 수정하여 즉시 등록하거나 PC로 전송할 수 있습니다.
            </div>
          </div>
        )}

        {/* 🗂️ 저장 위치 설정 */}
        <div className={`space-y-2 ${getFieldOpacity('save_mode')}`}>
          <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">저장 위치</label>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setSaveMode('direct')}
              className={`p-3 rounded-2xl border transition-all duration-300 text-center flex flex-col items-center justify-center gap-1 active:scale-95 ${
                saveMode === 'direct'
                  ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-400 shadow-[0_0_12px_rgba(16,185,129,0.1)]'
                  : 'bg-slate-900/40 border-slate-800/80 text-slate-400'
              }`}
            >
              <span className="text-lg mb-0.5">💾</span>
              <span className="text-xs font-bold">지출 대장에 즉시 저장</span>
              <span className="text-[9px] opacity-75 mt-0.5">PC 연결 없이 즉시 기록</span>
            </button>
            <button
              type="button"
              onClick={() => setSaveMode('pairing')}
              className={`p-3 rounded-2xl border transition-all duration-300 text-center flex flex-col items-center justify-center gap-1 active:scale-95 ${
                saveMode === 'pairing'
                  ? 'bg-blue-500/10 border-blue-500/40 text-blue-400 shadow-[0_0_12px_rgba(59,130,246,0.1)]'
                  : 'bg-slate-900/40 border-slate-800/80 text-slate-400'
              }`}
            >
              <span className="text-lg mb-0.5">✈️</span>
              <span className="text-xs font-bold">임시 저장 후 PC 전송</span>
              <span className="text-[9px] opacity-75 mt-0.5">PC 화면 폼과 실시간 연동</span>
            </button>
          </div>
        </div>

        {/* 💰 금액 입력 섹션 (가상 키패드 전용) */}
        <div className={`text-center py-5 rounded-2xl bg-slate-900/30 border border-slate-900/80 px-5 relative ${getFieldOpacity('amount')}`}>
          <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2">지출 금액</label>
          <div className="relative inline-flex items-center justify-center">
            <span className="text-2xl font-bold text-slate-400 mr-1.5 font-mono">₩</span>
            <input
              type="text"
              inputMode="none" // OS 키패드 완전 차단
              value={formData.amount === 0 ? '' : formData.amount}
              onChange={(e) => handleInputChange('amount', Number(e.target.value))}
              onFocus={() => {
                setFocusedField('amount');
              }}
              className={`bg-transparent text-4xl font-black text-amber-400 font-mono text-center focus:outline-none border-b w-48 transition-all duration-200 ${
                focusedField === 'amount' ? 'border-amber-500/80 scale-105' : 'border-transparent'
              }`}
              placeholder="0"
              readOnly
            />
          </div>
          <p className="text-[11px] text-slate-400 mt-2.5 font-medium">
            {formData.amount > 0 ? `${formData.amount.toLocaleString()} 원` : '금액을 입력해 주세요'}
          </p>
        </div>

        {/* 📝 지출 적요 */}
        <div className={`space-y-1.5 ${getFieldOpacity('description')}`}>
          <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">지출 적요 (내용)</label>
          <input
            type="text"
            value={formData.description}
            onChange={(e) => handleInputChange('description', e.target.value)}
            onFocus={() => setFocusedField('description')}
            onBlur={() => setFocusedField(null)}
            className={getFieldClass('description')}
            placeholder="예: 교육부 주일 간식 빵 구매"
          />
        </div>

        {/* 📅 지출 일자 */}
        <div className={`space-y-1.5 ${getFieldOpacity('date')}`}>
          <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">지출 일자</label>
          <input
            type="date"
            value={formData.transaction_date}
            onChange={(e) => handleInputChange('transaction_date', e.target.value)}
            onFocus={() => setFocusedField('date')}
            onBlur={() => setFocusedField(null)}
            className={getFieldClass('date')}
          />
        </div>

        {/* 👤 지출인 / 부서 */}
        <div className={`space-y-1.5 ${getFieldOpacity('spender')}`}>
          <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">지출인 / 부서</label>
          <input
            type="text"
            value={formData.spender}
            onChange={(e) => handleInputChange('spender', e.target.value)}
            onFocus={() => setFocusedField('spender')}
            onBlur={() => setFocusedField(null)}
            className={getFieldClass('spender')}
            placeholder="예: 교육부 김철수"
          />
        </div>

        {/* 📂 지출 계정과목 (그리드 카드 선택형) */}
        <div className={`space-y-2.5 ${getFieldOpacity('category')}`}>
          <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">지출 계정과목</label>
          {loadingAccounts ? (
            <div className="text-center py-4 text-xs text-slate-500">계정과목 정보 로딩 중...</div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5">
              {expenseAccounts.map(acc => {
                const isSelected = selectedExpenseAccount === acc.id;
                let icon = '📂';
                if (acc.id === '501') icon = '⛪';
                else if (acc.id === '502') icon = '🛠️';
                else if (acc.id === '503') icon = '🎒';
                else if (acc.id === '504') icon = '🤝';
                
                return (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => {
                      setSelectedExpenseAccount(acc.id);
                      addLog(`[계정 선택] 비용 계정 변경: [${acc.id}] ${acc.name}`);
                    }}
                    className={`p-3 rounded-xl border text-left transition-all duration-300 flex items-center gap-2.5 active:scale-95 ${
                      isSelected
                        ? 'bg-amber-500/10 border-amber-500/40 text-amber-300 shadow-[0_0_15px_rgba(245,158,11,0.08)] font-bold'
                        : 'bg-slate-900/60 border-slate-900/80 text-slate-400 hover:border-slate-800'
                    }`}
                  >
                    <span className={`h-8 w-8 rounded-lg flex items-center justify-center text-lg ${
                      isSelected ? 'bg-amber-500/20 text-amber-300' : 'bg-slate-950 text-slate-500'
                    }`}>
                      {icon}
                    </span>
                    <div className="min-w-0 flex-1">
                      <span className="text-[9px] text-slate-500 block font-mono">[{acc.id}]</span>
                      <span className="text-xs truncate block">{acc.name}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* 💵 결제 수단 (그리드 카드 선택형) */}
        <div className={`space-y-2.5 ${getFieldOpacity('asset')}`}>
          <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">지출 결제수단</label>
          {loadingAccounts ? (
            <div className="text-center py-4 text-xs text-slate-500">결제수단 정보 로딩 중...</div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5">
              {assetAccounts.map(acc => {
                const isSelected = selectedAssetAccount === acc.id;
                let icon = '🪙';
                if (acc.id === '101') icon = '💵';
                else if (acc.id === '103') icon = '💳';
                
                return (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => {
                      setSelectedAssetAccount(acc.id);
                      addLog(`[계정 선택] 자산 계정 변경: [${acc.id}] ${acc.name}`);
                    }}
                    className={`p-3 rounded-xl border text-left transition-all duration-300 flex items-center gap-2.5 active:scale-95 ${
                      isSelected
                        ? 'bg-amber-500/10 border-amber-500/40 text-amber-300 shadow-[0_0_15px_rgba(245,158,11,0.08)] font-bold'
                        : 'bg-slate-900/60 border-slate-900/80 text-slate-400 hover:border-slate-800'
                    }`}
                  >
                    <span className={`h-8 w-8 rounded-lg flex items-center justify-center text-lg ${
                      isSelected ? 'bg-amber-500/20 text-amber-300' : 'bg-slate-950 text-slate-500'
                    }`}>
                      {icon}
                    </span>
                    <div className="min-w-0 flex-1">
                      <span className="text-[9px] text-slate-500 block font-mono">[{acc.id}]</span>
                      <span className="text-xs truncate block">{acc.name}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* 🚀 저장/제출 버튼 */}
        <div className="pt-6 flex gap-3">
          {entryMode === 'ocr' && (
            <button
              type="button"
              onClick={resetAll}
              className="flex-1 py-4 rounded-xl border border-slate-850 hover:bg-slate-900 text-slate-400 font-bold text-xs cursor-pointer active:scale-95 transition"
            >
              다시 촬영
            </button>
          )}
          <button
            type="submit"
            disabled={isSaving}
            className={`py-4 rounded-xl text-slate-950 font-black text-sm shadow-xl flex items-center justify-center gap-2 cursor-pointer active:scale-95 transition ${
              entryMode === 'ocr' ? 'flex-[2]' : 'w-full'
            } ${
              saveMode === 'direct'
                ? 'bg-gradient-to-r from-emerald-400 to-emerald-500 hover:from-emerald-300 hover:to-emerald-400 shadow-emerald-500/10'
                : 'bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 shadow-amber-500/10'
            }`}
          >
            {isSaving ? (
              <span className="flex items-center gap-2">
                <span className="inline-block animate-spin">🔄</span> 처리 중...
              </span>
            ) : (
              <span>
                {saveMode === 'direct' ? '💾 지출 대장에 즉시 저장' : '✈️ 임시 저장 후 PC로 전송'}
              </span>
            )}
          </button>
        </div>
      </form>
    );
  };

  // 4. 저장 성공 완료 뷰
  const renderSuccessView = () => (
    <div className="space-y-8 text-center py-12 animate-fade-in">
      <div className="mx-auto w-24 h-24 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center justify-center shadow-lg shadow-emerald-500/5 text-5xl">
        ✓
      </div>

      <div className="space-y-3 max-w-xs mx-auto">
        <h3 className="text-xl font-black text-slate-100">지출 등록 완료!</h3>
        <p className="text-xs text-slate-400 leading-relaxed">
          {saveMode === 'direct' ? (
            <span>지출 내역이 교회 장부에 즉시 기입되었습니다.<br />새로운 영수증이 있으면 추가로 촬영/기입해 주세요.</span>
          ) : (
            <span>영수증 데이터가 PC 화면으로 무사히 전달되었습니다.<br /><strong>PC 모니터 화면</strong>의 팝업창을 확인해 주세요.</span>
          )}
        </p>
      </div>

      <div className="pt-8 max-w-xs mx-auto">
        <button
          onClick={resetAll}
          className="w-full py-4 rounded-2xl bg-slate-900 border border-slate-800 text-slate-200 font-bold text-sm cursor-pointer hover:bg-slate-850 transition"
        >
          {entryMode === 'ocr' ? '추가 영수증 촬영하기' : '지출 추가 등록하기'}
        </button>
      </div>
    </div>
  );

  // 5. 에러 뷰
  const renderErrorView = () => (
    <div className="space-y-8 text-center py-12 animate-fade-in">
      <div className="mx-auto w-20 h-20 rounded-full bg-red-500/10 text-red-500 border border-red-500/20 flex items-center justify-center shadow-lg text-4xl">
        !
      </div>

      <div className="space-y-2 max-w-xs mx-auto">
        <h3 className="text-sm font-bold text-slate-100">처리 오류 발생</h3>
        <p className="text-xs text-slate-400 leading-relaxed white-space-pre-line">
          {errorMsg || '영수증 텍스트 판독 중 알 수 없는 서버 장애가 발생했습니다.'}
        </p>
      </div>

      <div className="pt-6 max-w-xs mx-auto flex gap-3">
        <button
          onClick={resetAll}
          className="flex-1 py-3.5 rounded-xl border border-slate-800 text-slate-400 font-bold text-xs cursor-pointer transition"
        >
          홈으로
        </button>
        <button
          onClick={entryMode === 'ocr' ? triggerCamera : resetAll}
          className="flex-[2] py-3.5 rounded-xl bg-amber-500 text-slate-950 font-black text-xs cursor-pointer transition shadow-lg hover:bg-amber-400 active:scale-95"
        >
          {entryMode === 'ocr' ? '📸 다시 촬영' : '✍️ 다시 작성'}
        </button>
      </div>
    </div>
  );

  return (
    <div className="h-full bg-slate-950 text-slate-100 flex flex-col font-sans max-w-md mx-auto relative overflow-hidden border-x border-slate-900 shadow-2xl">
      {/* 🔮 뒷배경 그라데이션 글로우 효과 */}
      <div className="absolute top-[-100px] left-1/2 -translate-x-1/2 w-[300px] h-[300px] rounded-full bg-amber-500/5 blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-100px] left-1/3 w-[250px] h-[250px] rounded-full bg-emerald-500/5 blur-[100px] pointer-events-none" />

      {/* 숨김 처리된 실물 카메라 파일 인풋 */}
      <input
        id="receipt-file-input"
        ref={fileInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={handleFileChange}
      />

      {/* 📱 모바일 전용 헤더 */}
      <header className="px-5 py-4 border-b border-slate-900/60 bg-slate-950/80 backdrop-blur-md z-10 flex items-center justify-between flex-shrink-0">
        <div className="flex items-center gap-2.5">
          <span className="h-8 w-8 rounded-lg bg-amber-500/10 text-amber-500 border border-amber-500/20 flex items-center justify-center text-base shadow-inner">
            ⛪
          </span>
          <div>
            <h1 className="text-sm font-bold text-slate-100 leading-tight">
              {churchInfo?.church_name || '하늘빛교회'} 모바일 지출
            </h1>
            <span className="text-[9px] text-slate-500 block uppercase tracking-wider font-semibold">ERP Quick Input PWA</span>
          </div>
        </div>
        <Link 
          href="/expenses"
          className="px-3 py-1.5 rounded-lg border border-slate-800 text-slate-400 hover:text-slate-200 text-xs font-semibold hover:bg-slate-900 transition"
        >
          PC 화면
        </Link>
      </header>

      {/* 🎛️ 상단 모드 스위처 (OCR vs 수동) */}
      {step !== 'success' && step !== 'error' && (
        <div className="px-5 py-3 bg-slate-950/40 border-b border-slate-900/60 z-10 backdrop-blur-md flex-shrink-0">
          <div className="flex p-1 bg-slate-950/90 rounded-xl border border-slate-850">
            <button
              type="button"
              onClick={() => {
                setEntryMode('ocr');
                resetAll();
              }}
              className={`flex-1 py-2.5 rounded-lg text-xs font-bold transition-all duration-300 flex items-center justify-center gap-1.5 ${
                entryMode === 'ocr'
                  ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20 shadow-[0_0_10px_rgba(245,158,11,0.05)]'
                  : 'text-slate-500 hover:text-slate-300 border border-transparent'
              }`}
            >
              📸 영수증 촬영
            </button>
            <button
              type="button"
              onClick={() => {
                setEntryMode('manual');
                resetAll();
              }}
              className={`flex-1 py-2.5 rounded-lg text-xs font-bold transition-all duration-300 flex items-center justify-center gap-1.5 ${
                entryMode === 'manual'
                  ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20 shadow-[0_0_10px_rgba(245,158,11,0.05)]'
                  : 'text-slate-500 hover:text-slate-300 border border-transparent'
              }`}
            >
              ✍️ 수동 입력
            </button>
          </div>
        </div>
      )}

      {/* 데스크톱 접속 알림 */}
      {!isMobileDevice && step === 'capture' && entryMode === 'ocr' && (
        <div className="mx-5 mt-4 p-3 rounded-xl border border-blue-500/25 bg-blue-500/5 text-[11px] text-blue-400 leading-relaxed animate-fade-in flex-shrink-0">
          ℹ️ 현재 PC 환경에서 접속하셨습니다. 이 페이지는 스마트폰 카메라(영수증 촬영) 규격에 최적화되어 있습니다. 스마트폰으로 PC 화면의 QR 코드를 찍어서 연결하시면 실제 카메라 촬영이 연동됩니다.
        </div>
      )}

      {/* 메인 단계별 뷰 렌더링 컨테이너 (키패드 오픈 여부에 따라 하단 패딩 조정) */}
      <main className={`flex-1 p-5 flex flex-col justify-center overflow-y-auto ${
        focusedField === 'amount' ? 'pb-72' : 'pb-20'
      } transition-all duration-300`}>
        {entryMode === 'ocr' ? (
          <>
            {step === 'capture' && renderCaptureView()}
            {step === 'parsing' && renderParsingView()}
            {step === 'review' && renderFormView()}
            {step === 'success' && renderSuccessView()}
            {step === 'error' && renderErrorView()}
          </>
        ) : (
          <>
            {step === 'success' && renderSuccessView()}
            {step === 'error' && renderErrorView()}
            {step !== 'success' && step !== 'error' && renderFormView()}
          </>
        )}
      </main>

      {/* 실시간 디버그 로그 패널 (아이폰 환경 추적 가드) */}
      <div className="px-5 pb-3 border-t border-slate-900 bg-slate-950 text-left flex-shrink-0">
        <details className="outline-none" open={debugLogs.length > 0}>
          <summary className="text-[10px] text-amber-500/80 font-bold cursor-pointer py-2 hover:text-amber-400 select-none">
            🛠️ 실시간 연동 디버그 로그 ({debugLogs.length}개)
          </summary>
          <div className="max-h-24 overflow-y-auto bg-slate-900/60 rounded-lg p-2.5 font-mono text-[9px] text-slate-400 space-y-1">
            {debugLogs.length === 0 ? (
              <div className="text-slate-600 text-center py-1">현재 실행 기록이 없습니다. 사진을 찍으면 로그가 표시됩니다.</div>
            ) : (
              debugLogs.map((log, idx) => (
                <div key={idx} className="border-b border-slate-950 pb-0.5 last:border-b-0 leading-tight">
                  {log}
                </div>
              ))
            )}
          </div>
        </details>
      </div>

      {/* 📱 가상 숫자 키패드 오버레이 (Amount 필드 포커스 시 노출) */}
      {focusedField === 'amount' && (
        <div className="absolute bottom-0 left-0 right-0 bg-slate-950/95 backdrop-blur-md border-t border-slate-900/80 p-4 pb-6 z-30 animate-slide-up shadow-[0_-10px_35px_rgba(0,0,0,0.6)]">
          <div className="flex justify-between items-center mb-3 px-1">
            <span className="text-[10px] text-amber-500 font-bold uppercase tracking-wider">가상 금액 키패드</span>
            <button
              type="button"
              onClick={() => {
                setFocusedField(null);
                addLog(`[가상 키패드] 입력 완료 (금액: ₩${formData.amount.toLocaleString()})`);
              }}
              className="text-[10px] text-slate-200 hover:text-slate-100 font-bold bg-amber-500/20 px-3 py-1 rounded-lg border border-amber-500/30 active:scale-95 transition-all duration-75 select-none"
            >
              완료 (Done)
            </button>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {[
              '1', '2', '3',
              '4', '5', '6',
              '7', '8', '9',
              'C', '0', 'back'
            ].map((key) => {
              let label = key;
              let btnClass = "h-12 rounded-xl bg-slate-900/90 border border-slate-800/80 text-slate-100 text-base font-black flex items-center justify-center active:scale-95 transition-all duration-75 select-none";
              
              if (key === 'back') {
                label = '⌫';
                btnClass += " bg-red-500/10 border-red-500/20 text-red-400 active:bg-red-500/20";
              } else if (key === 'C') {
                label = 'C';
                btnClass += " bg-amber-500/10 border-amber-500/20 text-amber-400 active:bg-amber-500/20";
              } else {
                btnClass += " active:bg-slate-800";
              }
              
              return (
                <button
                  key={key}
                  type="button"
                  onTouchStart={() => handleKeypadPress(key)}
                  onClick={() => {
                    // 데스크톱 클릭 테스트용 폴백
                    if (!('ontouchstart' in window)) {
                      handleKeypadPress(key);
                    }
                  }}
                  className={btnClass}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 스타일 애니메이션 정의 */}
      <style>{`
        @keyframes mobileScan {
          0% { transform: translateY(0); }
          50% { transform: translateY(208px); }
          100% { transform: translateY(0); }
        }
        .scanner-line {
          animation: mobileScan 2.5s ease-in-out infinite;
        }
        
        @keyframes slideUp {
          from { transform: translateY(100%); }
          to { transform: translateY(0); }
        }
        .animate-slide-up {
          animation: slideUp 0.25s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
      `}</style>
    </div>
  );
}
