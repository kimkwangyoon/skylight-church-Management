'use client';

import React, { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { offeringFormSchema, OfferingFormValues } from '../schemas/offering-schema';
import { Member } from '@/features/members/types';
import { Account } from '../schemas/finance-single-schema';
import { handleKoreanSpacebar } from '@/lib/keyboard';

interface OfferingFormProps {
  members: Member[];
  accounts?: Account[];
  onSubmit: (values: OfferingFormValues) => Promise<{ success: boolean; error?: string }>;
  onCancel: () => void;
  onDelete?: (id: string) => void;
  isLoading?: boolean;
  initialData?: any;
}

export default function OfferingForm({ 
  members, 
  accounts = [], 
  onSubmit, 
  onCancel, 
  onDelete, 
  isLoading = false, 
  initialData = null 
}: OfferingFormProps) {
  
  const defaultRevenueAccounts: Account[] = [
    { id: '401', name: '주정헌금', type: 'revenue' },
    { id: '402', name: '십일조', type: 'revenue' },
    { id: '403', name: '감사헌금', type: 'revenue' },
    { id: '404', name: '선교헌금', type: 'revenue' },
    { id: '405', name: '건축헌금', type: 'revenue' },
    { id: '406', name: '구제헌금', type: 'revenue' },
    { id: '411', name: '신년감사', type: 'revenue' },
    { id: '412', name: '맥추감사', type: 'revenue' },
    { id: '413', name: '부활감사', type: 'revenue' },
    { id: '414', name: '추수감사', type: 'revenue' },
    { id: '415', name: '성탄감사', type: 'revenue' }
  ];

  const revenueAccounts = React.useMemo(() => {
    let revs = defaultRevenueAccounts;
    if (accounts && accounts.length > 0) {
      const filtered = accounts.filter(a => a.type === 'revenue');
      if (filtered.length > 0) {
        revs = filtered;
      }
    }
    // '주일헌금' -> '주정헌금' 명칭 치환 매핑 적용
    return revs.map(acc => ({
      ...acc,
      name: acc.name === '주일헌금' ? '주정헌금' : acc.name
    }));
  }, [accounts]);

  // 대분류별 그룹 맵 생성
  const groupedRevenueAccounts = React.useMemo(() => {
    const groups: Record<string, typeof revenueAccounts> = {
      '일반헌금': [],
      '특별헌금': [],
      '절기헌금': []
    };

    const getOfferingGroup = (acc: Account) => {
      if (acc.category) return acc.category;
      const name = acc.name;
      if (['주정헌금', '감사헌금', '십일조', '주일헌금'].includes(name)) return '일반헌금';
      if (['건축헌금', '선교헌금', '구제헌금'].includes(name)) return '특별헌금';
      if (['신년감사', '맥추감사', '부활감사', '추수감사', '성탄감사'].includes(name)) return '절기헌금';
      return '일반헌금'; // 디폴트
    };

    revenueAccounts.forEach(acc => {
      const grp = getOfferingGroup(acc);
      if (!groups[grp]) {
        groups[grp] = [];
      }
      groups[grp].push(acc);
    });

    return groups;
  }, [revenueAccounts]);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
    reset
  } = useForm<OfferingFormValues>({
    resolver: zodResolver(offeringFormSchema),
    defaultValues: {
      member_id: initialData?.member_id || 'anonymous',
      offering_type: initialData?.offering_type || revenueAccounts[0]?.name || '주정헌금',
      account_id: initialData?.account_id || revenueAccounts[0]?.id || '401',
      amount: initialData?.amount || undefined as any,
      offering_date: initialData?.offering_date || new Date().toISOString().substring(0, 10),
      note: initialData?.note || '',
    }
  });

  const watchedAccountId = watch('account_id');

  // --- Category & Account Linkage Logic ---
  const [categoryVal, setCategoryVal] = React.useState<string>('');

  const getCategoryForAccountId = (accountId: string, accountsList: Account[]): string => {
    if (!accountId) return '';
    const account = accountsList.find(a => a.id === accountId);
    if (account && account.category) {
      return account.category;
    }
    const name = account?.name || '';
    if (['401', '402', '403'].includes(accountId) || name.includes('주정') || name.includes('십일조') || name.includes('감사헌금') || name.includes('주일')) {
      return '일반헌금';
    }
    if (['404', '405', '406'].includes(accountId) || name.includes('선교') || name.includes('건축') || name.includes('구제')) {
      return '특별헌금';
    }
    if (['411', '412', '413', '414', '415'].includes(accountId) || name.includes('감사') || name.includes('신년') || name.includes('맥추') || name.includes('부활') || name.includes('추수') || name.includes('성탄')) {
      return '절기헌금';
    }
    return '';
  };

  const getAccountIdForCategory = (category: string, accountsList: Account[]): string => {
    if (category === '일반헌금') {
      const found = accountsList.find(a => a.category === '일반헌금' || ['401', '402', '403'].includes(a.id) || a.name.includes('주정') || a.name.includes('십일조') || a.name.includes('감사헌금') || a.name.includes('주일'));
      return found ? found.id : '';
    }
    if (category === '특별헌금') {
      const found = accountsList.find(a => a.category === '특별헌금' || ['404', '405', '406'].includes(a.id) || a.name.includes('선교') || a.name.includes('건축') || a.name.includes('구제'));
      return found ? found.id : '';
    }
    if (category === '절기헌금') {
      const found = accountsList.find(a => a.category === '절기헌금' || ['411', '412', '413', '414', '415'].includes(a.id) || a.name.includes('감사') || a.name.includes('신년') || a.name.includes('맥추') || a.name.includes('부활') || a.name.includes('추수') || a.name.includes('성탄'));
      return found ? found.id : '';
    }
    return '';
  };

  useEffect(() => {
    if (watchedAccountId && revenueAccounts.length > 0) {
      const cat = getCategoryForAccountId(watchedAccountId, revenueAccounts);
      setCategoryVal(cat);
    }
  }, [watchedAccountId, revenueAccounts]);

  const handleCategoryChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newCat = e.target.value;
    setCategoryVal(newCat);
    const targetAccountId = getAccountIdForCategory(newCat, revenueAccounts);
    if (targetAccountId) {
      setValue('account_id', targetAccountId, { shouldValidate: true, shouldDirty: true });
    } else {
      setValue('account_id', '', { shouldValidate: true, shouldDirty: true });
    }
  };

  const watchedDate = watch('offering_date') || new Date().toISOString().substring(0, 10);
  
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

    setValue('offering_date', `${y}-${formattedMonth}-${formattedDay}`, {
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

  const [searchQuery, setSearchQuery] = React.useState('');
  const updateSearchQuery = (val: string) => {
    setSearchQuery(val);
    if (searchInputRef.current) {
      searchInputRef.current.value = val;
    }
  };
  const [isDropdownOpen, setIsDropdownOpen] = React.useState(false);
  const dropdownRef = React.useRef<HTMLDivElement>(null);
  const searchInputRef = React.useRef<HTMLInputElement>(null);
  const noteInputRef = React.useRef<HTMLInputElement>(null);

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

  const isSearchingAnonymous = React.useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (query === '') return false;
    return '무명'.includes(query) || 'anonymous'.includes(query);
  }, [searchQuery]);

  React.useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
      if (calRef.current && !calRef.current.contains(event.target as Node)) {
        setIsCalOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Sync searchQuery with initialData or reset
  React.useEffect(() => {
    if (initialData) {
      if (initialData.member_id && initialData.member_id !== 'anonymous') {
        const m = members.find(x => x.id === initialData.member_id);
        updateSearchQuery(m ? `${m.name} (${m.position})` : '알 수 없는 성도');
      } else {
        updateSearchQuery('');
      }
    } else {
      updateSearchQuery('');
    }
  }, [initialData, members]);

  const filteredMembers = React.useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    
    if (query === '') {
      return [];
    }
    
    return members.filter(m => {
      const nameMatch = m.name.toLowerCase().includes(query);
      const posMatch = m.position && m.position.toLowerCase().includes(query);
      return nameMatch || posMatch;
    });
  }, [members, searchQuery]);

  const handleBlur = () => {
    // 200ms 딜레이를 주어 드롭다운 내 성도 클릭 이벤트가 온전히 동작하도록 지원
    setTimeout(() => {
      setIsDropdownOpen(false);
      
      const query = searchQuery.trim();
      if (query === '') {
        setValue('member_id', 'anonymous', { shouldValidate: true });
        updateSearchQuery('');
        return;
      }

      // 무명 fuzzy 검색 중 포커스 이동 시 자동으로 "무명" 매핑 및 텍스트 갱신
      if (isSearchingAnonymous) {
        setValue('member_id', 'anonymous', { shouldValidate: true });
        updateSearchQuery('무명');
        return;
      }
      
      // 1명 유일 매치 시 (동명이인 없음), 다른 입력 필드로 Tab키 이동 시 이름 자동 완성
      if (filteredMembers.length === 1) {
        const member = filteredMembers[0];
        setValue('member_id', member.id, { shouldValidate: true, shouldDirty: true });
        updateSearchQuery(`${member.name} (${member.position})`);
      } 
      // 다수 매치 시 이름과 정확히 일치하는 성도가 1명 존재하면 자동 매칭 처리 (동명이인 예방 가드)
      else if (filteredMembers.length > 1) {
        const exactMatches = filteredMembers.filter(
          m => m.name.trim().toLowerCase() === query.toLowerCase()
        );
        if (exactMatches.length === 1) {
          const member = exactMatches[0];
          setValue('member_id', member.id, { shouldValidate: true, shouldDirty: true });
          updateSearchQuery(`${member.name} (${member.position})`);
        }
      }
    }, 200);
  };




  // initialData 변경 시 폼 필드 로드 및 리셋
  useEffect(() => {
    if (initialData) {
      reset({
        member_id: initialData.member_id || 'anonymous',
        offering_type: initialData.offering_type,
        account_id: initialData.account_id,
        amount: initialData.amount,
        offering_date: initialData.offering_date,
        note: initialData.note || '',
      });
      if (noteInputRef.current) {
        noteInputRef.current.value = initialData.note || '';
      }
    } else {
      reset({
        member_id: 'anonymous',
        offering_type: revenueAccounts[0]?.name || '주정헌금',
        account_id: revenueAccounts[0]?.id || '401',
        amount: undefined as any,
        offering_date: new Date().toISOString().substring(0, 10),
        note: '',
      });
      if (noteInputRef.current) {
        noteInputRef.current.value = '';
      }
    }
  }, [initialData, reset, revenueAccounts]);

  // 계정과목 변경 시 자동으로 매칭되는 헌금 구분명(offering_type) 업데이트
  useEffect(() => {
    const matchedAcc = revenueAccounts.find(a => a.id === watchedAccountId);
    if (matchedAcc) {
      setValue('offering_type', matchedAcc.name);
    }
  }, [watchedAccountId, revenueAccounts, setValue]);

  const handleFormSubmit = async (data: OfferingFormValues) => {
    const noteVal = noteInputRef.current?.value || '';
    // member_id가 빈 문자열 이거나 'anonymous'이면 null 처리
    const cleanedData = {
      ...data,
      note: noteVal,
      member_id: data.member_id === '' || data.member_id === 'anonymous' ? null : data.member_id,
    };

    const result = await onSubmit(cleanedData);
    if (result.success) {
      reset({
        member_id: 'anonymous',
        offering_type: revenueAccounts[0]?.name || '주정헌금',
        account_id: revenueAccounts[0]?.id || '401',
        amount: undefined as any,
        offering_date: data.offering_date,
        note: '',
      });
      updateSearchQuery('');
      if (noteInputRef.current) {
        noteInputRef.current.value = '';
      }
      
      // 입력 후 엔터키 또는 제출 성공 후 자동으로 이름 칸으로 포커스 복귀
      setTimeout(() => {
        searchInputRef.current?.focus();
      }, 50);
    }
  };

  return (
    <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        
        {/* 성도 검색 및 자동완성 선택 */}
        <div className="relative" ref={dropdownRef}>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
            헌금 성도 검색 <span className="text-slate-500 font-normal">(이름/직분 실시간 검색)</span>
          </label>
          <input
            type="hidden"
            id="member_id"
            {...register('member_id')}
          />
          <input
            ref={searchInputRef}
            type="text"
            onKeyDown={handleKoreanSpacebar}
            onChange={(e) => {
              const val = e.target.value;
              setSearchQuery(val);
              setIsDropdownOpen(val.trim() !== '');
              if (val === '') {
                setValue('member_id', 'anonymous', { shouldValidate: true });
              }
            }}
            onFocus={(e) => {
              e.target.select();
              setIsDropdownOpen(e.target.value.trim() !== '');
            }}
            onBlur={handleBlur}
            placeholder="성도 성명 또는 직분 검색 (예: 김하늘)..."
            disabled={isLoading}
            className="w-full px-4 py-2.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-100 placeholder-slate-550 focus:outline-none focus:ring-2 focus:ring-amber-500 text-sm transition-all duration-200 h-[42px]"
          />
          
          {/* 실시간 필터 자동완성 오버레이 */}
          {isDropdownOpen && searchQuery.trim() !== '' && (
            <div className="absolute z-50 w-full mt-1.5 max-h-56 overflow-y-auto rounded-xl border border-slate-800 bg-slate-950/95 backdrop-blur-md shadow-2xl p-1 text-xs">
              {isSearchingAnonymous && (
                <button
                  type="button"
                  onClick={() => {
                    setValue('member_id', 'anonymous', { shouldValidate: true });
                    updateSearchQuery('무명');
                    setIsDropdownOpen(false);
                  }}
                  className="w-full text-left px-3 py-2.5 rounded-lg hover:bg-slate-900 text-slate-400 hover:text-slate-200 transition font-medium flex justify-between items-center cursor-pointer mb-1"
                >
                  <span>무명 (Anonymous)</span>
                  <span className="text-[10px] text-slate-500">기본값</span>
                </button>
              )}
              
              {filteredMembers.length > 0 ? (
                <div className="border-t border-slate-900 my-1 pt-1">
                  {filteredMembers.map((member) => (
                    <button
                      key={member.id}
                      type="button"
                      onClick={() => {
                        setValue('member_id', member.id, { shouldValidate: true, shouldDirty: true });
                        updateSearchQuery(`${member.name} (${member.position})`);
                        setIsDropdownOpen(false);
                      }}
                      className="w-full text-left px-3 py-2.5 rounded-lg hover:bg-slate-900 text-slate-200 hover:text-amber-500 transition flex items-center justify-between cursor-pointer"
                    >
                      <span className="font-semibold">{member.name}</span>
                      <span className="text-[10px] text-slate-400 px-2 py-0.5 rounded bg-slate-900 border border-slate-850">
                        {member.position}
                      </span>
                    </button>
                  ))}
                </div>
              ) : (
                searchQuery.trim() !== '' && (
                  <div className="px-3 py-3 text-center text-slate-500">
                    일치하는 등록 성도가 없습니다.
                  </div>
                )
              )}
            </div>
          )}
          {errors.member_id && <p className="mt-1.5 text-xs text-red-500">{errors.member_id.message}</p>}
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
            <option value="일반헌금">일반헌금</option>
            <option value="특별헌금">특별헌금</option>
            <option value="절기헌금">절기헌금</option>
          </select>
        </div>

        {/* 헌금 구분 */}
        <div>
          <label htmlFor="account_id" className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
            헌금 구분 <span className="text-amber-500">*</span>
          </label>
          <select
            id="account_id"
            className="w-full px-4 py-2.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-500 text-sm cursor-pointer h-[42px]"
            disabled={isLoading}
            {...register('account_id')}
          >
            {Object.entries(groupedRevenueAccounts).map(([groupName, accList]) => (
              accList.length > 0 && (!categoryVal || categoryVal === groupName) && (
                <optgroup key={groupName} label={groupName} className="bg-slate-950 text-amber-500/90 font-bold">
                  {accList.map((acc) => (
                    <option key={acc.id} value={acc.id} className="text-slate-200 font-normal">
                      {acc.name}
                    </option>
                  ))}
                </optgroup>
              )
            ))}
          </select>
          {errors.account_id && <p className="mt-1.5 text-xs text-red-500">{errors.account_id.message}</p>}
        </div>

        {/* 헌금 수납 금액 */}
        <div>
          <label htmlFor="amount" className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
            금액 (원) <span className="text-amber-500">*</span>
          </label>
          <input
            id="amount"
            type="number"
            className={`w-full px-4 py-2.5 rounded-lg bg-slate-900 border ${
              errors.amount ? 'border-red-500 focus:ring-red-500' : 'border-slate-800 focus:ring-amber-500'
            } text-slate-100 placeholder-slate-555 focus:outline-none focus:ring-2 transition-all duration-200 text-sm font-mono h-[42px]`}
            placeholder="예: 200000"
            disabled={isLoading}
            onFocus={(e) => e.target.select()}
            {...register('amount', { valueAsNumber: true })}
          />
          {errors.amount && <p className="mt-1.5 text-xs text-red-500">{errors.amount.message}</p>}
        </div>

        {/* 수납 일자 */}
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
            수납 일자 <span className="text-amber-500">*</span>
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
                <input type="hidden" {...register('offering_date')} />
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() => setIsCalOpen(!isCalOpen)}
                  className={`w-full px-3 py-2.5 rounded-lg bg-slate-900 border ${
                    errors.offering_date ? 'border-red-500 focus:ring-red-500' : 'border-slate-800 focus:ring-amber-500'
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
                              setValue('offering_date', `${y}-${m}-${d}`, {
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
          {errors.offering_date && <p className="mt-1.5 text-xs text-red-500">{errors.offering_date.message}</p>}
        </div>

        {/* 기도제목 / 비고 */}
        <div className="col-span-1 md:col-span-2">
          <label htmlFor="note" className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
            기도제목 / 비고
          </label>
          <input
            id="note"
            type="text"
            {...register('note')}
            ref={(e) => {
              register('note').ref(e);
              noteInputRef.current = e;
            }}
            onKeyDown={handleKoreanSpacebar}
            className={`w-full px-4 py-2.5 rounded-lg bg-slate-900 border ${
              errors.note ? 'border-red-500 focus:ring-red-500' : 'border-slate-800 focus:ring-amber-500'
            } text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 transition-all duration-200 text-sm h-[42px]`}
            placeholder="기도제목을 자유롭게 입력하세요 (기명 시 연대 표시)..."
            disabled={isLoading}
          />
          {errors.note && <p className="mt-1.5 text-xs text-red-500">{errors.note.message}</p>}
        </div>
      </div>

      {/* 액션 버튼 */}
      <div className="flex justify-end gap-3 pt-4 border-t border-slate-900">
        {initialData && onDelete && (
          <button
            type="button"
            onClick={() => {
              if (confirm(`정말로 이 헌금 수납 기록을 삭제하시겠습니까? (장부 분개 전표도 소멸됩니다)`)) {
                onDelete(initialData.id);
              }
            }}
            disabled={isLoading}
            className="mr-auto px-4 py-2.5 rounded-lg bg-red-950/40 hover:bg-red-950 border border-red-900/30 hover:border-red-700 text-red-200 font-bold transition text-xs flex items-center gap-1 cursor-pointer"
          >
            🗑️ 수납 삭제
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
          className="px-6 py-2.5 rounded-lg bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-bold focus:outline-none focus:ring-2 focus:ring-amber-500 focus:ring-offset-2 focus:ring-offset-slate-950 transition-all duration-200 text-sm shadow-lg shadow-amber-500/10 cursor-pointer"
        >
          {isLoading ? '저장 중...' : initialData ? '수정 완료' : '헌금 수납 기록'}
        </button>
      </div>
    </form>
  );
}
