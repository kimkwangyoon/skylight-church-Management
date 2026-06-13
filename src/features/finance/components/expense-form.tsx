'use client';

import React, { useEffect, useMemo, useState, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { expenseSchema, ExpenseFormValues } from '../schemas/expense-schema';
import { Account } from '../schemas/finance-single-schema';
import { parseReceiptAction } from '../actions/finance-actions';
import { Receipt, Loader2, CheckCircle2, AlertTriangle, Trash2, RefreshCw } from 'lucide-react';
import { handleKoreanSpacebar } from '@/lib/keyboard';

interface ExpenseFormProps {
  accounts: Account[];
  onSubmit: (values: ExpenseFormValues) => Promise<{ success: boolean; error?: string }>;
  onCancel: () => void;
  onDelete?: (id: string) => void;
  isLoading?: boolean;
  initialData?: any;
  syncedData?: {
    description: string;
    amount: number;
    transaction_date: string;
    spender: string;
    isSimulated: boolean;
  } | null;
}

export default function ExpenseForm({ accounts, onSubmit, onCancel, onDelete, isLoading = false, initialData = null, syncedData = null }: ExpenseFormProps) {
  const descriptionInputRef = React.useRef<HTMLInputElement>(null);
  const spenderInputRef = React.useRef<HTMLInputElement>(null);

  // --- Receipt Parsing States ---
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragActive, setDragActive] = useState(false);
  const [receiptPreview, setReceiptPreview] = useState<string | null>(null);
  const [isParsing, setIsParsing] = useState(false);
  const [parseResult, setParseResult] = useState<{
    success: boolean;
    isSimulated: boolean;
    error?: string;
    description?: string;
    amount?: number;
    transaction_date?: string;
    spender?: string;
  } | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
    reset
  } = useForm<ExpenseFormValues>({
    resolver: zodResolver(expenseSchema),
    defaultValues: {
      description: initialData?.description || '',
      account_id: initialData?.account_id || '',
      asset_account_id: initialData?.asset_account_id || '103', // 보통예금 디폴트
      amount: initialData?.amount || undefined as any,
      transaction_date: initialData?.transaction_date || new Date().toISOString().substring(0, 10),
      spender: initialData?.spender || '',
    }
  });

  // Filter accounts by type
  const expenseAccounts = useMemo(() => {
    return accounts.filter(a => a.type === 'expense');
  }, [accounts]);

  const assetAccounts = useMemo(() => {
    return accounts.filter(a => a.type === 'asset');
  }, [accounts]);

  const watchedDate = watch('transaction_date') || new Date().toISOString().substring(0, 10);
  
  const [yearVal, monthVal, dayVal] = React.useMemo(() => {
    if (!watchedDate) {
      const today = new Date();
      return [String(today.getFullYear()), String(today.getMonth() + 1), String(today.getDate())];
    }
    const parts = watchedDate.split('-');
    if (parts.length === 3) {
      return [parts[0], String(Number(parts[1])), String(Number(parts[2]))];
    }
    const today = new Date();
    return [String(today.getFullYear()), String(today.getMonth() + 1), String(today.getDate())];
  }, [watchedDate]);

  const handleDatePartChange = (part: 'year' | 'month' | 'day', val: string) => {
    let y = yearVal;
    let m = monthVal;
    let d = dayVal;

    if (part === 'year') y = val;
    else if (part === 'month') m = val;
    else if (part === 'day') d = val;

    // Capping day for safety (e.g. Feb 30 -> Feb 28/29)
    const maxDays = new Date(Number(y), Number(m), 0).getDate();
    const cappedDay = Math.min(Number(d), maxDays);

    const formattedMonth = m.padStart(2, '0');
    const formattedDay = String(cappedDay).padStart(2, '0');

    setValue('transaction_date', `${y}-${formattedMonth}-${formattedDay}`, {
      shouldValidate: true,
      shouldDirty: true,
    });
  };

  const getDaysInMonth = (y: string, m: string) => {
    return new Date(Number(y), Number(m), 0).getDate();
  };

  const dateLabel = React.useMemo(() => {
    const yearNum = Number(yearVal);
    const monthNum = Number(monthVal);
    const dayNum = Number(dayVal);
    if (!yearNum || !monthNum || !dayNum) return '';
    
    const date = new Date(yearNum, monthNum - 1, dayNum);
    if (isNaN(date.getTime())) return '';
    
    const days = ['일', '월', '화', '수', '목', '금', '토'];
    const dayName = days[date.getDay()];
    const weekNum = Math.ceil(dayNum / 7);
    
    const dayLabel = dayName === '일' ? '주일' : `${dayName}요일`;
    return `${monthNum}월 ${weekNum}주차 (${dayLabel})`;
  }, [yearVal, monthVal, dayVal]);

  const getSundaysInMonth = (y: string, m: string) => {
    const yearNum = Number(y);
    const monthNum = Number(m);
    if (!yearNum || !monthNum) return [];
    
    const sundays: Array<{ week: number; dateNum: number; label: string }> = [];
    const daysInMonth = new Date(yearNum, monthNum, 0).getDate();
    
    let sundayCount = 0;
    for (let d = 1; d <= daysInMonth; d++) {
      const date = new Date(yearNum, monthNum - 1, d);
      if (date.getDay() === 0) { // Sunday
        sundayCount++;
        const weekNum = Math.ceil(d / 7);
        sundays.push({
          week: weekNum,
          dateNum: d,
          label: `${weekNum}주차 주일 (${d}일)`
        });
      }
    }
    return sundays;
  };

  const sundaysList = React.useMemo(() => {
    return getSundaysInMonth(yearVal, monthVal);
  }, [yearVal, monthVal]);

  const sundayVal = React.useMemo(() => {
    const matchedSunday = sundaysList.find(s => String(s.dateNum) === dayVal);
    return matchedSunday ? String(matchedSunday.dateNum) : 'custom';
  }, [sundaysList, dayVal]);

  // --- Category & Account Linkage Logic ---
  const [categoryVal, setCategoryVal] = useState<string>('');

  const getCategoryForAccountId = (accountId: string, accountsList: Account[]): string => {
    if (!accountId) return '';
    const account = accountsList.find(a => a.id === accountId);
    const name = account?.name || '';
    
    if (['501', '506', '507', '508'].includes(accountId) || name.includes('예배') || name.includes('선교') || name.includes('상회') || name.includes('사례')) {
      return '예배/선교';
    }
    if (['502', '505', '509', '510', '511'].includes(accountId) || name.includes('임대') || name.includes('공과') || name.includes('사무') || name.includes('비품') || name.includes('차량')) {
      return '관리/운영';
    }
    if (['503', '512'].includes(accountId) || name.includes('교육') || name.includes('활동') || name.includes('세미나')) {
      return '교육/활동';
    }
    if (['504', '513'].includes(accountId) || name.includes('구제') || name.includes('봉사') || name.includes('복지')) {
      return '복지/구제';
    }
    return '';
  };

  const getAccountIdForCategory = (category: string, accountsList: Account[]): string => {
    if (category === '예배/선교') {
      const found = accountsList.find(a => ['501', '507', '506', '508'].includes(a.id) || a.name.includes('예배') || a.name.includes('선교'));
      return found ? found.id : '';
    }
    if (category === '관리/운영') {
      const found = accountsList.find(a => ['502', '509', '505', '510', '511'].includes(a.id) || a.name.includes('공과') || a.name.includes('임대'));
      return found ? found.id : '';
    }
    if (category === '교육/활동') {
      const found = accountsList.find(a => ['503', '512'].includes(a.id) || a.name.includes('교육') || a.name.includes('세미나'));
      return found ? found.id : '';
    }
    if (category === '복지/구제') {
      const found = accountsList.find(a => ['504', '513'].includes(a.id) || a.name.includes('구제') || a.name.includes('봉사'));
      return found ? found.id : '';
    }
    return '';
  };

  const watchedAccountId = watch('account_id');

  useEffect(() => {
    if (watchedAccountId && expenseAccounts.length > 0) {
      const cat = getCategoryForAccountId(watchedAccountId, expenseAccounts);
      setCategoryVal(cat);
    }
  }, [watchedAccountId, expenseAccounts]);

  const handleCategoryChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newCat = e.target.value;
    setCategoryVal(newCat);
    const targetAccountId = getAccountIdForCategory(newCat, expenseAccounts);
    if (targetAccountId) {
      setValue('account_id', targetAccountId, { shouldValidate: true, shouldDirty: true });
    } else {
      setValue('account_id', '', { shouldValidate: true, shouldDirty: true });
    }
  };



  // Custom Day Calendar Popover States
  const [isCalOpen, setIsCalOpen] = React.useState(false);
  const calRef = React.useRef<HTMLDivElement>(null);

  const getCalendarCells = (y: number, m: number) => {
    if (!y || !m) return [];
    const firstDayIndex = new Date(y, m - 1, 1).getDay();
    const daysInMonth = new Date(y, m, 0).getDate();
    const cells: Array<number | null> = [];
    for (let i = 0; i < firstDayIndex; i++) {
      cells.push(null);
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push(d);
    }
    return cells;
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (calRef.current && !calRef.current.contains(event.target as Node)) {
        setIsCalOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Set default account_id once expenseAccounts are loaded
  useEffect(() => {
    if (!initialData && expenseAccounts.length > 0) {
      setValue('account_id', expenseAccounts[0].id);
    }
  }, [expenseAccounts, initialData, setValue]);

  // initialData 변경 시 폼 필드 로드 및 리셋
  useEffect(() => {
    clearReceipt(); // 수정 상태 진입 또는 리셋 시 영수증 업로드 비우기
    if (initialData) {
      reset({
        description: initialData.description,
        account_id: initialData.account_id,
        asset_account_id: initialData.asset_account_id,
        amount: initialData.amount,
        transaction_date: initialData.transaction_date,
        spender: initialData.spender || '',
      });
      if (descriptionInputRef.current) descriptionInputRef.current.value = initialData.description;
      if (spenderInputRef.current) spenderInputRef.current.value = initialData.spender || '';
    } else {
      reset({
        description: '',
        account_id: expenseAccounts[0]?.id || '',
        asset_account_id: '103',
        amount: undefined as any,
        transaction_date: new Date().toISOString().substring(0, 10),
        spender: '',
      });
      if (descriptionInputRef.current) descriptionInputRef.current.value = '';
      if (spenderInputRef.current) spenderInputRef.current.value = '';
    }
  }, [initialData, expenseAccounts, reset]);

  // 스마트폰 연동 영수증 수신 처리
  useEffect(() => {
    if (syncedData) {
      const { description, amount, transaction_date, spender, isSimulated } = syncedData;
      
      setValue('description', description, { shouldValidate: true, shouldDirty: true });
      setValue('amount', amount, { shouldValidate: true, shouldDirty: true });
      setValue('transaction_date', transaction_date, { shouldValidate: true, shouldDirty: true });
      if (spender) {
        setValue('spender', spender, { shouldValidate: true, shouldDirty: true });
      }
      
      if (descriptionInputRef.current) descriptionInputRef.current.value = description;
      if (spenderInputRef.current && spender) spenderInputRef.current.value = spender;

      // 계정과목 매칭 자동화
      const desc = (description || '').toLowerCase();
      let matchedAccountId = '';
      if (desc.includes('상회')) {
        matchedAccountId = '506'; // 상회비
      } else if (desc.includes('사례')) {
        matchedAccountId = '508'; // 사례비
      } else if (desc.includes('선교') || desc.includes('선교사')) {
        matchedAccountId = '507'; // 선교비
      } else if (desc.includes('예배') || desc.includes('마이크') || desc.includes('음향') || desc.includes('악기') || desc.includes('성찬') || desc.includes('주정')) {
        matchedAccountId = '501'; // 예배비
      } else if (desc.includes('임대') || desc.includes('월세')) {
        matchedAccountId = '509'; // 임대료
      } else if (desc.includes('사무') || desc.includes('복사지') || desc.includes('토너') || desc.includes('잉크') || desc.includes('필기구')) {
        matchedAccountId = '505'; // 사무비
      } else if (desc.includes('비품') || desc.includes('소모품') || desc.includes('휴지') || desc.includes('다이소')) {
        matchedAccountId = '510'; // 비품비
      } else if (desc.includes('차량') || desc.includes('승합차') || desc.includes('스타렉스') || desc.includes('주유') || desc.includes('기름')) {
        matchedAccountId = '511'; // 차량관리
      } else if (desc.includes('전기') || desc.includes('수도') || desc.includes('가스') || desc.includes('공과금') || desc.includes('정수기') || desc.includes('인터넷') || desc.includes('전화')) {
        matchedAccountId = '502'; // 공과금
      } else if (desc.includes('세미나') || desc.includes('훈련')) {
        matchedAccountId = '512'; // 세미나
      } else if (desc.includes('교육') || desc.includes('활동') || desc.includes('교재') || desc.includes('수련회') || desc.includes('식사') || desc.includes('푸드') || desc.includes('간식') || desc.includes('다과') || desc.includes('청년') || desc.includes('초등') || desc.includes('유치') || desc.includes('마트') || desc.includes('홈플러스') || desc.includes('이마트')) {
        matchedAccountId = '503'; // 교육활동
      } else if (desc.includes('구제') || desc.includes('기부') || desc.includes('이웃') || desc.includes('지원금')) {
        matchedAccountId = '504'; // 구제비
      } else if (desc.includes('봉사') || desc.includes('경조') || desc.includes('애경사')) {
        matchedAccountId = '513'; // 봉사비
      }

      if (matchedAccountId && expenseAccounts.some(a => a.id === matchedAccountId)) {
        setValue('account_id', matchedAccountId, { shouldValidate: true, shouldDirty: true });
      }

      setParseResult({
        success: true,
        isSimulated: isSimulated,
        description,
        amount,
        transaction_date,
        spender
      });

      // 모바일 스마트폰 연동 비주얼 표시
      setReceiptPreview('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 24 24" fill="none" stroke="%23f59e0b" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="2" width="14" height="20" rx="2" ry="2"></rect><line x1="12" y1="18" x2="12.01" y2="18"></line></svg>');
    }
  }, [syncedData, expenseAccounts, setValue]);

  // --- Receipt Parsing Logic & Helpers ---
  const clearReceipt = () => {
    setReceiptPreview(null);
    setParseResult(null);
    setIsParsing(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // 클라이언트 사이드 이미지 압축 헬퍼 함수
  const compressImage = (file: File, maxWidth = 1024, maxHeight = 1024, quality = 0.7): Promise<string> => {
    return new Promise((resolve, reject) => {
      const objectUrl = URL.createObjectURL(file);
      const img = new Image();
      
      // 5초 타임아웃 가드 타이머 설정 (모바일/PC 디코딩 지연 대비)
      const timeoutId = setTimeout(() => {
        URL.revokeObjectURL(objectUrl);
        reject(new Error('이미지 압축 처리 시간 초과 (5초)'));
      }, 5000);

      img.onload = () => {
        clearTimeout(timeoutId);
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
            URL.revokeObjectURL(objectUrl); // 메모리 해제
            reject(new Error('Canvas 2D context를 생성하지 못했습니다.'));
            return;
          }

          ctx.drawImage(img, 0, 0, width, height);
          const compressedBase64 = canvas.toDataURL('image/jpeg', quality);
          
          URL.revokeObjectURL(objectUrl); // 메모리 해제
          resolve(compressedBase64);
        } catch (e) {
          URL.revokeObjectURL(objectUrl);
          reject(e);
        }
      };

      img.onerror = (err) => {
        clearTimeout(timeoutId);
        URL.revokeObjectURL(objectUrl);
        reject(new Error('이미지 객체 디코딩에 실패했습니다.'));
      };

      img.src = objectUrl;
    });
  };

  const processReceiptFile = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      alert('이미지 파일(PNG, JPG, WebP)만 업로드 가능합니다.');
      return;
    }

    setIsParsing(true);
    setParseResult(null);

    let base64ToSubmit = '';

    try {
      // 1. 대용량 영수증 이미지를 전송 전 클라이언트에서 압축 시도
      base64ToSubmit = await compressImage(file);
    } catch (compressErr: any) {
      console.warn('이미지 압축 실패, 원본 업로드 시도:', compressErr);
      // 압축 실패 시, 원본 base64로 전송을 시도하는 복원력(Fallback) 탑재
      try {
        base64ToSubmit = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.readAsDataURL(file);
          reader.onload = (e) => resolve(e.target?.result as string);
          reader.onerror = (e) => reject(new Error('원본 파일 로드 실패'));
        });
      } catch (fallbackErr: any) {
        setIsParsing(false);
        setParseResult({
          success: false,
          isSimulated: true,
          error: '이미지 파일을 읽을 수 없습니다: ' + fallbackErr.message
        });
        return;
      }
    }

    setReceiptPreview(base64ToSubmit);

    try {
      // 2. 압축 또는 원본 base64 데이터를 서버 액션으로 전달
      const res = await parseReceiptAction(base64ToSubmit, file.name);
      setIsParsing(false);

      if (res.success && res.data) {
        const { description, amount, transaction_date, spender } = res.data;
        
        setValue('description', description, { shouldValidate: true, shouldDirty: true });
        setValue('amount', amount, { shouldValidate: true, shouldDirty: true });
        setValue('transaction_date', transaction_date, { shouldValidate: true, shouldDirty: true });
        if (spender) {
          setValue('spender', spender, { shouldValidate: true, shouldDirty: true });
        }

        // 계정과목 매칭 자동화
        const desc = (description || '').toLowerCase();
        let matchedAccountId = '';
        if (desc.includes('상회')) {
          matchedAccountId = '506'; // 상회비
        } else if (desc.includes('사례')) {
          matchedAccountId = '508'; // 사례비
        } else if (desc.includes('선교') || desc.includes('선교사')) {
          matchedAccountId = '507'; // 선교비
        } else if (desc.includes('예배') || desc.includes('마이크') || desc.includes('음향') || desc.includes('악기') || desc.includes('성찬') || desc.includes('주정')) {
          matchedAccountId = '501'; // 예배비
        } else if (desc.includes('임대') || desc.includes('월세')) {
          matchedAccountId = '509'; // 임대료
        } else if (desc.includes('사무') || desc.includes('복사지') || desc.includes('토너') || desc.includes('잉크') || desc.includes('필기구')) {
          matchedAccountId = '505'; // 사무비
        } else if (desc.includes('비품') || desc.includes('소모품') || desc.includes('휴지') || desc.includes('다이소')) {
          matchedAccountId = '510'; // 비품비
        } else if (desc.includes('차량') || desc.includes('승합차') || desc.includes('스타렉스') || desc.includes('주유') || desc.includes('기름')) {
          matchedAccountId = '511'; // 차량관리
        } else if (desc.includes('전기') || desc.includes('수도') || desc.includes('가스') || desc.includes('공과금') || desc.includes('정수기') || desc.includes('인터넷') || desc.includes('전화')) {
          matchedAccountId = '502'; // 공과금
        } else if (desc.includes('세미나') || desc.includes('훈련')) {
          matchedAccountId = '512'; // 세미나
        } else if (desc.includes('교육') || desc.includes('활동') || desc.includes('교재') || desc.includes('수련회') || desc.includes('식사') || desc.includes('푸드') || desc.includes('간식') || desc.includes('다과') || desc.includes('청년') || desc.includes('초등') || desc.includes('유치') || desc.includes('마트') || desc.includes('홈플러스') || desc.includes('이마트')) {
          matchedAccountId = '503'; // 교육활동
        } else if (desc.includes('구제') || desc.includes('기부') || desc.includes('이웃') || desc.includes('지원금')) {
          matchedAccountId = '504'; // 구제비
        } else if (desc.includes('봉사') || desc.includes('경조') || desc.includes('애경사')) {
          matchedAccountId = '513'; // 봉사비
        }

        if (matchedAccountId && expenseAccounts.some(a => a.id === matchedAccountId)) {
          setValue('account_id', matchedAccountId, { shouldValidate: true, shouldDirty: true });
        }

        setParseResult({
          success: true,
          isSimulated: res.isSimulated,
          description,
          amount,
          transaction_date,
          spender
        });
      } else {
        setParseResult({
          success: false,
          isSimulated: res.isSimulated,
          error: '영수증 텍스트를 분석하지 못했습니다. 수동으로 기입해 주세요.'
        });
      }
    } catch (err: any) {
      setIsParsing(false);
      setParseResult({
        success: false,
        isSimulated: true,
        error: err.message || '영수증 분석 중 에러가 발생했습니다.'
      });
    }
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processReceiptFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      processReceiptFile(e.target.files[0]);
    }
  };
  // ---------------------------------------

  const handleFormSubmit = async (data: ExpenseFormValues) => {
    const descVal = descriptionInputRef.current?.value || '';
    const spenderVal = spenderInputRef.current?.value || '';
    const cleanedData = {
      ...data,
      description: descVal,
      spender: spenderVal,
    };
    const result = await onSubmit(cleanedData);
    if (result.success) {
      clearReceipt(); // 제출 성공 후 영수증 이미지 비우기
      reset({
        description: '',
        account_id: expenseAccounts[0]?.id || '',
        asset_account_id: '103',
        amount: undefined as any,
        transaction_date: data.transaction_date,
        spender: '',
      });
      if (descriptionInputRef.current) descriptionInputRef.current.value = '';
      if (spenderInputRef.current) spenderInputRef.current.value = '';
      
      // 입력 후 엔터키 또는 제출 성공 후 자동으로 적요 칸으로 포커스 복귀
      setTimeout(() => {
        descriptionInputRef.current?.focus();
      }, 50);
    }
  };

  return (
    <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-6">
      {/* 스캐너 트래블 CSS 선언 */}
      <style>{`
        @keyframes receiptScan {
          0% { transform: translateY(0); }
          50% { transform: translateY(54px); }
          100% { transform: translateY(0); }
        }
        .scanner-line {
          animation: receiptScan 2s ease-in-out infinite;
        }
      `}</style>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        
        {/* 지출 적요(내용) */}
        <div className="col-span-1">
          <label htmlFor="description" className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
            지출 적요 (내용) <span className="text-amber-500">*</span>
          </label>
          <input
            id="description"
            type="text"
            {...register('description')}
            ref={(e) => {
              register('description').ref(e);
              descriptionInputRef.current = e;
            }}
            onKeyDown={handleKoreanSpacebar}
            className={`w-full px-4 py-2.5 rounded-lg bg-slate-900 border ${
              errors.description ? 'border-red-500 focus:ring-red-500' : 'border-slate-800 focus:ring-amber-500'
            } text-slate-100 placeholder-slate-550 focus:outline-none focus:ring-2 transition-all duration-200 text-sm h-[42px]`}
            placeholder="지출 내용을 상세히 입력하세요 (예: 음향 잭 케이블 구매, 복사기 토너 충전 등)..."
            disabled={isLoading}
          />
          {errors.description && <p className="mt-1.5 text-xs text-red-500">{errors.description.message}</p>}
        </div>

        {/* 대분류 */}
        <div className="col-span-1">
          <label htmlFor="category" className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
            대분류 <span className="text-amber-500">*</span>
          </label>
          <select
            id="category"
            value={categoryVal}
            onChange={handleCategoryChange}
            className="w-full px-4 py-2.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-500 text-sm cursor-pointer h-[42px]"
            disabled={isLoading}
          >
            <option value="">-- 대분류 선택 --</option>
            <option value="예배/선교">예배/선교</option>
            <option value="관리/운영">관리/운영</option>
            <option value="교육/활동">교육/활동</option>
            <option value="복지/구제">복지/구제</option>
          </select>
        </div>

        {/* 지출 항목 (비용 계정) */}
        <div>
          <label htmlFor="account_id" className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
            지출 항목 (계정과목) <span className="text-amber-500">*</span>
          </label>
          <select
            id="account_id"
            className="w-full px-4 py-2.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-500 text-sm cursor-pointer h-[42px]"
            disabled={isLoading}
            {...register('account_id')}
          >
            {expenseAccounts
              .filter(acc => !categoryVal || getCategoryForAccountId(acc.id, expenseAccounts) === categoryVal)
              .map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {acc.id} - {acc.name}
                </option>
              ))}
          </select>
          {errors.account_id && <p className="mt-1.5 text-xs text-red-500">{errors.account_id.message}</p>}
        </div>

        {/* 결제 수단 (자산 계정) */}
        <div>
          <label htmlFor="asset_account_id" className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
            결제 수단 (자산 인출) <span className="text-amber-500">*</span>
          </label>
          <select
            id="asset_account_id"
            className="w-full px-4 py-2.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-500 text-sm cursor-pointer h-[42px]"
            disabled={isLoading}
            {...register('asset_account_id')}
          >
            {assetAccounts.map((acc) => (
              <option key={acc.id} value={acc.id}>
                {acc.id} - {acc.name}
              </option>
            ))}
          </select>
          {errors.asset_account_id && <p className="mt-1.5 text-xs text-red-500">{errors.asset_account_id.message}</p>}
        </div>

        {/* 지출 금액 */}
        <div>
          <label htmlFor="amount" className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
            금액 (원) <span className="text-amber-500">*</span>
          </label>
          <input
            id="amount"
            type="number"
            className={`w-full px-4 py-2.5 rounded-lg bg-slate-900 border ${
              errors.amount ? 'border-red-500 focus:ring-red-500' : 'border-slate-800 focus:ring-amber-500'
            } text-slate-100 placeholder-slate-550 focus:outline-none focus:ring-2 transition-all duration-200 text-sm font-mono h-[42px]`}
            placeholder="예: 50000"
            disabled={isLoading}
            onFocus={(e) => e.target.select()}
            {...register('amount', { valueAsNumber: true })}
          />
          {errors.amount && <p className="mt-1.5 text-xs text-red-500">{errors.amount.message}</p>}
        </div>

        {/* 지출 일자 */}
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
            지출 일자 <span className="text-amber-500">*</span>
          </label>
          <div className="space-y-2">
            <div className="flex gap-1.5 items-center">
              {/* 연도 */}
              <div className="flex-[0.8] min-w-[65px]">
                <select
                  value={yearVal}
                  onChange={(e) => handleDatePartChange('year', e.target.value)}
                  disabled={isLoading}
                  className="w-full px-2 py-2.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-200 text-xs md:text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 cursor-pointer transition-all duration-200 h-[42px]"
                >
                  {Array.from({ length: 11 }, (_, i) => String(2021 + i)).map((y) => (
                    <option key={y} value={y}>{y}년</option>
                  ))}
                </select>
              </div>

              {/* 월 */}
              <div className="flex-[0.6] min-w-[50px]">
                <select
                  value={monthVal}
                  onChange={(e) => handleDatePartChange('month', e.target.value)}
                  disabled={isLoading}
                  className="w-full px-1.5 py-2.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-200 text-xs md:text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 cursor-pointer transition-all duration-200 h-[42px]"
                >
                  {Array.from({ length: 12 }, (_, i) => String(i + 1)).map((m) => (
                    <option key={m} value={m}>{m}월</option>
                  ))}
                </select>
              </div>

              {/* 일자 선택 달력 창 버튼 */}
              <div className="flex-[2] min-w-[130px] relative" ref={calRef}>
                <input type="hidden" {...register('transaction_date')} />
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() => setIsCalOpen(!isCalOpen)}
                  className={`w-full px-3 py-2.5 rounded-lg bg-slate-900 border ${
                    errors.transaction_date ? 'border-red-500 focus:ring-red-500' : 'border-slate-800 focus:ring-amber-500'
                  } text-slate-200 text-xs md:text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 text-left flex justify-between items-center cursor-pointer h-[42px]`}
                >
                  <span>{dayVal ? `${dayVal}일` : '-- 일 --'}</span>
                  <span className="text-slate-500 text-xs">📅</span>
                </button>

                {/* 달력 창 팝오버 */}
                {isCalOpen && (
                  <div className="absolute right-0 mt-1 p-3 rounded-xl border border-slate-800 bg-slate-950 shadow-2xl z-50 w-64 animate-fade-in">
                    <div className="text-center text-[11px] font-bold text-amber-500/95 pb-1 border-b border-slate-900">
                      {yearVal ? `${yearVal}년` : ''} {monthVal ? `${Number(monthVal)}월` : '달력'}
                    </div>
                    <div className="grid grid-cols-7 gap-1 text-center text-[10px] mt-2">
                      {['일', '월', '화', '수', '목', '금', '토'].map((wd, i) => (
                        <div key={wd} className={`font-bold py-1 ${i === 0 ? 'text-red-500' : i === 6 ? 'text-blue-500' : 'text-slate-400'}`}>
                          {wd}
                        </div>
                      ))}
                      {getCalendarCells(Number(yearVal), Number(monthVal)).map((day, idx) => {
                        if (day === null) {
                          return <div key={`empty-${idx}`} />;
                        }
                        const isSelected = Number(dayVal) === day;
                        const isSunday = idx % 7 === 0;
                        const isSaturday = idx % 7 === 6;
                        
                        return (
                          <button
                            key={`day-${day}`}
                            type="button"
                            onClick={() => {
                              const y = yearVal;
                              const m = monthVal.padStart(2, '0');
                              const d = String(day).padStart(2, '0');
                              setValue('transaction_date', `${y}-${m}-${d}`, {
                                shouldValidate: true,
                                shouldDirty: true,
                              });
                              setIsCalOpen(false);
                            }}
                            className={`py-1 rounded-md text-[11px] transition-all duration-150 font-medium cursor-pointer ${
                              isSelected 
                                ? 'bg-amber-500 text-slate-950 font-bold' 
                                : 'hover:bg-slate-900 text-slate-200'
                            } ${
                              !isSelected && isSunday ? 'text-red-500' : ''
                            } ${
                              !isSelected && isSaturday ? 'text-blue-400' : ''
                            }`}
                          >
                            {day}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* 요일 및 주차 자동 계산 레이블 배지 */}
            {dateLabel && (
              <div className="inline-flex items-center px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-[10px] font-bold text-amber-500/90 shadow-sm animate-fade-in">
                📅 {dateLabel}
              </div>
            )}
          </div>
          {errors.transaction_date && <p className="mt-1.5 text-xs text-red-500">{errors.transaction_date.message}</p>}
        </div>

        {/* 영수증 이미지 자동 파싱 등록 (OCR) */}
        <div className="col-span-1">
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
            영수증 입력 (AI 자동 판독)
          </label>
          {!receiptPreview ? (
            // 드롭존
            <div
              onDragEnter={handleDrag}
              onDragOver={handleDrag}
              onDragLeave={handleDrag}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`rounded-xl border border-dashed text-center cursor-pointer transition-all duration-300 flex items-center justify-center gap-3 relative overflow-hidden group h-[84px] ${
                dragActive
                  ? 'border-amber-500 bg-amber-500/5'
                  : 'border-slate-800 bg-slate-900/10 hover:border-amber-500/50 hover:bg-slate-900/30'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleFileChange}
              />
              <div className="h-10 w-10 rounded-lg bg-slate-900 border border-slate-850 text-slate-400 group-hover:text-amber-500 group-hover:border-amber-500/30 flex items-center justify-center transition-all duration-300 shadow-md shrink-0">
                <Receipt className="h-5 w-5" />
              </div>
              <div className="text-left">
                <p className="text-[11px] font-bold text-slate-200 leading-snug">
                  영수증 드래그 또는 클릭
                </p>
                <p className="text-[9px] text-slate-500 leading-normal">
                  AI 자동 추출 등록 (PNG, JPG, WebP)
                </p>
              </div>
            </div>
          ) : (
            // 프리뷰 & 분석 결과
            <div className="relative w-full h-[84px] rounded-xl border border-slate-850 bg-slate-900/30 p-2 flex items-center gap-3 overflow-hidden">
              {/* 영수증 이미지 프리뷰 (w-14, h-14) */}
              <div className="relative w-14 h-14 rounded-lg overflow-hidden border border-slate-800 bg-slate-950 flex items-center justify-center shrink-0">
                <img
                  src={receiptPreview}
                  alt="Receipt Preview"
                  className="w-full h-full object-contain"
                />
                
                {/* 스캐닝 레이저 라인 애니메이션 */}
                {isParsing && (
                  <>
                    <div className="absolute inset-0 bg-amber-500/5 pointer-events-none" />
                    <div className="scanner-line absolute left-0 w-full h-[2px] bg-gradient-to-r from-transparent via-amber-500 to-transparent shadow-[0_0_8px_#f59e0b] pointer-events-none" />
                    <div className="absolute inset-0 bg-slate-950/40 flex items-center justify-center">
                      <Loader2 className="h-4 w-4 animate-spin text-amber-500" />
                    </div>
                  </>
                )}
              </div>

              {/* 상태 또는 추출된 결과 정보 */}
              <div className="flex-1 min-w-0 text-left">
                {isParsing ? (
                  <div className="space-y-1">
                    <h5 className="text-[11px] font-bold text-amber-500 flex items-center gap-1 animate-pulse">
                      <RefreshCw className="h-3.5 w-3.5 animate-spin" /> 판독 중...
                    </h5>
                    <p className="text-[10px] text-slate-400">
                      AI가 데이터를 판독 중입니다.
                    </p>
                  </div>
                ) : parseResult ? (
                  parseResult.success ? (
                    <div className="space-y-0.5">
                      <div className="flex items-center justify-between">
                        <h5 className="text-[11px] font-black text-emerald-400 flex items-center gap-0.5">
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" /> 분석 완료
                        </h5>
                        <span className={`px-1 py-0.2 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded text-[7px] font-black uppercase tracking-wider ${
                          parseResult.isSimulated ? 'bg-blue-500/10 text-blue-400 border-blue-500/20' : ''
                        }`}>
                          {parseResult.isSimulated ? '시뮬레이터' : 'Gemini'}
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-350 truncate font-semibold leading-none">
                        {parseResult.description}
                      </p>
                      <p className="text-[9px] text-slate-450 leading-none">
                        ₩{parseResult.amount?.toLocaleString()}원 | {parseResult.transaction_date}
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <h5 className="text-[11px] font-bold text-red-400 flex items-center gap-0.5">
                          <AlertTriangle className="h-3.5 w-3.5 text-red-400" /> 인식 실패
                        </h5>
                        <button
                          type="button"
                          onClick={clearReceipt}
                          className="text-[9px] text-slate-450 hover:text-slate-200 underline cursor-pointer"
                        >
                          재시도
                        </button>
                      </div>
                      <p className="text-[10px] text-slate-500 truncate">
                        {parseResult.error || '영수증 텍스트 판독 실패'}
                      </p>
                    </div>
                  )
                ) : null}
              </div>
              
              {/* 우측 상단 X 버튼 (분석 완료/실패 후 영수증 비우기) */}
              {receiptPreview && !isParsing && (
                <button
                  type="button"
                  onClick={clearReceipt}
                  className="absolute top-2 right-2 text-slate-500 hover:text-red-400 transition cursor-pointer"
                  title="영수증 지우기"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )}
        </div>

        {/* 지출 부서 / 지출인 */}
        <div className="col-span-1">
          <label htmlFor="spender" className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
            지출 부서 / 지출인
          </label>
          <input
            id="spender"
            type="text"
            {...register('spender')}
            ref={(e) => {
              register('spender').ref(e);
              spenderInputRef.current = e;
            }}
            onKeyDown={handleKoreanSpacebar}
            className={`w-full px-4 py-2.5 rounded-lg bg-slate-900 border ${
              errors.spender ? 'border-red-500 focus:ring-red-500' : 'border-slate-800 focus:ring-amber-500'
            } text-slate-100 placeholder-slate-550 focus:outline-none focus:ring-2 transition-all duration-200 text-sm h-[42px]`}
            placeholder="예: 교육부, 재정위원회, 박사랑 집사 등"
            disabled={isLoading}
          />
          {errors.spender && <p className="mt-1.5 text-xs text-red-500">{errors.spender.message}</p>}
        </div>
      </div>

      {/* 액션 버튼 */}
      <div className="flex justify-end gap-3 pt-4 border-t border-slate-900">
        {initialData && onDelete && (
          <button
            type="button"
            onClick={() => {
              if (confirm(`정말로 이 지출 기록을 삭제하시겠습니까? (회계 원장 전표가 완전히 삭제됩니다)`)) {
                onDelete(initialData.id);
              }
            }}
            disabled={isLoading}
            className="mr-auto px-4 py-2.5 rounded-lg bg-red-950/40 hover:bg-red-950 border border-red-900/30 hover:border-red-700 text-red-200 font-bold transition text-xs flex items-center gap-1 cursor-pointer"
          >
            🗑️ 지출 삭제
          </button>
        )}
        <button
          type="button"
          onClick={onCancel}
          disabled={isLoading}
          className="px-5 py-2.5 rounded-lg border border-slate-800 text-slate-400 hover:text-slate-200 hover:bg-slate-900 focus:outline-none transition-all duration-200 font-medium text-sm cursor-pointer"
        >
          취소
        </button>
        <button
          type="submit"
          disabled={isLoading}
          className="px-6 py-2.5 rounded-lg bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-bold focus:outline-none transition-all duration-200 text-sm shadow-lg shadow-amber-500/10 cursor-pointer"
        >
          {isLoading ? '저장 중...' : initialData ? '지출 수정 완료' : '지출 기입 등록'}
        </button>
      </div>
    </form>
  );
}
