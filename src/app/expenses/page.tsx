'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { getAccounts, getExpenses, createExpense, updateExpense, deleteExpense, createExpensesBatch, getLocalIpAddress, getLatestPendingReceiptAction } from '@/features/finance/actions/finance-actions';
import { getChurchInfo } from '@/features/settings/actions/settings-actions';
import ExpenseTable from '@/features/finance/components/expense-table';
import ExpenseForm from '@/features/finance/components/expense-form';
import ExpenseImportModal from '@/features/finance/components/expense-import-modal';
import ExpenseBatchModal from '@/features/finance/components/expense-batch-modal';
import { ExpenseFormValues, Expense } from '@/features/finance/schemas/expense-schema';
import { CreditCard, Filter, X, RefreshCw, AlertCircle, Loader2, Lock, FileSpreadsheet, Smartphone, QrCode, Wifi, Check } from 'lucide-react';
import { handleKoreanSpacebar } from '@/lib/keyboard';

const getExpenseCategory = (accountId: string, accountName: string): string => {
  const name = accountName || '';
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
  return '관리/운영';
};

export default function ExpensesPage() {
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState('');
  const searchTermInputRef = React.useRef<HTMLInputElement>(null);
  const updateSearchTerm = (val: string) => {
    setSearchTerm(val);
    if (searchTermInputRef.current) {
      searchTermInputRef.current.value = val;
    }
  };

  const [typeFilter, setTypeFilter] = useState('ALL');
  
  // 입력창 및 목록 접기/열기 상태
  const [showForm, setShowForm] = useState(true);
  const [showList, setShowList] = useState(true);
  
  const [isExcelModalOpen, setIsExcelModalOpen] = useState(false);
  const [isBatchModalOpen, setIsBatchModalOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);

  // --- Smartphone Pairing States ---
  const [isQrModalOpen, setIsQrModalOpen] = useState(false);
  const [localIp, setLocalIp] = useState('localhost');
  const [syncedReceipt, setSyncedReceipt] = useState<{
    description: string;
    amount: number;
    transaction_date: string;
    spender: string;
    isSimulated: boolean;
  } | null>(null);
  const [qrStatus, setQrStatus] = useState<'waiting' | 'paired' | 'success'>('waiting');

  // 상단 입력 폼 내부 지출 기록 검색 불러오기용 상태
  const [expenseSearchQuery, setExpenseSearchQuery] = useState('');
  const expenseSearchInputRef = React.useRef<HTMLInputElement>(null);
  const updateExpenseSearchQuery = (val: string) => {
    setExpenseSearchQuery(val);
    if (expenseSearchInputRef.current) {
      expenseSearchInputRef.current.value = val;
    }
  };
  const [showExpenseSearchResults, setShowExpenseSearchResults] = useState(false);

  // 행정 권한 시뮬레이터 연동
  const [role, setRole] = useState<string>('super_admin');
  const [mounted, setMounted] = useState(false);

  const [tunnelUrl, setTunnelUrl] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 4000);
  };

  useEffect(() => {
    setMounted(true);
    const savedRole = localStorage.getItem('simulated_role') || 'super_admin';
    setRole(savedRole);

    // PC 로컬 네트워크 IP 감지
    getLocalIpAddress().then((ip) => {
      setLocalIp(ip);
    });

    // 외부 접속용 로컬 터널 URL 감지
    fetch('/tunnel-url.txt')
      .then((res) => {
        if (res.ok) return res.text();
        return '';
      })
      .then((text) => {
        const url = text.trim();
        if (url && url.startsWith('http')) {
          setTunnelUrl(url);
        }
      })
      .catch(() => {});
  }, []);

  // 접속중인 환경에 최적화된 모바일 접속 주소 생성 헬퍼
  const getMobileUrl = () => {
    if (typeof window === 'undefined' || !mounted) return '';
    
    const hostname = window.location.hostname;
    // Vercel 등 실제 도메인 배포 환경인 경우 (localhost나 사설 IP가 아닌 경우)
    const isLocal = hostname === 'localhost' || hostname === '127.0.0.1' || hostname.startsWith('192.168.') || hostname.startsWith('10.');
    
    if (!isLocal) {
      return `${window.location.origin}/expenses/mobile?v=3`;
    }
    
    // 로컬 개발 환경인 경우
    if (tunnelUrl) {
      return `${tunnelUrl}/expenses/mobile?v=3`;
    }
    return `http://${localIp}:3000/expenses/mobile?v=3`;
  };

  // 스마트폰 연동 상시 백그라운드 폴링 메커니즘 (Magic Sync 지원)
  useEffect(() => {
    if (!mounted) return;

    const interval = setInterval(async () => {
      // 이미 성공 연동 화면을 렌더링 중이면 중복 폴링 차단
      if (qrStatus === 'success') return;

      try {
        const res = await getLatestPendingReceiptAction();
        if (res.success && res.data) {
          // 영수증 수신 성공!
          setShowForm(true);
          setSyncedReceipt(res.data);

          if (isQrModalOpen) {
            setQrStatus('success');
            clearInterval(interval);
            setTimeout(() => {
              setIsQrModalOpen(false);
              setSyncedReceipt(null);
            }, 1500);
          } else {
            // QR 모달이 닫혀있는 평시 백그라운드 상태에서 수신된 경우
            showToast("영수증을 성공적으로 수신하여 입력란을 채웠습니다!");
            
            // syncedReceipt를 500ms 후에 비워서 폼 바인딩 완료 후 폴링 루프를 대기 상태로 되돌림
            setTimeout(() => {
              setSyncedReceipt(null);
            }, 500);
          }
        }
      } catch (err) {
        console.error('Error polling pending receipt:', err);
      }
    }, 2500);

    return () => clearInterval(interval);
  }, [mounted, isQrModalOpen, qrStatus]);

  // 1. 계정과목 명단 패치
  const { data: accounts = [] } = useQuery({
    queryKey: ['accounts-list-for-expenses'],
    queryFn: () => getAccounts()
  });

  const { data: churchInfo } = useQuery({
    queryKey: ['church-info'],
    queryFn: () => getChurchInfo()
  });

  // 2. 지출 대장 로드 (TanStack Query)
  const { data: expenses = [], isLoading, refetch, isFetching } = useQuery({
    queryKey: ['expenses'],
    queryFn: () => getExpenses()
  });

  const totalCount = expenses.length;

  // 상단 입력창 내 지출 검색 불러오기용 필터링
  const filteredSearchExpenses = React.useMemo(() => {
    if (!expenseSearchQuery.trim()) return [];
    return expenses.filter(e => 
      (e.description || '').toLowerCase().includes(expenseSearchQuery.toLowerCase()) ||
      (e.account_name || '').toLowerCase().includes(expenseSearchQuery.toLowerCase())
    );
  }, [expenses, expenseSearchQuery]);

  // 3. 지출 등록 Mutation
  const createMutation = useMutation({
    mutationFn: (values: ExpenseFormValues) => createExpense(values),
    onSuccess: (res) => {
      if (res.success) {
        queryClient.invalidateQueries({ queryKey: ['expenses'] });
        queryClient.invalidateQueries({ queryKey: ['journal-entries'] });
        queryClient.invalidateQueries({ queryKey: ['ledger-summary'] });
        queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
        setFormError(null);
      } else {
        setFormError(res.error || '지출 등록 처리에 실패했습니다.');
      }
    }
  });

  // 4. 지출 수정 Mutation
  const updateMutation = useMutation({
    mutationFn: ({ id, values }: { id: string; values: ExpenseFormValues }) => updateExpense(id, values),
    onSuccess: (res) => {
      if (res.success) {
        queryClient.invalidateQueries({ queryKey: ['expenses'] });
        queryClient.invalidateQueries({ queryKey: ['journal-entries'] });
        queryClient.invalidateQueries({ queryKey: ['ledger-summary'] });
        queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
        setEditingExpense(null);
        setFormError(null);
      } else {
        setFormError(res.error || '지출 정보 수정에 실패했습니다.');
      }
    }
  });

  // 5. 지출 내역 삭제 Mutation
  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteExpense(id),
    onSuccess: (res) => {
      if (res.success) {
        queryClient.invalidateQueries({ queryKey: ['expenses'] });
        queryClient.invalidateQueries({ queryKey: ['journal-entries'] });
        queryClient.invalidateQueries({ queryKey: ['ledger-summary'] });
        queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      }
    }
  });

  // 5.5 엑셀 일괄 등록 완료 핸들러
  const handleExcelImport = async (expensesList: ExpenseFormValues[]) => {
    try {
      const res = await createExpensesBatch(expensesList);
      if (res.success) {
        queryClient.invalidateQueries({ queryKey: ['expenses'] });
        queryClient.invalidateQueries({ queryKey: ['journal-entries'] });
        queryClient.invalidateQueries({ queryKey: ['ledger-summary'] });
        queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      }
      return res;
    } catch (e) {
      return { success: false, error: '서버와 통신하는 중 에러가 발생했습니다.' };
    }
  };

  // 실시간 필터링 적용
  const filteredExpenses = useMemo(() => {
    return expenses.filter(e => {
      const matchSearch = 
        (e.description || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (e.spender || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        getExpenseCategory(e.account_id, e.account_name).toLowerCase().includes(searchTerm.toLowerCase());
      
      const matchType = typeFilter === 'ALL' || e.account_id === typeFilter;
      
      return matchSearch && matchType;
    });
  }, [expenses, searchTerm, typeFilter]);

  // 통계 계산
  const stats = useMemo(() => {
    let totalAmt = 0;
    let wnMTotal = 0;
    let adminTotal = 0;
    let eduTotal = 0;
    let welfareTotal = 0;

    expenses.forEach(e => {
      const amt = Number(e.amount || 0);
      totalAmt += amt;
      if (e.account_id === '501') wnMTotal += amt;
      else if (e.account_id === '502') adminTotal += amt;
      else if (e.account_id === '503') eduTotal += amt;
      else if (e.account_id === '504') welfareTotal += amt;
    });

    return {
      totalAmt,
      wnMTotal,
      adminTotal,
      eduTotal,
      welfareTotal
    };
  }, [expenses]);

  const handleFormSubmit = async (values: ExpenseFormValues) => {
    setFormError(null);
    try {
      if (editingExpense) {
        const res = await updateMutation.mutateAsync({ id: editingExpense.id, values });
        return { success: res.success, error: res.error };
      } else {
        const res = await createMutation.mutateAsync(values);
        return { success: res.success, error: res.error };
      }
    } catch (e) {
      return { success: false, error: '서버와 통신하는 중 에러가 발생했습니다.' };
    }
  };

  const openEditModal = (expense: Expense) => {
    setEditingExpense(expense);
    setFormError(null);
    setShowForm(true);
    setTimeout(() => {
      document.getElementById('expense-form-container')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);
  };

  const handleDeleteExpense = (id: string) => {
    deleteMutation.mutate(id);
  };

  const handleCancelForm = () => {
    setEditingExpense(null);
    setFormError(null);
  };

  // 비용 계정과목만 추출 (필터용)
  const expenseAccounts = useMemo(() => {
    return accounts.filter(a => a.type === 'expense');
  }, [accounts]);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-amber-500/30 selection:text-amber-200">
      
      {/* 🏛️ 고격조 상단 헤더 */}
      <header className="border-b border-slate-900 bg-slate-950/80 backdrop-blur-md sticky top-0 z-10 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="h-10 w-10 rounded-xl bg-amber-500/10 text-amber-500 border border-amber-500/20 flex items-center justify-center text-xl shadow-lg">
            ⛪
          </span>
          <div>
            <h1 className="text-base md:text-lg font-bold text-slate-100 flex items-center gap-2">
              {churchInfo?.church_name || '하늘빛교회'} 통합 행정 ERP
            </h1>
            <span className="text-[10px] text-slate-400 block tracking-wider uppercase font-semibold">
              Church Administration Management
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {mounted && (
            <span className="px-2 py-0.5 rounded text-[9px] font-black border uppercase tracking-wider bg-slate-900/80 text-slate-355 border-slate-800">
              {role === 'super_admin' ? '최고관리자' : role === 'finance_admin' ? '재정부장' : role === 'crm_admin' ? '교적담당자' : '일반사역자'}
            </span>
          )}
          <Link
            href="/"
            className="px-4 py-2 text-xs rounded-lg border border-slate-800 text-slate-400 hover:text-slate-200 hover:bg-slate-900 transition font-medium"
          >
            대시보드 홈
          </Link>
          <Link
            href="/settings"
            className="px-4 py-2 text-xs rounded-lg border border-slate-800 hover:border-slate-700 text-amber-500 hover:text-amber-400 hover:bg-slate-900/60 transition font-bold flex items-center gap-1 cursor-pointer"
          >
            ⚙️ 설정
          </Link>
        </div>
      </header>

      {/* 메인 콘텐츠 영역 */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-6 md:p-8 space-y-8 relative">
        {mounted && (role === 'crm_admin' || role === 'staff') && (
          <div className="absolute inset-0 bg-[#07090e]/85 backdrop-blur-md border border-slate-900 rounded-3xl z-20 flex flex-col items-center justify-center text-center p-6 gap-4">
            <div className="h-14 w-14 rounded-2xl bg-red-500/10 border border-red-500/20 text-red-500 flex items-center justify-center shadow-lg">
              <Lock className="h-6 w-6" />
            </div>
            <h3 className="text-lg font-black text-slate-100">재정 정보 접근 제한</h3>
            <p className="text-xs text-slate-400 max-w-md leading-relaxed">
              귀하는 현재 <strong>{role === 'crm_admin' ? '교적담당자 (CRM Admin)' : '일반사역자 (Staff)'}</strong> 등급으로 로그인 중입니다.<br />
              이 등급은 교회 재정 지출 대장을 열람하거나 기입할 수 있는 권한이 통제됩니다.
            </p>
            <Link 
              href="/settings" 
              className="px-4 py-2 rounded-xl bg-slate-900 border border-slate-850 hover:border-slate-700 text-slate-350 hover:text-slate-100 font-bold text-xs tracking-wider transition shadow-xl"
            >
              시뮬레이터에서 권한 변경하기
            </Link>
          </div>
        )}
        
        {/* 상단 타이틀 */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-1.5">
            <h2 className="text-2xl font-black text-slate-100 tracking-tight flex items-center gap-2.5">
              <CreditCard className="h-7 w-7 text-red-400" />
              지출 수납 관리 대장 (Expenditures Ledger)
            </h2>
            <p className="text-slate-400 text-xs md:text-sm">
              교회의 모든 부서별 예산 집행(지출) 내역 대장입니다. 입력 시 회계 원장에 복식 차대 분개 전표가 자동으로 포스팅됩니다.
            </p>
          </div>

          <div className="flex items-center gap-3">
            {(!mounted || (role !== 'crm_admin' && role !== 'staff')) && (
              <>
                <button
                  onClick={() => {
                    setShowForm(true); // QR 기동과 함께 입력 폼을 펼쳐 보여줌
                    setIsQrModalOpen(true);
                  }}
                  className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-850 border border-slate-850 hover:border-slate-700 text-amber-500 hover:text-amber-400 font-bold text-xs shadow-xl flex items-center gap-2 cursor-pointer transition transform hover:-translate-y-0.5"
                >
                  <Smartphone className="h-4 w-4 text-amber-500" />
                  스마트폰 연동 촬영
                </button>

                <button
                  onClick={() => setIsBatchModalOpen(true)}
                  className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500/10 to-amber-600/10 hover:from-amber-500/20 hover:to-amber-600/20 border border-amber-500/30 hover:border-amber-500/50 text-amber-400 font-bold text-xs shadow-xl flex items-center gap-2 cursor-pointer transition transform hover:-translate-y-0.5"
                >
                  🔄 일괄 수정 (Batch)
                </button>

                <button
                  onClick={() => setIsExcelModalOpen(true)}
                  className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-850 border border-slate-850 hover:border-slate-700 text-slate-355 hover:text-slate-100 font-bold text-xs shadow-xl flex items-center gap-2 cursor-pointer transition transform hover:-translate-y-0.5"
                >
                  <FileSpreadsheet className="h-4 w-4 text-emerald-400" />
                  Excel 일괄 가져오기
                </button>

                <button
                  onClick={() => {
                    setShowForm(!showForm);
                    if (!showForm) {
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }
                  }}
                  className={`px-4 py-2.5 rounded-xl border text-xs font-bold transition flex items-center gap-2 cursor-pointer shadow-xl ${
                    showForm
                      ? 'border-slate-800 bg-slate-900/60 text-slate-350 hover:bg-slate-800'
                      : 'border-amber-500/20 bg-amber-500/5 text-amber-500 hover:bg-amber-500/10'
                  }`}
                >
                  ✍️ {showForm ? '입력창 접기' : '입력창 펼치기'}
                </button>

                <button
                  onClick={() => setShowList(!showList)}
                  className={`px-4 py-2.5 rounded-xl border text-xs font-bold transition flex items-center gap-2 cursor-pointer shadow-xl ${
                    showList
                      ? 'border-slate-800 bg-slate-900/60 text-slate-350 hover:bg-slate-800'
                      : 'border-blue-500/20 bg-blue-500/5 text-blue-400 hover:bg-blue-500/10'
                  }`}
                >
                  📋 {showList ? '목록 감추기' : '목록 보기'}
                </button>
              </>
            )}
          </div>
        </div>

        {/* 📊 1. 지출 요약 위젯 카드 */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: '총 지출 건수', value: `${totalCount}건`, trend: '전체 지출 전표 기준', desc: '누적 완료 상태', color: 'text-amber-500' },
            { label: '누적 지출 집행 총액', value: `₩${stats.totalAmt.toLocaleString()}원`, trend: '실시간 애그리게이션', desc: '장부 비용 계정 합산치', color: 'text-rose-400' },
            { label: '예배선교비 (501)', value: `₩${stats.wnMTotal.toLocaleString()}원`, trend: '예배/선교/음향/자료', desc: '예배 계정과목 지출', color: 'text-sky-400' },
            { label: '교회관리비 (502)', value: `₩${stats.adminTotal.toLocaleString()}원`, trend: '시설/관리/임대료/공과금', desc: '교회 관리계정 지출', color: 'text-violet-400' }
          ].map((stat, idx) => (
            <div 
              key={idx}
              className="p-5 rounded-2xl border border-slate-900 bg-slate-950/20 backdrop-blur-md flex items-center justify-between group hover:border-slate-800 hover:bg-slate-950/40 transition duration-300 relative overflow-hidden"
            >
              <div className="space-y-1.5 z-10">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">{stat.label}</span>
                <strong className="text-base md:text-lg font-bold text-slate-100 block font-mono tracking-tight">{stat.value}</strong>
                <span className="text-[9px] text-slate-400 font-semibold block">
                  <span className={`inline-block font-semibold ${stat.color}`}>{stat.trend}</span> &bull; {stat.desc}
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* 1. 입력 서식 영역 (상시 노출) */}
        {showForm && (!mounted || (role !== 'crm_admin' && role !== 'staff')) && (
          <div id="expense-form-container" className="p-6 md:p-8 rounded-3xl border border-slate-900 bg-slate-950/40 backdrop-blur-md space-y-6">
            <div className="flex justify-between items-center border-b border-slate-900 pb-4">
              <div>
                <h3 className="text-base md:text-lg font-bold text-slate-100 flex items-center gap-2">
                  <span>⛪</span> {editingExpense ? '지출 기록 전표 수정' : '신규 지출 수납 등록'}
                </h3>
                <span className="text-[10px] text-slate-400 block tracking-wider mt-0.5">
                  {editingExpense ? '기존에 결산 처리된 지출 정보를 정밀하게 수정하고 복식 장부 분개를 업데이트합니다.' : '지출 전표를 기입하면, 회계 원장에 복식 차변(비용)/대변(자산)으로 안전하게 이중 마운트 처리됩니다.'}
                </span>
              </div>
              <div className="flex gap-2">
                {editingExpense && (
                  <button
                    onClick={handleCancelForm}
                    className="px-3 py-1.5 rounded-lg border border-red-500/20 hover:border-red-500/40 bg-red-500/5 text-red-400 hover:text-red-300 font-semibold text-[10.5px] cursor-pointer transition"
                  >
                    수정 취소 (신규 등록으로 복귀)
                  </button>
                )}
                <button
                  onClick={() => setShowForm(false)}
                  className="px-3 py-1.5 rounded-lg border border-slate-800 hover:border-slate-700 bg-slate-900/60 text-slate-400 hover:text-slate-200 font-semibold text-[10.5px] cursor-pointer transition"
                >
                  입력창 접기 ✕
                </button>
              </div>
            </div>

            {/* 실시간 지출 기록 검색 불러오기 슬롯 */}
            <div className="p-4 rounded-2xl bg-slate-900/40 border border-slate-850 relative">
              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                <label className="text-xs font-bold text-slate-350 min-w-[100px] shrink-0">
                  🔍 지출 수납 검색
                </label>
                <div className="relative flex-1">
                  <input
                    ref={expenseSearchInputRef}
                    type="text"
                    onKeyDown={handleKoreanSpacebar}
                    onChange={(e) => {
                      setExpenseSearchQuery(e.target.value);
                      setShowExpenseSearchResults(true);
                    }}
                    onFocus={() => setShowExpenseSearchResults(true)}
                    placeholder="불러오실 지출 적요 내용 또는 계정과목을 입력하세요..."
                    className="w-full px-4 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 placeholder-slate-600 text-xs focus:outline-none focus:ring-2 focus:ring-amber-500 transition duration-150 h-[38px]"
                  />
                
                {/* 검색 결과 드롭다운 레이어 */}
                {showExpenseSearchResults && expenseSearchQuery.trim() && (
                  <>
                    <div 
                      onClick={() => setShowExpenseSearchResults(false)}
                      className="fixed inset-0 z-20"
                    />
                    <div className="absolute left-0 right-0 mt-1 max-h-48 overflow-y-auto rounded-xl border border-slate-800 bg-slate-950 shadow-2xl z-30 divide-y divide-slate-900/80">
                      {filteredSearchExpenses.length > 0 ? (
                        filteredSearchExpenses.map((e) => (
                          <button
                            key={e.id}
                            type="button"
                            onClick={() => {
                              openEditModal(e);
                              updateExpenseSearchQuery('');
                              setShowExpenseSearchResults(false);
                            }}
                            className="w-full px-4 py-2.5 text-left text-xs text-slate-350 hover:text-slate-100 hover:bg-slate-900/70 transition flex justify-between items-center cursor-pointer"
                          >
                            <span className="font-bold flex items-center gap-1.5">
                              💸 {e.description} 
                              <span className="px-1.5 py-0.5 rounded text-[9px] bg-slate-900 border border-slate-800 text-slate-400 font-normal">
                                {e.account_name}
                              </span>
                            </span>
                            <span className="text-[10px] text-slate-500 font-mono">
                              ₩{e.amount.toLocaleString()}원 | {e.transaction_date}
                            </span>
                          </button>
                        ))
                      ) : (
                        <div className="px-4 py-3 text-xs text-slate-500 text-center font-semibold">
                          검색 결과가 없습니다.
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>

            {formError && (
              <div className="p-3.5 rounded-xl border border-red-500/20 bg-red-500/5 text-xs text-red-400 font-semibold">
                ⚠️ {formError}
              </div>
            )}

            <ExpenseForm
              accounts={accounts}
              initialData={editingExpense}
              syncedData={syncedReceipt}
              onSubmit={handleFormSubmit}
              onCancel={handleCancelForm}
              onDelete={handleDeleteExpense}
              isLoading={createMutation.isPending || updateMutation.isPending}
            />
          </div>
        )}

        {/* 입력창이 접혀 있을 때의 미니 안내 슬롯 */}
        {!showForm && (!mounted || (role !== 'crm_admin' && role !== 'staff')) && (
          <div className="p-4 rounded-2xl border border-slate-900 bg-slate-950/20 flex justify-between items-center">
            <div className="flex items-center gap-2.5 text-xs text-slate-450">
              <span>✍️</span>
              <span>지출 등록 입력창이 접혀 있습니다.</span>
            </div>
            <button
              onClick={() => setShowForm(true)}
              className="px-4 py-1.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-500 hover:bg-amber-500/20 text-xs font-bold transition cursor-pointer"
            >
              입력창 펼치기
            </button>
          </div>
        )}

        {/* 2. 지출 대장 목록 영역 */}
        {showList ? (
          <div className="space-y-4">
            {/* 실시간 필터 및 검색 컨트롤 */}
            <div className="p-4 rounded-2xl border border-slate-900 bg-slate-950/40 backdrop-blur-md flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
                {/* 부분 검색 */}
                <div className="relative w-full sm:w-64">
                  <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500 text-sm">
                    🔍
                  </span>
                  <input
                    ref={searchTermInputRef}
                    type="text"
                    onKeyDown={handleKoreanSpacebar}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="지출 적요 또는 지출자 검색..."
                    className="w-full pl-9 pr-4 py-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-200 placeholder-slate-500 text-xs focus:outline-none focus:ring-2 focus:ring-amber-500 transition duration-200"
                  />
                  {searchTerm && (
                    <button
                      onClick={() => updateSearchTerm('')}
                      className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-500 hover:text-slate-300"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>

                {/* 지출 구분 필터 */}
                <div className="flex items-center gap-1.5 w-full sm:w-auto">
                  <Filter className="h-3 w-3 text-slate-500" />
                  <select
                    value={typeFilter}
                    onChange={(e) => setTypeFilter(e.target.value)}
                    className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 focus:outline-none focus:ring-2 focus:ring-amber-500 text-xs cursor-pointer w-full sm:w-auto"
                  >
                    <option value="ALL">전체 지출 종류</option>
                    {expenseAccounts.map(acc => (
                      <option key={acc.id} value={acc.id}>{acc.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <button
                  onClick={() => refetch()}
                  disabled={isFetching}
                  className="p-2 rounded-xl bg-slate-900 border border-slate-850 hover:bg-slate-800 text-slate-400 hover:text-slate-200 disabled:opacity-40 transition cursor-pointer"
                  title="새로고침"
                >
                  <RefreshCw className={`h-4 w-4 ${isFetching ? 'animate-spin' : ''}`} />
                </button>
              </div>
            </div>

            {/* 명부 본체 */}
            {isLoading ? (
              <div className="h-[520px] rounded-2xl border border-slate-900 bg-slate-950/20 backdrop-blur-md flex flex-col items-center justify-center gap-3">
                <Loader2 className="h-8 w-8 animate-spin text-amber-500" />
                <span className="text-xs text-slate-500">지출 전표 수급 및 계정 해시 매칭 중...</span>
              </div>
            ) : (
              <ExpenseTable
                rowData={filteredExpenses}
                onDelete={handleDeleteExpense}
                onEdit={openEditModal}
              />
            )}
          </div>
        ) : (
          <div className="p-12 rounded-3xl border border-slate-900 bg-slate-950/20 text-center space-y-3">
            <span className="text-3xl block">📋</span>
            <h4 className="text-sm font-bold text-slate-350">지출 수납 목록 대장이 접혀 있는 상태입니다.</h4>
            <p className="text-xs text-slate-500">신속한 데이터 기입을 위해 대장 목록이 가려져 있습니다.</p>
            <button
              onClick={() => setShowList(true)}
              className="px-5 py-2.5 rounded-xl bg-slate-900 border border-slate-850 hover:border-slate-700 text-slate-300 font-bold text-xs transition cursor-pointer"
            >
              📋 전체 지출 명록 펼치기
            </button>
          </div>
        )}
      </main>

      {/* Excel 일괄 복사 가져오기 모달 */}
      {isExcelModalOpen && (
        <ExpenseImportModal
          accounts={accounts}
          onClose={() => setIsExcelModalOpen(false)}
          onImportComplete={handleExcelImport}
        />
      )}

      {/* 지출 일괄 수정 모달 */}
      {isBatchModalOpen && (
        <ExpenseBatchModal
          expenses={expenses}
          currentSearchTerm={searchTerm}
          currentTypeFilter={typeFilter}
          accounts={accounts}
          onClose={() => setIsBatchModalOpen(false)}
          onSuccess={() => refetch()}
        />
      )}

      {/* 📱 스마트폰 연동 QR 페어링 모달 */}
      {isQrModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#07090e]/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-3xl border border-slate-900 bg-slate-950/80 p-6 shadow-2xl relative overflow-hidden animate-fade-in">
            {/* 상단 닫기 */}
            <button
              onClick={() => setIsQrModalOpen(false)}
              className="absolute top-4 right-4 text-slate-500 hover:text-slate-200 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>

            {/* 본문 */}
            <div className="text-center space-y-5 py-4">
              <div className="mx-auto w-12 h-12 rounded-xl bg-amber-500/10 text-amber-500 border border-amber-500/20 flex items-center justify-center shadow-lg">
                <Smartphone className="h-6 w-6" />
              </div>
              
              <div className="space-y-1">
                <h3 className="text-base font-black text-slate-100 flex items-center justify-center gap-1.5">
                  스마트폰 카메라 연동
                </h3>
                <p className="text-[11px] text-slate-400 leading-relaxed px-4">
                  {getMobileUrl().startsWith('https://') 
                    ? '실물 영수증을 휴대폰 카메라로 즉석 촬영하여 업로드하려면 아래 QR 코드를 스캔하세요. (외부 LTE/5G 접속 지원)'
                    : '실물 영수증을 휴대폰 카메라로 즉석 촬영하여 업로드하려면, 같은 와이파이(Wi-Fi) 망에서 아래 QR 코드를 스캔하세요.'}
                </p>
              </div>

              {/* QR Code 이미지 컨테이너 */}
              <div className="relative mx-auto w-48 h-48 rounded-2xl overflow-hidden border border-slate-800 bg-slate-950 flex items-center justify-center shadow-lg">
                {qrStatus === 'success' ? (
                  <div className="flex flex-col items-center justify-center gap-2 animate-fade-in">
                    <div className="w-12 h-12 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center justify-center">
                      <Check className="h-6 w-6 stroke-[3]" />
                    </div>
                    <span className="text-xs font-bold text-emerald-400">영수증 수신 완료!</span>
                  </div>
                ) : (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={`https://api.qrserver.com/v1/create-qr-code/?size=192x192&data=${encodeURIComponent(getMobileUrl())}&color=f59e0b&bgcolor=020617`}
                      alt="Pairing QR Code"
                      className="w-full h-full object-contain p-2"
                    />
                  </>
                )}
              </div>

              <div className="flex items-center justify-center gap-2 text-[10px] text-slate-500">
                <Wifi className="h-3.5 w-3.5 text-slate-400 animate-pulse" />
                <span>접속 주소: {getMobileUrl()}</span>
              </div>

              {qrStatus === 'waiting' && (
                <div className="pt-2">
                  <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-900 border border-slate-850 text-[10px] font-bold text-amber-500 animate-pulse shadow-sm">
                    <Loader2 className="h-3 w-3 animate-spin" /> 스마트폰 촬영 신호 대기 중...
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 실시간 백그라운드 스마트폰 영수증 수신 알림 Toast */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 px-5 py-4 rounded-2xl border border-amber-500/20 bg-slate-950/90 text-amber-400 text-xs font-bold shadow-2xl flex items-center gap-3 animate-fade-in backdrop-blur-md">
          <span className="h-6 w-6 rounded-lg bg-amber-500/10 text-amber-500 border border-amber-500/20 flex items-center justify-center text-xs shadow-inner">
            📱
          </span>
          <div>
            <p className="text-slate-100 font-extrabold text-[11px] leading-tight">스마트폰 영수증 자동 연동</p>
            <span className="text-[10px] text-slate-400 font-medium">{toastMessage}</span>
          </div>
          <button 
            onClick={() => setToastMessage(null)}
            className="text-slate-500 hover:text-slate-200 ml-2 text-[10px] font-bold p-1 cursor-pointer transition"
          >
            ✕
          </button>
        </div>
      )}
    </div>
  );
}
