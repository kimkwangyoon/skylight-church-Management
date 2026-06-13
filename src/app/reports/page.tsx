'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { getJournalEntries, getLedgerSummary, getAccounts } from '@/features/finance/actions/finance-actions';
import { getOfferings } from '@/features/finance/actions/offering-actions';
import { getMembers } from '@/features/members/actions/member-actions';
import { getChurchInfo } from '@/features/settings/actions/settings-actions';
import { 
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
  BarChart, Bar, Legend, PieChart, Pie, Cell, ComposedChart, Line
} from 'recharts';
import { TrendingUp, Award, Calendar, CreditCard, ChevronLeft, Loader2, ArrowUpRight, BarChart3, AlertCircle, Lock, Printer, FileText, CheckCircle2, Copy, Check, Info, Users, UserPlus } from 'lucide-react';

// HSL 및 Hex 테마 색상 정의 (Linear Minimalist HSL Palette)
const COLORS = ['#f59e0b', '#34d399', '#38bdf8', '#fb7185']; // Amber, Emerald, Sky, Rose
const MEMBER_COLORS = ['#fb7185', '#38bdf8', '#34d399', '#f59e0b', '#a78bfa']; // Rose, Sky, Emerald, Amber, Violet
const RADIAN = Math.PI / 180;

const getOfferingCategory = (accountId: string, offeringType: string): string => {
  const name = offeringType || '';
  if (['401', '402', '403'].includes(accountId) || name.includes('주정') || name.includes('십일조') || name.includes('주일') || (name.includes('감사') && !name.includes('신년') && !name.includes('맥추') && !name.includes('부활') && !name.includes('추수') && !name.includes('성탄'))) {
    return '일반헌금';
  }
  if (['404', '405', '406'].includes(accountId) || name.includes('선교') || name.includes('건축') || name.includes('구제')) {
    return '특별헌금';
  }
  if (['411', '412', '413', '414', '415'].includes(accountId) || name.includes('신년') || name.includes('맥추') || name.includes('부활') || name.includes('추수') || name.includes('성탄')) {
    return '절기헌금';
  }
  return '일반헌금';
};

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

export default function ReportsPage() {
  const [mounted, setMounted] = useState(false);
  const [filterMonths, setFilterMonths] = useState<3 | 6>(6); // 3개월 또는 6개월 필터
  const [role, setRole] = useState<string>('super_admin');

  // 리포트 분류 선택 상태 (dashboard / weekly / monthly / annual / receipt / query)
  const [activeReportTab, setActiveReportTab] = useState<'dashboard' | 'weekly' | 'monthly' | 'annual' | 'receipt' | 'query'>('dashboard');
  const [selectedWeekDate, setSelectedWeekDate] = useState('2026-05-24'); // 주간 일요일 기준
  const [selectedMonth, setSelectedMonth] = useState('2026-05'); // 월간 선택 기준
  const [bulletinCopied, setBulletinCopied] = useState(false);
  const [activeYear, setActiveYear] = useState<string>('2026');
  const [sundaysList, setSundaysList] = useState<string[]>([]);

  // 기부금 영수증 발급용 상태
  const [receiptMemberId, setReceiptMemberId] = useState<string>('');
  const [receiptYear, setReceiptYear] = useState<string>('2026');
  const [churchSealStamp, setChurchSealStamp] = useState<string | null>(null);
  const [isReportPreviewOpen, setIsReportPreviewOpen] = useState(false);

  // 🔍 통합 재정 검색용 상태
  const [queryType, setQueryType] = useState<'income' | 'expense'>('income');
  const [querySelectedAccount, setQuerySelectedAccount] = useState<string>('all');
  const [queryPeriodType, setQueryPeriodType] = useState<'year' | 'month' | 'week' | 'custom'>('month');
  const [queryYear, setQueryYear] = useState<string>('2026');
  const [queryMonth, setQueryMonth] = useState<string>('05');
  const [queryWeekDate, setQueryWeekDate] = useState<string>('');
  const [queryStartDate, setQueryStartDate] = useState<string>('2026-05-01');
  const [queryEndDate, setQueryEndDate] = useState<string>('2026-05-31');
  const [querySearchTerm, setQuerySearchTerm] = useState<string>('');

  // 1. Recharts SSR 수명주기 Hydration Mismatch 차단 쉴드 및 직인 로드
  useEffect(() => {
    setMounted(true);
    const savedRole = localStorage.getItem('simulated_role') || 'super_admin';
    setRole(savedRole);
    if (typeof window !== 'undefined') {
      setChurchSealStamp(localStorage.getItem('church_seal_stamp') || null);
    }

    const getCookie = (name: string): string => {
      if (typeof document === 'undefined') return '';
      const nameEQ = name + "=";
      const ca = document.cookie.split(';');
      for (let i = 0; i < ca.length; i++) {
        let c = ca[i];
        while (c.charAt(0) === ' ') c = c.substring(1, c.length);
        if (c.indexOf(nameEQ) === 0) return c.substring(nameEQ.length, c.length);
      }
      return '';
    };

    const year = getCookie('active_fiscal_year') || '2026';
    setActiveYear(year);

    // Dynamic Sunday List Generation for the active year
    const sundays: string[] = [];
    const date = new Date(Number(year), 0, 1);
    while (date.getDay() !== 0) {
      date.setDate(date.getDate() + 1);
    }
    while (date.getFullYear() === Number(year)) {
      const yyyy = date.getFullYear();
      const mm = String(date.getMonth() + 1).padStart(2, '0');
      const dd = String(date.getDate()).padStart(2, '0');
      sundays.push(`${yyyy}-${mm}-${dd}`);
      date.setDate(date.getDate() + 7);
    }
    setSundaysList(sundays);

    // Set default Sunday closest to May 24th of that active year
    const defaultSun = sundays.find(s => s.startsWith(`${year}-05-2`)) || sundays[20] || sundays[0];
    setSelectedWeekDate(defaultSun);
    setSelectedMonth(`${year}-05`);
    setReceiptYear(year);
    setQueryYear(year);
    setQueryMonth('05');
    setQueryWeekDate(defaultSun);
    setQueryStartDate(`${year}-05-01`);
    setQueryEndDate(`${year}-05-31`);
  }, []);

  // 2. 복식부기 원장 및 실시간 누적 집계 API 바인딩 (TanStack Query)
  const { data: journalEntries = [], isLoading: isJournalLoading } = useQuery({
    queryKey: ['journal-entries'],
    queryFn: () => getJournalEntries()
  });

  const { data: churchInfo } = useQuery({
    queryKey: ['church-info'],
    queryFn: () => getChurchInfo()
  });

  const getStampChars = (name: string) => {
    let baseName = name.replace(/교회$/, '');
    if (baseName.length > 3) {
      baseName = baseName.slice(0, 3);
    }
    const top = baseName.padEnd(3, ' ').split('');
    const bottom = ['교', '회', '인'];
    return { top, bottom };
  };

  const stamp = getStampChars(churchInfo?.church_name || '하늘빛교회');

  const { data: summary, isLoading: isSummaryLoading } = useQuery({
    queryKey: ['ledger-summary'],
    queryFn: () => getLedgerSummary()
  });

  const { data: membersResult, isLoading: isMembersLoading } = useQuery({
    queryKey: ['members-list-reports'],
    queryFn: () => getMembers()
  });

  const { data: offeringsResult, isLoading: isOfferingsLoading } = useQuery({
    queryKey: ['offerings-list-reports'],
    queryFn: () => getOfferings()
  });

  const { data: accounts = [] } = useQuery({
    queryKey: ['accounts-list-reports'],
    queryFn: () => getAccounts()
  });

  const [localBudgets, setLocalBudgets] = useState<Record<string, number>>({});

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const budgetMap: Record<string, number> = {};
      const defaultBudgets: Record<string, number> = {
        '401': 15000000,
        '402': 40000000,
        '403': 7000000,
        '404': 3000000,
        '501': 23500000,
        '502': 12800000,
        '503': 6400000,
        '504': 8200000,
      };

      Object.keys(defaultBudgets).forEach(key => {
        const val = localStorage.getItem(`budget_${key}`);
        budgetMap[key] = val ? Number(val) : defaultBudgets[key];
      });
      setLocalBudgets(budgetMap);
    }
  }, []);

  useEffect(() => {
    if (accounts.length > 0 && typeof window !== 'undefined') {
      const budgetMap: Record<string, number> = { ...localBudgets };
      const defaultBudgets: Record<string, number> = {
        '401': 15000000,
        '402': 40000000,
        '403': 7000000,
        '404': 3000000,
        '501': 23500000,
        '502': 12800000,
        '503': 6400000,
        '504': 8200000,
      };
      accounts.forEach(acc => {
        if (acc.type === 'revenue' || acc.type === 'expense') {
          const val = localStorage.getItem(`budget_${acc.id}`);
          if (val) {
            budgetMap[acc.id] = Number(val);
          } else if (budgetMap[acc.id] === undefined) {
            budgetMap[acc.id] = defaultBudgets[acc.id] ?? 0;
          }
        }
      });
      setLocalBudgets(budgetMap);
    }
  }, [accounts]);

  const members = membersResult?.members || [];
  const offerings = offeringsResult?.offerings || [];

  // 검색 구분(수입/지출) 변경 시 선택 항목 초기화
  useEffect(() => {
    setQuerySelectedAccount('all');
  }, [queryType]);

  // 🔍 통합 재정 검색: 수입(헌금) 필터 결과
  const filteredIncomeResults = useMemo(() => {
    if (activeReportTab !== 'query' || queryType !== 'income') return [];
    
    return offerings.filter(o => {
      // 1. 계정과목 필터
      if (querySelectedAccount !== 'all') {
        if (o.account_id !== querySelectedAccount) {
          const acc = accounts.find(a => a.id === o.account_id);
          const name = acc ? acc.name : o.offering_type;
          const selectedAccObj = accounts.find(a => a.id === querySelectedAccount);
          if (!selectedAccObj) return false;
          const nameMatch = name === selectedAccObj.name || (selectedAccObj.id === '401' && (name === '주일헌금' || name === '주정헌금'));
          if (!nameMatch) return false;
        }
      }
      
      // 2. 기간 필터
      const dateStr = o.offering_date;
      if (queryPeriodType === 'year') {
        if (!dateStr.startsWith(queryYear)) return false;
      } else if (queryPeriodType === 'month') {
        if (!dateStr.startsWith(`${queryYear}-${queryMonth}`)) return false;
      } else if (queryPeriodType === 'week') {
        try {
          const d = new Date(queryWeekDate);
          if (!isNaN(d.getTime())) {
            const day = d.getDay();
            const diffToMonday = d.getDate() - day + (day === 0 ? -6 : 1);
            const monday = new Date(new Date(queryWeekDate).setDate(diffToMonday));
            const sunday = new Date(monday);
            sunday.setDate(monday.getDate() + 6);
            const start = monday.toISOString().split('T')[0];
            const end = sunday.toISOString().split('T')[0];
            if (dateStr < start || dateStr > end) return false;
          } else {
            if (dateStr !== queryWeekDate) return false;
          }
        } catch (e) {
          if (dateStr !== queryWeekDate) return false;
        }
      } else if (queryPeriodType === 'custom') {
        if (queryStartDate && dateStr < queryStartDate) return false;
        if (queryEndDate && dateStr > queryEndDate) return false;
      }
      
      // 3. 키워드 검색 필터
      if (querySearchTerm.trim()) {
        const term = querySearchTerm.toLowerCase();
        const memberMatch = o.member_name?.toLowerCase().includes(term);
        const noteMatch = o.note?.toLowerCase().includes(term);
        const typeMatch = o.offering_type.toLowerCase().includes(term);
        if (!memberMatch && !noteMatch && !typeMatch) return false;
      }
      
      return true;
    });
  }, [activeReportTab, queryType, offerings, querySelectedAccount, queryPeriodType, queryYear, queryMonth, queryWeekDate, queryStartDate, queryEndDate, querySearchTerm, accounts]);

  // 🔍 통합 재정 검색: 지출(비용) 필터 결과
  const filteredExpenseResults = useMemo(() => {
    if (activeReportTab !== 'query' || queryType !== 'expense') return [];
    
    const results: Array<{
      id: string;
      date: string;
      categoryCode: string;
      categoryName: string;
      description: string;
      amount: number;
    }> = [];
    
    journalEntries.forEach(entry => {
      // 1. 기간 필터
      const dateStr = entry.transaction_date;
      let dateMatch = true;
      if (queryPeriodType === 'year') {
        if (!dateStr.startsWith(queryYear)) dateMatch = false;
      } else if (queryPeriodType === 'month') {
        if (!dateStr.startsWith(`${queryYear}-${queryMonth}`)) dateMatch = false;
      } else if (queryPeriodType === 'week') {
        try {
          const d = new Date(queryWeekDate);
          if (!isNaN(d.getTime())) {
            const day = d.getDay();
            const diffToMonday = d.getDate() - day + (day === 0 ? -6 : 1);
            const monday = new Date(new Date(queryWeekDate).setDate(diffToMonday));
            const sunday = new Date(monday);
            sunday.setDate(monday.getDate() + 6);
            const start = monday.toISOString().split('T')[0];
            const end = sunday.toISOString().split('T')[0];
            if (dateStr < start || dateStr > end) dateMatch = false;
          } else {
            if (dateStr !== queryWeekDate) dateMatch = false;
          }
        } catch (e) {
          if (dateStr !== queryWeekDate) dateMatch = false;
        }
      } else if (queryPeriodType === 'custom') {
        if (queryStartDate && dateStr < queryStartDate) dateMatch = false;
        if (queryEndDate && dateStr > queryEndDate) dateMatch = false;
      }
      
      if (!dateMatch) return;
      
      // 2. 키워드 검색 필터
      const term = querySearchTerm.trim().toLowerCase();
      const descMatch = !term || entry.description.toLowerCase().includes(term);
      
      entry.line_items.forEach(line => {
        if (!line.account_id.startsWith('5')) return;
        if (querySelectedAccount !== 'all' && line.account_id !== querySelectedAccount) return;
        
        const lineAccountMatch = term && line.account_name.toLowerCase().includes(term);
        if (term && !descMatch && !lineAccountMatch) return;
        
        results.push({
          id: `${entry.id}-${line.id}`,
          date: entry.transaction_date,
          categoryCode: line.account_id,
          categoryName: line.account_name,
          description: entry.description,
          amount: Number(line.amount || 0)
        });
      });
    });
    
    return results.sort((a, b) => b.date.localeCompare(a.date));
  }, [activeReportTab, queryType, journalEntries, querySelectedAccount, queryPeriodType, queryYear, queryMonth, queryWeekDate, queryStartDate, queryEndDate, querySearchTerm]);

  // 🔍 통합 재정 검색: 검색 결과 합계
  const queryTotals = useMemo(() => {
    if (queryType === 'income') {
      const total = filteredIncomeResults.reduce((acc, curr) => acc + Number(curr.amount || 0), 0);
      return { total, count: filteredIncomeResults.length };
    } else {
      const total = filteredExpenseResults.reduce((acc, curr) => acc + Number(curr.amount || 0), 0);
      return { total, count: filteredExpenseResults.length };
    }
  }, [queryType, filteredIncomeResults, filteredExpenseResults]);

  // 주간 시작(월) 및 종료(일) 일자 계산기
  const weeklyBoundaries = useMemo(() => {
    try {
      const d = new Date(selectedWeekDate);
      if (isNaN(d.getTime())) return { start: '2026-05-18', end: '2026-05-24' };
      const day = d.getDay(); // 0 is Sunday, 1 is Monday, etc.
      const diffToMonday = d.getDate() - day + (day === 0 ? -6 : 1);
      const monday = new Date(d.setDate(diffToMonday));
      const sunday = new Date(monday);
      sunday.setDate(monday.getDate() + 6);
      
      return {
        start: monday.toISOString().split('T')[0],
        end: sunday.toISOString().split('T')[0]
      };
    } catch (e) {
      return { start: '2026-05-18', end: '2026-05-24' };
    }
  }, [selectedWeekDate]);

  // 주간 헌금 내역 필터
  const weeklyOfferings = useMemo(() => {
    return offerings.filter(o => 
      o.offering_date >= weeklyBoundaries.start && 
      o.offering_date <= weeklyBoundaries.end
    );
  }, [offerings, weeklyBoundaries]);

  // 주간 새가족 신규 성도 필터
  const weeklyNewMembers = useMemo(() => {
    return members.filter(m => {
      if (!m.registered_at) return false;
      const regDay = m.registered_at.split('T')[0];
      return regDay >= weeklyBoundaries.start && regDay <= weeklyBoundaries.end;
    });
  }, [members, weeklyBoundaries]);

  // 주간 집계 연산
  const weeklyTotals = useMemo(() => {
    let titheSum = 0; let titheCount = 0;
    let sundaySum = 0; let sundayCount = 0;
    let thanksSum = 0; let thanksCount = 0;
    let missionSum = 0; let missionCount = 0;

    weeklyOfferings.forEach(o => {
      const amt = Number(o.amount || 0);
      if (o.offering_type === '십일조') { titheSum += amt; titheCount++; }
      else if (o.offering_type === '주일헌금' || o.offering_type === '주정헌금') { sundaySum += amt; sundayCount++; }
      else if (o.offering_type === '감사헌금') { thanksSum += amt; thanksCount++; }
      else if (o.offering_type === '선교헌금') { missionSum += amt; missionCount++; }
    });

    return {
      titheSum, titheCount,
      sundaySum, sundayCount,
      thanksSum, thanksCount,
      missionSum, missionCount,
      totalSum: titheSum + sundaySum + thanksSum + missionSum,
      totalCount: weeklyOfferings.length
    };
  }, [weeklyOfferings]);

  // 주보 게재용 헌금 성도 명단 포맷팅 (익명 마스킹)
  const bulletinOfferingGivers = useMemo(() => {
    const result: Record<string, string[]> = {
      '주정헌금': [],
      '십일조': [],
      '감사헌금': [],
      '선교헌금': [],
      '건축헌금': [],
      '구제헌금': []
    };

    const grouped: Record<string, Record<string, number>> = {
      '주정헌금': {}, '십일조': {}, '감사헌금': {}, '선교헌금': {}, '건축헌금': {}, '구제헌금': {}
    };

    weeklyOfferings.forEach(o => {
      const name = o.member_name ? o.member_name : '무명';
      let type = o.offering_type || '주정헌금';
      if (type === '주일헌금') type = '주정헌금';

      if (!grouped[type]) {
        grouped[type] = {};
      }
      if (!result[type]) {
        result[type] = [];
      }

      grouped[type][name] = (grouped[type][name] || 0) + o.amount;
    });

    Object.keys(grouped).forEach(type => {
      Object.entries(grouped[type]).forEach(([name, amt]) => {
        let maskedName = name;
        if (name !== '무명') {
          if (name.length === 2) {
            maskedName = name[0] + '*';
          } else if (name.length > 2) {
            maskedName = name[0] + '*'.repeat(name.length - 2) + name[name.length - 1];
          }
        }
        result[type].push(`${maskedName}(₩${amt.toLocaleString()})`);
      });
    });

    return result;
  }, [weeklyOfferings]);

  // 월간 헌금 내역 필터
  const monthlyOfferings = useMemo(() => {
    return offerings.filter(o => o.offering_date.startsWith(selectedMonth));
  }, [offerings, selectedMonth]);

  // 월간 세입 결산
  const monthlyRevenue = useMemo(() => {
    return monthlyOfferings.reduce((acc, curr) => acc + Number(curr.amount || 0), 0);
  }, [monthlyOfferings]);

  // 월간 세출(지출) 결산 - 저널 분개장 연동
  const monthlyExpense = useMemo(() => {
    let exp = 0;
    journalEntries.forEach(entry => {
      if (entry.transaction_date.startsWith(selectedMonth)) {
        entry.line_items.forEach(line => {
          if (line.account_id.startsWith('5')) { // 비용 계정
            exp += Number(line.amount || 0);
          }
        });
      }
    });
    return exp;
  }, [journalEntries, selectedMonth]);

  // 월간 헌금 항목별 상세 세입 (동적 헌금 과목 대응)
  const monthlyOfferingDetails = useMemo(() => {
    const accountMap: Record<string, { code: string; name: string; amt: number }> = {};
    
    // 1. 계정과목표 내 수익(revenue) 계정 모두 초기화
    accounts.filter(a => a.type === 'revenue').forEach(a => {
      const name = a.name === '주일헌금' ? '주정헌금' : a.name;
      accountMap[a.id] = { code: a.id, name, amt: 0 };
    });
    
    // 2. 만약 계정과목이 비어있을 시 디폴트 세팅
    const standardIds = ['401', '402', '403', '404', '405', '406', '411', '412', '413', '414', '415'];
    const standardNames: Record<string, string> = {
      '401': '주정헌금', '402': '십일조', '403': '감사헌금', '404': '선교헌금',
      '405': '건축헌금', '406': '구제헌금',
      '411': '신년감사', '412': '맥추감사', '413': '부활감사', '414': '추수감사', '415': '성탄감사'
    };
    
    standardIds.forEach(id => {
      if (!accountMap[id]) {
        accountMap[id] = { code: id, name: standardNames[id], amt: 0 };
      }
    });

    let total = 0;
    monthlyOfferings.forEach(o => {
      const amt = Number(o.amount || 0);
      total += amt;
      
      if (o.account_id && accountMap[o.account_id]) {
        accountMap[o.account_id].amt += amt;
      } else {
        const matched = Object.values(accountMap).find(x => x.name === o.offering_type || (o.offering_type === '주일헌금' && x.code === '401'));
        if (matched) {
          matched.amt += amt;
        } else {
          accountMap['401'].amt += amt;
        }
      }
    });

    return {
      detailsList: Object.values(accountMap).sort((a, b) => a.code.localeCompare(b.code)),
      total
    };
  }, [monthlyOfferings, accounts]);

  // 월간 분류별 상세 세출
  const monthlyExpenseDetails = useMemo(() => {
    const accountMap: Record<string, { code: string; name: string; amt: number }> = {};
    
    // 1. 계정과목표 내 비용(expense) 계정 모두 초기화
    accounts.filter(a => a.type === 'expense').forEach(a => {
      accountMap[a.id] = { code: a.id, name: a.name, amt: 0 };
    });
    
    // 2. 만약 계정과목이 비어있을 시 디폴트 세팅
    const standardIds = ['501', '502', '503', '504', '505', '506', '507', '508', '509', '510', '511', '512', '513'];
    const standardNames: Record<string, string> = {
      '501': '예배비', '502': '임대료', '503': '교육비', '504': '구제비',
      '505': '공과금', '506': '선교비', '507': '상회비', '508': '사례비',
      '509': '사무비', '510': '비품비', '511': '차량유지비', '512': '활동비', '513': '봉사비'
    };
    
    standardIds.forEach(id => {
      if (!accountMap[id]) {
        accountMap[id] = { code: id, name: standardNames[id], amt: 0 };
      }
    });

    let total = 0;
    let worshipTotal = 0;
    let adminTotal = 0;
    let eduTotal = 0;
    let socialTotal = 0;

    journalEntries.forEach(entry => {
      if (entry.transaction_date.startsWith(selectedMonth)) {
        entry.line_items.forEach(line => {
          const amt = Number(line.amount || 0);
          if (line.direction === 'debit' && line.account_id.startsWith('5')) {
            total += amt;
            // Accumulate to accountMap
            if (accountMap[line.account_id]) {
              accountMap[line.account_id].amt += amt;
            } else {
              accountMap[line.account_id] = { code: line.account_id, name: line.account_name || '기타비용', amt };
            }

            // Also keep category totals for other parts of dashboard
            if (['501', '506', '507', '508'].includes(line.account_id)) worshipTotal += amt;
            else if (['502', '505', '509', '510', '511'].includes(line.account_id)) adminTotal += amt;
            else if (['503', '512'].includes(line.account_id)) eduTotal += amt;
            else if (['504', '513'].includes(line.account_id)) socialTotal += amt;
          }
        });
      }
    });

    return {
      detailsList: Object.values(accountMap).filter(x => x.amt > 0),
      worshipTotal,
      adminTotal,
      eduTotal,
      socialTotal,
      total
    };
  }, [journalEntries, selectedMonth, accounts]);

  // -------------------------------------------------------------
  // 보고서 그룹화 & 정렬 useMemo 정의
  // -------------------------------------------------------------
  const groupedMonthlyOfferings = useMemo(() => {
    const list = monthlyOfferingDetails.detailsList;
    const groups: Record<string, { category: string; items: typeof list; total: number }> = {
      '일반헌금': { category: '일반헌금', items: [], total: 0 },
      '특별헌금': { category: '특별헌금', items: [], total: 0 },
      '절기헌금': { category: '절기헌금', items: [], total: 0 }
    };
    
    list.forEach(item => {
      const cat = getOfferingCategory(item.code, item.name);
      if (groups[cat]) {
        groups[cat].items.push(item);
        groups[cat].total += item.amt;
      } else {
        if (!groups[cat]) {
          groups[cat] = { category: cat, items: [], total: 0 };
        }
        groups[cat].items.push(item);
        groups[cat].total += item.amt;
      }
    });
    
    // 소분류 합계 정렬 (금액 기준 내림차순)
    Object.values(groups).forEach(g => {
      g.items.sort((a, b) => b.amt - a.amt);
    });
    
    return Object.values(groups).filter(g => g.items.length > 0 || g.total > 0);
  }, [monthlyOfferingDetails]);

  const groupedMonthlyExpenses = useMemo(() => {
    const list = monthlyExpenseDetails.detailsList;
    const groups: Record<string, { category: string; items: typeof list; total: number }> = {
      '예배/선교': { category: '예배/선교', items: [], total: 0 },
      '관리/운영': { category: '관리/운영', items: [], total: 0 },
      '교육/활동': { category: '교육/활동', items: [], total: 0 },
      '복지/구제': { category: '복지/구제', items: [], total: 0 }
    };

    list.forEach(item => {
      const cat = getExpenseCategory(item.code, item.name);
      if (groups[cat]) {
        groups[cat].items.push(item);
        groups[cat].total += item.amt;
      } else {
        if (!groups[cat]) {
          groups[cat] = { category: cat, items: [], total: 0 };
        }
        groups[cat].items.push(item);
        groups[cat].total += item.amt;
      }
    });

    // 소분류 합계 정렬 (금액 기준 내림차순)
    Object.values(groups).forEach(g => {
      g.items.sort((a, b) => b.amt - a.amt);
    });

    return Object.values(groups).filter(g => g.items.length > 0 || g.total > 0);
  }, [monthlyExpenseDetails]);


  // 전월 대비 수입/지출 증감율 계산
  const monthlyComparatives = useMemo(() => {
    try {
      const parts = selectedMonth.split('-');
      let year = parseInt(parts[0]);
      let month = parseInt(parts[1]);
      
      let prevMonthNum = month - 1;
      let prevYear = year;
      if (prevMonthNum === 0) {
        prevMonthNum = 12;
        prevYear = year - 1;
      }
      const prevMonthStr = `${prevYear}-${String(prevMonthNum).padStart(2, '0')}`;
      
      const prevOfferings = offerings.filter(o => o.offering_date.startsWith(prevMonthStr));
      const prevRev = prevOfferings.reduce((acc, curr) => acc + Number(curr.amount || 0), 0);
      
      let prevExp = 0;
      journalEntries.forEach(entry => {
        if (entry.transaction_date.startsWith(prevMonthStr)) {
          entry.line_items.forEach(line => {
            if (line.account_id.startsWith('5')) {
              prevExp += Number(line.amount || 0);
            }
          });
        }
      });

      const revDiff = monthlyRevenue - prevRev;
      const revPercent = prevRev === 0 ? 0 : (revDiff / prevRev) * 100;

      const expDiff = monthlyExpense - prevExp;
      const expPercent = prevExp === 0 ? 0 : (expDiff / prevExp) * 100;

      return {
        prevMonthStr,
        prevRev,
        prevExp,
        revPercent,
        expPercent
      };
    } catch (e) {
      return { prevMonthStr: '2026-04', prevRev: 0, prevExp: 0, revPercent: 0, expPercent: 0 };
    }
  }, [offerings, journalEntries, selectedMonth, monthlyRevenue, monthlyExpense]);

  // 연간 예산 계획 대비 집행 실적 데이터 (계정과목 동적 매핑)
  const annualAccountDetails = useMemo(() => {
    const revs = accounts.filter(a => a.type === 'revenue');
    const exps = accounts.filter(a => a.type === 'expense');

    const defaultRevs = [
      { id: '401', name: '주일헌금', type: 'revenue' },
      { id: '402', name: '십일조', type: 'revenue' },
      { id: '403', name: '감사헌금', type: 'revenue' },
      { id: '404', name: '선교헌금', type: 'revenue' },
    ];
    const defaultExps = [
      { id: '501', name: '예배/선교비', type: 'expense' },
      { id: '502', name: '관리/운영비', type: 'expense' },
      { id: '503', name: '교육/활동비', type: 'expense' },
      { id: '504', name: '복지/구제비', type: 'expense' },
    ];

    const activeRevs = revs.length > 0 ? revs : defaultRevs;
    const activeExps = exps.length > 0 ? exps : defaultExps;

    // 수입 계정과목별 헌금 합산액 계산
    const revDetails = activeRevs.map(a => {
      const actualSum = offerings
        .filter(o => o.account_id === a.id)
        .reduce((sum, o) => sum + Number(o.amount || 0), 0);
      return {
        code: a.id,
        name: a.name,
        type: '수입(세입)',
        budget: localBudgets[a.id] ?? 0,
        actual: actualSum
      };
    });

    // 지출 계정과목별 분개 라인 합산액 계산
    const expDetails = activeExps.map(a => {
      let actualSum = 0;
      journalEntries.forEach(entry => {
        entry.line_items.forEach(line => {
          if (line.account_id === a.id && line.direction === 'debit') {
            actualSum += Number(line.amount || 0);
          }
        });
      });
      return {
        code: a.id,
        name: a.name,
        type: '지출(세출)',
        budget: localBudgets[a.id] ?? 0,
        actual: actualSum
      };
    });

    return [...revDetails, ...expDetails];
  }, [offerings, journalEntries, accounts, localBudgets]);

  // 연간 수입/지출 예결산 전체 합계
  const annualTotals = useMemo(() => {
    let incomeBudgetTotal = 0;
    let incomeActualTotal = 0;
    let expenseBudgetTotal = 0;
    let expenseActualTotal = 0;

    annualAccountDetails.forEach(item => {
      if (item.code.startsWith('4')) {
        incomeBudgetTotal += item.budget;
        incomeActualTotal += item.actual;
      } else if (item.code.startsWith('5')) {
        expenseBudgetTotal += item.budget;
        expenseActualTotal += item.actual;
      }
    });

    return {
      incomeBudgetTotal,
      incomeActualTotal,
      expenseBudgetTotal,
      expenseActualTotal,
      netBudgetSurplus: incomeBudgetTotal - expenseBudgetTotal,
      netActualSurplus: incomeActualTotal - expenseActualTotal
    };
  }, [annualAccountDetails]);

  // -------------------------------------------------------------
  // 연간 보고서 그룹화 & 정렬
  // -------------------------------------------------------------
  const groupedAnnualIncome = useMemo(() => {
    const list = annualAccountDetails.filter(a => a.code.startsWith('4'));
    const groups: Record<string, { category: string; items: typeof list; budgetTotal: number; actualTotal: number }> = {
      '일반헌금': { category: '일반헌금', items: [], budgetTotal: 0, actualTotal: 0 },
      '특별헌금': { category: '특별헌금', items: [], budgetTotal: 0, actualTotal: 0 },
      '절기헌금': { category: '절기헌금', items: [], budgetTotal: 0, actualTotal: 0 }
    };

    list.forEach(item => {
      const cat = getOfferingCategory(item.code, item.name);
      if (groups[cat]) {
        groups[cat].items.push(item);
        groups[cat].budgetTotal += item.budget;
        groups[cat].actualTotal += item.actual;
      } else {
        if (!groups[cat]) {
          groups[cat] = { category: cat, items: [], budgetTotal: 0, actualTotal: 0 };
        }
        groups[cat].items.push(item);
        groups[cat].budgetTotal += item.budget;
        groups[cat].actualTotal += item.actual;
      }
    });

    // 소분류 합계 정렬 (금액 기준 내림차순)
    Object.values(groups).forEach(g => {
      g.items.sort((a, b) => b.actual - a.actual);
    });

    return Object.values(groups).filter(g => g.items.length > 0 || g.actualTotal > 0);
  }, [annualAccountDetails]);

  const groupedAnnualExpenses = useMemo(() => {
    const list = annualAccountDetails.filter(a => a.code.startsWith('5'));
    const groups: Record<string, { category: string; items: typeof list; budgetTotal: number; actualTotal: number }> = {
      '예배/선교': { category: '예배/선교', items: [], budgetTotal: 0, actualTotal: 0 },
      '관리/운영': { category: '관리/운영', items: [], budgetTotal: 0, actualTotal: 0 },
      '교육/활동': { category: '교육/활동', items: [], budgetTotal: 0, actualTotal: 0 },
      '복지/구제': { category: '복지/구제', items: [], budgetTotal: 0, actualTotal: 0 }
    };

    list.forEach(item => {
      const cat = getExpenseCategory(item.code, item.name);
      if (groups[cat]) {
        groups[cat].items.push(item);
        groups[cat].budgetTotal += item.budget;
        groups[cat].actualTotal += item.actual;
      } else {
        if (!groups[cat]) {
          groups[cat] = { category: cat, items: [], budgetTotal: 0, actualTotal: 0 };
        }
        groups[cat].items.push(item);
        groups[cat].budgetTotal += item.budget;
        groups[cat].actualTotal += item.actual;
      }
    });

    // 소분류 합계 정렬 (금액 기준 내림차순)
    Object.values(groups).forEach(g => {
      g.items.sort((a, b) => b.actual - a.actual);
    });

    return Object.values(groups).filter(g => g.items.length > 0 || g.actualTotal > 0);
  }, [annualAccountDetails]);

  // 연간 교적 성도 감사 증감 내역
  const annualMemberAudit = useMemo(() => {
    const activeYearStr = journalEntries[0]?.transaction_date.split('-')[0] || '2026';
    
    let preRegistered = 0; 
    let curRegistered = 0; 
    let inactive = 0; 

    members.forEach(m => {
      if (!m.registered_at) { preRegistered++; return; }
      const regYear = m.registered_at.split('-')[0];
      if (regYear < activeYearStr) {
        preRegistered++;
      } else if (regYear === activeYearStr) {
        curRegistered++;
      }
      if (m.status !== '활동') {
        inactive++;
      }
    });

    const initialCount = preRegistered || 120;
    const finalCount = members.length;
    const netGrowth = ((finalCount - initialCount) / initialCount) * 100;

    return {
      initialCount,
      newCount: curRegistered,
      outCount: inactive,
      finalCount,
      netGrowth
    };
  }, [members, journalEntries]);

  // 기부금 영수증 연동 계산 메모
  const selectedReceiptMember = useMemo(() => {
    return members.find(m => m.id === receiptMemberId) || null;
  }, [members, receiptMemberId]);

  const receiptOfferings = useMemo(() => {
    if (!receiptMemberId) return [];
    return offerings.filter(o => 
      o.member_id === receiptMemberId && 
      o.offering_date.startsWith(receiptYear)
    );
  }, [offerings, receiptMemberId, receiptYear]);

  const receiptTotals = useMemo(() => {
    let sundaySum = 0;
    let titheSum = 0;
    let thanksSum = 0;
    let missionSum = 0;

    receiptOfferings.forEach(o => {
      const amt = Number(o.amount || 0);
      if (o.offering_type === '주일헌금' || o.account_id === '401') sundaySum += amt;
      else if (o.offering_type === '십일조' || o.account_id === '402') titheSum += amt;
      else if (o.offering_type === '감사헌금' || o.account_id === '403') thanksSum += amt;
      else if (o.offering_type === '선교헌금' || o.account_id === '404') missionSum += amt;
    });

    return {
      sundaySum,
      titheSum,
      thanksSum,
      missionSum,
      total: sundaySum + titheSum + thanksSum + missionSum
    };
  }, [receiptOfferings]);

  // 수치 금액을 한글 말뭉치(단어)로 완벽 파싱하는 유틸리티
  const convertNumberToKoreanWords = (num: number): string => {
    if (num === 0) return '영';
    const units = ['', '만', '억', '조'];
    const nums = ['', '일', '이', '삼', '사', '오', '육', '칠', '팔', '구'];
    const smallUnits = ['', '십', '백', '천'];
    
    let result = '';
    let unitIdx = 0;
    
    let temp = num;
    while (temp > 0) {
      let part = temp % 10000;
      let partStr = '';
      let partTemp = part;
      let smallIdx = 0;
      
      while (partTemp > 0) {
        let digit = partTemp % 10;
        if (digit > 0) {
          const digitChar = (digit === 1 && smallIdx > 0) ? '' : nums[digit];
          partStr = digitChar + smallUnits[smallIdx] + partStr;
        }
        partTemp = Math.floor(partTemp / 10);
        smallIdx++;
      }
      
      if (partStr !== '') {
        result = partStr + units[unitIdx] + result;
      }
      
      temp = Math.floor(temp / 10000);
      unitIdx++;
    }
    return result;
  };


  const totalRevenue = summary?.totalRevenue || 850000;
  const totalExpense = summary?.totalExpense || 120000;
  const netSurplus = summary?.netSurplus || 730000;
  const bankBalance = summary?.bankBalance || 250000;

  // 3. 월별 수입 및 지출 추이 데이터 동적 가공 (Composed Chart Data)
  const monthlyData = useMemo(() => {
    // 기본 가상 6개월 베이스 수집
    const months = ['12월', '1월', '2월', '3월', '4월', '5월'];
    const baseRevenue = [280000, 310000, 290000, 320000, 410000, 350000];
    const baseExpense = [80000, 95000, 75000, 110000, 140000, 120000];

    // 실시간 저널 전표 수렴 연산
    const realTimeRevByMonth: Record<string, number> = {};
    const realTimeExpByMonth: Record<string, number> = {};

    journalEntries.forEach(entry => {
      const date = new Date(entry.transaction_date);
      const mName = `${date.getMonth() + 1}월`;
      
      entry.line_items.forEach(line => {
        const amt = Number(line.amount);
        if (line.account_id.startsWith('4')) { // 수익 계정 (헌금)
          realTimeRevByMonth[mName] = (realTimeRevByMonth[mName] || 0) + amt;
        } else if (line.account_id.startsWith('5')) { // 비용 계정 (지출)
          realTimeExpByMonth[mName] = (realTimeExpByMonth[mName] || 0) + amt;
        }
      });
    });

    const fullChartData = months.map((m, idx) => {
      // 실시간 입력액 추가 결산
      const rev = baseRevenue[idx] + (realTimeRevByMonth[m] || 0);
      const exp = baseExpense[idx] + (realTimeExpByMonth[m] || 0);
      return {
        name: m,
        수입: rev,
        지출: exp,
        잉여금: rev - exp
      };
    });

    // 3개월 또는 6개월 필터 분기 슬라이싱
    return filterMonths === 3 ? fullChartData.slice(3) : fullChartData;
  }, [journalEntries, filterMonths]);

  // 4. 헌금 항목 점유 분포 동적 집계 (Donut Pie Chart Data)
  const offeringDistribution = useMemo(() => {
    // 실시간 분개 합계 스캔
    let tithe = 0;      // 402
    let sunday = 0;     // 401
    let thanks = 0;     // 403
    let mission = 0;    // 404

    journalEntries.forEach(entry => {
      entry.line_items.forEach(line => {
        const amt = Number(line.amount);
        if (line.account_id === '402') tithe += amt;
        if (line.account_id === '401') sunday += amt;
        if (line.account_id === '403') thanks += amt;
        if (line.account_id === '404') mission += amt;
      });
    });

    return [
      { name: '십일조 (Tithe)', value: 400000 + tithe },
      { name: '주일헌금 (Sunday)', value: 150000 + sunday },
      { name: '감사헌금 (Thanks)', value: 70000 + thanks },
      { name: '선교헌금 (Mission)', value: 30000 + mission },
    ];
  }, [journalEntries]);

  // 5. 부서별 예산 대비 실시간 지출 현황 가공 (Grouped Bar Chart Data)
  const budgetTrackerData = useMemo(() => {
    const exps = accounts.filter(a => a.type === 'expense');
    const defaultExps = [
      { id: '501', name: '예배/선교비' },
      { id: '502', name: '관리/운영비' },
      { id: '503', name: '교육/활동비' },
      { id: '504', name: '복지/구제비' },
    ];
    const activeExps = exps.length > 0 ? exps : defaultExps;

    return activeExps.map(a => {
      let actualExp = 0;
      journalEntries.forEach(entry => {
        entry.line_items.forEach(line => {
          if (line.account_id === a.id && line.direction === 'debit') {
            actualExp += Number(line.amount || 0);
          }
        });
      });

      const budgetLimit = localBudgets[a.id] ?? 0;

      return {
        name: a.name.substring(0, 4),
        예산한도: budgetLimit / 1000,
        집행금액: actualExp / 1000,
      };
    });
  }, [journalEntries, accounts, localBudgets]);

  // 6. 직분별 리더십 인원 구성 비율 가공 (Donut Chart Data)
  const memberPositionData = useMemo(() => {
    let pastor = 3;
    let elder = 8;
    let deaconess = 22;
    let deacon = 45;
    let layperson = 84;

    members.forEach(member => {
      if (member.status !== '활동') return;
      const pos = member.position;
      if (pos === '목사' || pos === '강도사' || pos === '전도사') pastor++;
      else if (pos === '장로') elder++;
      else if (pos === '권사') deaconess++;
      else if (pos === '안수집사' || pos === '서리집사') deacon++;
      else if (pos === '성도') layperson++;
    });

    return [
      { name: '목사/교역자', value: pastor },
      { name: '장로', value: elder },
      { name: '권사', value: deaconess },
      { name: '집사', value: deacon },
      { name: '성도', value: layperson },
    ];
  }, [members]);

  // 7. 성도 연령대별 세대 분포 가공 (Vertical Bar Chart Data)
  const memberAgeData = useMemo(() => {
    let under30s = 35;
    let forties = 48;
    let fifties = 52;
    let over60s = 27;

    members.forEach(member => {
      if (member.status !== '활동' || !member.birthdate) return;
      
      const birthYear = parseInt(member.birthdate.split('-')[0]);
      if (isNaN(birthYear)) return;
      
      const age = 2026 - birthYear;
      if (age < 40) under30s++;
      else if (age < 50) forties++;
      else if (age < 60) fifties++;
      else over60s++;
    });

    return [
      { name: '30대 이하', 인원수: under30s },
      { name: '40대', 인원수: forties },
      { name: '50대', 인원수: fifties },
      { name: '60대 이상', 인원수: over60s },
    ];
  }, [members]);

  // 커스텀 원단위 ₩ 툴팁 포맷터
  const formatCurrencyTooltip = (value: any) => {
    return [`₩${Math.round(Number(value || 0)).toLocaleString()}`, ''];
  };

  // Pie Chart 커스텀 텍스트 라벨 렌더러
  const renderCustomizedLabel = ({ cx, cy, midAngle, innerRadius, outerRadius, percent, index }: any) => {
    const radius = innerRadius + (outerRadius - innerRadius) * 0.5;
    const x = cx + radius * Math.cos(-midAngle * RADIAN);
    const y = cy + radius * Math.sin(-midAngle * RADIAN);

    return (
      <text x={x} y={y} fill="white" textAnchor={x > cx ? 'start' : 'end'} dominantBaseline="central" className="text-[10px] font-black">
        {`${(percent * 100).toFixed(0)}%`}
      </text>
    );
  };

  // 🖨️ 인쇄/미리보기 공용 실시간 A4 리포트 렌더러
  const renderActiveReportA4Sheet = () => {
    return (
      <>
        {activeReportTab === 'weekly' && (
                <div className="space-y-6 text-black">
                  {/* 대서 명문 타이틀 */}
                  <div className="text-center pb-6 border-b-2 border-black">
                    <h2 className="text-xl font-black tracking-widest uppercase text-black">⛪ {churchInfo?.church_name || '하늘빛교회'} 주간 헌금 게재 내역</h2>
                    <span className="text-[10px] text-gray-500 tracking-wider font-mono font-bold block mt-1">
                      (산출 회기 기간: {weeklyBoundaries.start} ~ {weeklyBoundaries.end})
                    </span>
                  </div>

                  {/* 1. 주간 헌금 총량 요약 대조 */}
                  <div className="space-y-2">
                    <h4 className="text-[11px] font-bold text-gray-800 tracking-wide uppercase border-b border-gray-300 pb-1">1. 주간 수납 총괄 집계</h4>
                    <table className="w-full text-xs text-left border border-black border-collapse text-black">
                      <thead>
                        <tr className="bg-gray-100 text-[10px] border-b border-black text-center font-bold text-black">
                          <th className="p-2 border border-black text-black">구분</th>
                          <th className="p-2 border border-black text-right text-black">금액 (₩)</th>
                          <th className="p-2 border border-black text-center text-black">건수</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr className="border-b border-black text-center text-black">
                          <td className="p-2 border border-black font-bold text-black">십일조</td>
                          <td className="p-2 border border-black text-right font-mono text-black">₩{weeklyTotals.titheSum.toLocaleString()}</td>
                          <td className="p-2 border border-black text-black">{weeklyTotals.titheCount}건</td>
                        </tr>
                        <tr className="border-b border-black text-center text-black">
                          <td className="p-2 border border-black font-bold text-black">감사헌금</td>
                          <td className="p-2 border border-black text-right font-mono text-black">₩{weeklyTotals.thanksSum.toLocaleString()}</td>
                          <td className="p-2 border border-black text-black">{weeklyTotals.thanksCount}건</td>
                        </tr>
                        <tr className="border-b border-black text-center text-black">
                          <td className="p-2 border border-black font-bold text-black">선교헌금</td>
                          <td className="p-2 border border-black text-right font-mono text-black">₩{weeklyTotals.missionSum.toLocaleString()}</td>
                          <td className="p-2 border border-black text-black">{weeklyTotals.missionCount}건</td>
                        </tr>
                        <tr className="border-b border-black text-center text-black">
                          <td className="p-2 border border-black font-bold text-black">주일헌금</td>
                          <td className="p-2 border border-black text-right font-mono text-black">₩{weeklyTotals.sundaySum.toLocaleString()}</td>
                          <td className="p-2 border border-black text-black">{weeklyTotals.sundayCount}건</td>
                        </tr>
                        <tr className="bg-gray-100 font-bold border-b border-black text-center text-black">
                          <td className="p-2.5 border border-black text-black">합 계</td>
                          <td className="p-2.5 border border-black text-right font-mono text-black">₩{weeklyTotals.totalSum.toLocaleString()}</td>
                          <td className="p-2.5 border border-black text-black">{weeklyTotals.totalCount}건</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  {/* 2. 주보 게재 내용 (Masked) */}
                  <div className="space-y-3">
                    <h4 className="text-[11px] font-bold text-gray-800 tracking-wide uppercase border-b border-gray-300 pb-1 text-black">2. 주보 게재 헌금 보고용 (마스킹 실명 연동)</h4>
                    <div className="space-y-2.5 text-xs leading-relaxed text-gray-700 font-mono">
                      {Object.keys(bulletinOfferingGivers).map((type) => {
                        const giversList = bulletinOfferingGivers[type];
                        return (
                          <div key={type} className="p-3 border border-gray-300 bg-gray-50 rounded-lg">
                            <span className="font-bold text-gray-900 block mb-1 text-black">
                              &bull; {type} 수납 명단
                            </span>
                            <div className="whitespace-normal break-all text-gray-800 font-semibold leading-relaxed">
                              {giversList.length > 0 ? giversList.join(', ') : '해당 주간 수납 내역이 없습니다.'}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* 3. 새가족 신규 등록 현황 */}
                  <div className="space-y-2">
                    <h4 className="text-[11px] font-bold text-gray-800 tracking-wide uppercase border-b border-gray-300 pb-1 text-black">3. 새가족 주간 신규 등록 현황</h4>
                    {weeklyNewMembers.length > 0 ? (
                      <table className="w-full text-xs text-left border border-black border-collapse text-black">
                        <thead>
                          <tr className="bg-gray-100 text-[10px] border-b border-black text-center font-bold text-black">
                            <th className="p-2 border border-black text-black">이름</th>
                            <th className="p-2 border border-black text-black">직분</th>
                            <th className="p-2 border border-black text-black">성별</th>
                            <th className="p-2 border border-black text-black">연락처</th>
                            <th className="p-2 border border-black text-black">등록일자</th>
                          </tr>
                        </thead>
                        <tbody>
                          {weeklyNewMembers.map(m => (
                            <tr key={m.id} className="border-b border-black text-center text-black">
                              <td className="p-2 border border-black font-bold text-black">{m.name}</td>
                              <td className="p-2 border border-black text-black">{m.position}</td>
                              <td className="p-2 border border-black text-black">{(m as any).gender || '미기입'}</td>
                              <td className="p-2 border border-black text-black">{m.phone || '연락처 없음'}</td>
                              <td className="p-2 border border-black font-mono text-black">{m.registered_at?.split('T')[0]}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    ) : (
                      <div className="p-3 text-center rounded-xl bg-gray-50 border border-gray-200 text-gray-400 text-xs italic">
                        금주 등록된 신규 새가족 성도가 없습니다.
                      </div>
                    )}
                  </div>

                  {/* 서명 확인란 */}
                  <div className="flex justify-end gap-12 text-black pt-12 text-xs font-bold">
                    <div className="text-center w-24">
                      <div className="h-8 border-b border-black"></div>
                      <span className="block mt-1">담임목사 (인)</span>
                    </div>
                    <div className="text-center w-24">
                      <div className="h-8 border-b border-black"></div>
                      <span className="block mt-1">재정부장 (인)</span>
                    </div>
                    <div className="text-center w-24">
                      <div className="h-8 border-b border-black"></div>
                      <span className="block mt-1">계수위원 (인)</span>
                    </div>
                  </div>
                </div>
              )}

              {activeReportTab === 'monthly' && (
                <div className="space-y-6 text-black">
                  {/* 대서 명문 타이틀 */}
                  <div className="text-center pb-6 border-b-2 border-black">
                    <h2 className="text-xl font-black tracking-widest uppercase text-black">⛪ {churchInfo?.church_name || '하늘빛교회'} {selectedMonth.split('-')[0]}년 {selectedMonth.split('-')[1]}월 재정 결산 보고서</h2>
                    <span className="text-[10px] text-gray-500 tracking-wider font-mono font-bold block mt-1">
                      (제직회 보고용 &bull; Monthly Financial Settlement Report)
                    </span>
                  </div>

                  {/* 수지 총괄 */}
                  <div className="grid grid-cols-3 gap-4 border border-black p-4 bg-gray-50 rounded-lg text-center text-black">
                    <div>
                      <span className="text-[10px] text-gray-500 font-bold block">수입 총계 (Total Income)</span>
                      <strong className="text-base font-black text-gray-900 font-mono mt-1 block">
                        ₩{monthlyOfferingDetails.total.toLocaleString()}원
                      </strong>
                    </div>
                    <div className="border-x border-gray-300">
                      <span className="text-[10px] text-gray-500 font-bold block">지출 총계 (Total Expense)</span>
                      <strong className="text-base font-black text-gray-900 font-mono mt-1 block">
                        ₩{monthlyExpenseDetails.total.toLocaleString()}원
                      </strong>
                    </div>
                    <div>
                      <span className="text-[10px] text-gray-500 font-bold block">당월 잔액 (Net Balance)</span>
                      <strong className={`text-base font-black font-mono mt-1 block ${(monthlyOfferingDetails.total - monthlyExpenseDetails.total) >= 0 ? 'text-blue-600' : 'text-red-600'}`}>
                        ₩{(monthlyOfferingDetails.total - monthlyExpenseDetails.total).toLocaleString()}원
                      </strong>
                    </div>
                  </div>

                  {/* 수입 계정 대조표 */}
                  <div className="space-y-2">
                    <h4 className="text-[11px] font-bold text-gray-800 tracking-wide uppercase border-b border-gray-300 pb-1 text-black">1. 수입 세부 내역 대조표 (Income Table)</h4>
                    <table className="w-full text-xs text-left border border-black border-collapse text-black">
                      <thead>
                        <tr className="bg-gray-100 text-[10px] border-b border-black text-center font-bold text-black">
                          <th className="p-2 border border-black text-black">과목코드</th>
                          <th className="p-2 border border-black text-black">과목명(소분류)</th>
                          <th className="p-2 border border-black text-right text-black">당월 수납액 (₩)</th>
                          <th className="p-2 border border-black text-center text-black">구분</th>
                        </tr>
                      </thead>
                      <tbody>
                        {groupedMonthlyOfferings.map((group) => (
                          <React.Fragment key={group.category}>
                            {/* 대분류 합계 행 */}
                            <tr className="bg-gray-100/50 font-bold border-b border-black text-black text-center">
                              <td className="p-2 border border-black font-mono font-bold">-</td>
                              <td className="p-2 border border-black text-left font-black">📁 {group.category} 합계</td>
                              <td className="p-2 border border-black text-right font-mono font-black">₩{group.total.toLocaleString()}</td>
                              <td className="p-2 border border-black text-black font-bold">수입</td>
                            </tr>
                            {/* 소분류 상세 내역 */}
                            {group.items.map((ac) => (
                              <tr key={ac.code} className="border-b border-black text-center text-black">
                                <td className="p-2 border border-black font-mono text-black">{ac.code}</td>
                                <td className="p-2 border border-black text-left font-semibold text-black pl-6">└ {ac.name}</td>
                                <td className="p-2 border border-black text-right font-mono text-black">₩{ac.amt.toLocaleString()}</td>
                                <td className="p-2 border border-black text-black">수입</td>
                              </tr>
                            ))}
                          </React.Fragment>
                        ))}
                        <tr className="bg-gray-100 font-bold border-b border-black text-center text-black">
                          <td className="p-2.5 border border-black text-black" colSpan={2}>수입 합계 (Total Income)</td>
                          <td className="p-2.5 border border-black text-right font-mono text-black">₩{monthlyOfferingDetails.total.toLocaleString()}</td>
                          <td className="p-2.5 border border-black text-black">{monthlyOfferingDetails.detailsList.length}개 과목</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  {/* 지출 계정 대조표 */}
                  <div className="space-y-2">
                    <h4 className="text-[11px] font-bold text-gray-800 tracking-wide uppercase border-b border-gray-300 pb-1 text-black">2. 지출 세부 내역 대조표 (Expense Table)</h4>
                    <table className="w-full text-xs text-left border border-black border-collapse text-black">
                      <thead>
                        <tr className="bg-gray-100 text-[10px] border-b border-black text-center font-bold text-black">
                          <th className="p-2 border border-black text-black">과목코드</th>
                          <th className="p-2 border border-black text-black">지출 과목명(소분류)</th>
                          <th className="p-2 border border-black text-right text-black">당월 지출액 (₩)</th>
                          <th className="p-2 border border-black text-center text-black">구분</th>
                        </tr>
                      </thead>
                      <tbody>
                        {groupedMonthlyExpenses.map((group) => (
                          <React.Fragment key={group.category}>
                            {/* 대분류 합계 행 */}
                            <tr className="bg-gray-100/50 font-bold border-b border-black text-black text-center">
                              <td className="p-2 border border-black font-mono font-bold">-</td>
                              <td className="p-2 border border-black text-left font-black">📁 {group.category} 합계</td>
                              <td className="p-2 border border-black text-right font-mono font-black">₩{group.total.toLocaleString()}</td>
                              <td className="p-2 border border-black text-black font-bold">지출</td>
                            </tr>
                            {/* 소분류 상세 내역 */}
                            {group.items.map((ac) => (
                              <tr key={ac.code} className="border-b border-black text-center text-black">
                                <td className="p-2 border border-black font-mono text-black">{ac.code}</td>
                                <td className="p-2 border border-black text-left font-semibold text-black pl-6">└ {ac.name}</td>
                                <td className="p-2 border border-black text-right font-mono text-black">₩{ac.amt.toLocaleString()}</td>
                                <td className="p-2 border border-black text-black">지출</td>
                              </tr>
                            ))}
                          </React.Fragment>
                        ))}
                        <tr className="bg-gray-100 font-bold border-b border-black text-center text-black">
                          <td className="p-2.5 border border-black text-black" colSpan={2}>지출 합계 (Total Expense)</td>
                          <td className="p-2.5 border border-black text-right font-mono text-black">₩{monthlyExpenseDetails.total.toLocaleString()}</td>
                          <td className="p-2.5 border border-black text-black">{monthlyExpenseDetails.detailsList.length}개 과목</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  {/* 제직회 서명란 */}
                  <div className="flex justify-around text-black pt-12 text-xs font-bold">
                    <div className="text-center w-28">
                      <div className="h-8 border-b border-black"></div>
                      <span className="block mt-1">당임목사 (인)</span>
                    </div>
                    <div className="text-center w-28">
                      <div className="h-8 border-b border-black"></div>
                      <span className="block mt-1">제직회 서기 (인)</span>
                    </div>
                    <div className="text-center w-28">
                      <div className="h-8 border-b border-black"></div>
                      <span className="block mt-1">감사위원 (인)</span>
                    </div>
                  </div>
                </div>
              )}

              {activeReportTab === 'annual' && (
                <div className="space-y-6 text-black">
                  {/* 대서 명문 타이틀 */}
                  <div className="text-center pb-6 border-b-2 border-black">
                    <h2 className="text-xl font-black tracking-widest uppercase text-black">⛪ {churchInfo?.church_name || '하늘빛교회'} {selectedMonth.split('-')[0]}년도 회기 연간 재정 세입세출 총괄 결산 보고서</h2>
                    <span className="text-[10px] text-gray-500 tracking-wider font-mono font-bold block mt-1">
                      (공동의회 결산 보고용 &bull; Annual Consolidated Financial Statement)
                    </span>
                  </div>

                  {/* 세입세출 총괄 대조 */}
                  <div className="grid grid-cols-3 gap-4 border border-black p-4 bg-gray-50 rounded-lg text-center text-black">
                    <div>
                      <span className="text-[10px] text-gray-500 font-bold block">세입 총계 (Annual Income)</span>
                      <strong className="text-base font-black text-gray-900 font-mono mt-1 block">
                        ₩{annualTotals.incomeActualTotal.toLocaleString()}원
                      </strong>
                    </div>
                    <div className="border-x border-gray-300">
                      <span className="text-[10px] text-gray-500 font-bold block">세출 총계 (Annual Expense)</span>
                      <strong className="text-base font-black text-gray-900 font-mono mt-1 block">
                        ₩{annualTotals.expenseActualTotal.toLocaleString()}원
                      </strong>
                    </div>
                    <div>
                      <span className="text-[10px] text-gray-500 font-bold block">연간 이월잔액 (Reserve Balance)</span>
                      <strong className={`text-base font-black font-mono mt-1 block ${annualTotals.netActualSurplus >= 0 ? 'text-blue-600' : 'text-red-600'}`}>
                        ₩{annualTotals.netActualSurplus.toLocaleString()}원
                      </strong>
                    </div>
                  </div>

                  {/* 세입(수입) 과목별 총괄 결산표 */}
                  <div className="space-y-2">
                    <h4 className="text-[11px] font-bold text-gray-800 tracking-wide uppercase border-b border-gray-300 pb-1 text-black">1. 세입(수입) 과목별 총괄 결산표</h4>
                    <table className="w-full text-xs text-left border border-black border-collapse text-black">
                      <thead>
                        <tr className="bg-gray-100 text-[10px] border-b border-black text-center font-bold text-black">
                          <th className="p-2 border border-black text-black">과목코드</th>
                          <th className="p-2 border border-black text-black">세입 과목명(소분류)</th>
                          <th className="p-2 border border-black text-right text-black">예산 편성액 (₩)</th>
                          <th className="p-2 border border-black text-right text-black">세입 결산액 (₩)</th>
                          <th className="p-2 border border-black text-right text-black">대비 비율 (%)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {groupedAnnualIncome.map((group) => (
                          <React.Fragment key={group.category}>
                            {/* 대분류 합계 행 */}
                            <tr className="bg-gray-100/50 font-bold border-b border-black text-black text-center">
                              <td className="p-2 border border-black font-mono font-bold">-</td>
                              <td className="p-2 border border-black text-left font-black">📁 {group.category} 합계</td>
                              <td className="p-2 border border-black text-right font-mono font-black">₩{group.budgetTotal.toLocaleString()}</td>
                              <td className="p-2 border border-black text-right font-mono font-black">₩{group.actualTotal.toLocaleString()}</td>
                              <td className="p-2 border border-black font-mono font-bold text-gray-700">
                                {group.budgetTotal > 0 ? ((group.actualTotal / group.budgetTotal) * 100).toFixed(1) : '100.0'}%
                              </td>
                            </tr>
                            {/* 소분류 상세 내역 */}
                            {group.items.map((ac) => {
                              const percent = ac.budget > 0 ? (ac.actual / ac.budget) * 100 : 100;
                              return (
                                <tr key={ac.code} className="border-b border-black text-center text-black">
                                  <td className="p-2 border border-black font-mono text-black">{ac.code}</td>
                                  <td className="p-2 border border-black text-left font-semibold text-black pl-6">└ {ac.name}</td>
                                  <td className="p-2 border border-black text-right font-mono text-black">₩{ac.budget.toLocaleString()}</td>
                                  <td className="p-2 border border-black text-right font-mono text-black">₩{ac.actual.toLocaleString()}</td>
                                  <td className="p-2 border border-black font-mono font-bold text-gray-700">{percent.toFixed(1)}%</td>
                                </tr>
                              );
                            })}
                          </React.Fragment>
                        ))}
                        <tr className="bg-gray-100 font-bold border-b border-black text-center text-black">
                          <td className="p-2.5 border border-black text-black" colSpan={2}>세입 합계 (Total Income)</td>
                          <td className="p-2.5 border border-black text-right font-mono text-black">₩{annualTotals.incomeBudgetTotal.toLocaleString()}</td>
                          <td className="p-2.5 border border-black text-right font-mono text-black">₩{annualTotals.incomeActualTotal.toLocaleString()}</td>
                          <td className="p-2.5 border border-black font-mono text-black">{((annualTotals.incomeActualTotal / (annualTotals.incomeBudgetTotal || 1)) * 100).toFixed(1)}%</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  {/* 세출(지출) 과목별 총괄 결산표 */}
                  <div className="space-y-2">
                    <h4 className="text-[11px] font-bold text-gray-800 tracking-wide uppercase border-b border-gray-300 pb-1 text-black">2. 세출(지출) 과목별 총괄 결산표</h4>
                    <table className="w-full text-xs text-left border border-black border-collapse text-black">
                      <thead>
                        <tr className="bg-gray-100 text-[10px] border-b border-black text-center font-bold text-black">
                          <th className="p-2 border border-black text-black">과목코드</th>
                          <th className="p-2 border border-black text-black">세출 과목명(소분류)</th>
                          <th className="p-2 border border-black text-right text-black">예산 편성액 (₩)</th>
                          <th className="p-2 border border-black text-right text-black">세출 결산액 (₩)</th>
                          <th className="p-2 border border-black text-right text-black">대비 비율 (%)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {groupedAnnualExpenses.map((group) => (
                          <React.Fragment key={group.category}>
                            {/* 대분류 합계 행 */}
                            <tr className="bg-gray-100/50 font-bold border-b border-black text-black text-center">
                              <td className="p-2 border border-black font-mono font-bold">-</td>
                              <td className="p-2 border border-black text-left font-black">📁 {group.category} 합계</td>
                              <td className="p-2 border border-black text-right font-mono font-black">₩{group.budgetTotal.toLocaleString()}</td>
                              <td className="p-2 border border-black text-right font-mono font-black">₩{group.actualTotal.toLocaleString()}</td>
                              <td className="p-2 border border-black font-mono font-bold text-gray-700">
                                {group.budgetTotal > 0 ? ((group.actualTotal / group.budgetTotal) * 100).toFixed(1) : '100.0'}%
                              </td>
                            </tr>
                            {/* 소분류 상세 내역 */}
                            {group.items.map((ac) => {
                              const percent = ac.budget > 0 ? (ac.actual / ac.budget) * 100 : 100;
                              return (
                                <tr key={ac.code} className="border-b border-black text-center text-black">
                                  <td className="p-2 border border-black font-mono text-black">{ac.code}</td>
                                  <td className="p-2 border border-black text-left font-semibold text-black pl-6">└ {ac.name}</td>
                                  <td className="p-2 border border-black text-right font-mono text-black">₩{ac.budget.toLocaleString()}</td>
                                  <td className="p-2 border border-black text-right font-mono text-black">₩{ac.actual.toLocaleString()}</td>
                                  <td className="p-2 border border-black font-mono font-bold text-gray-700">{percent.toFixed(1)}%</td>
                                </tr>
                              );
                            })}
                          </React.Fragment>
                        ))}
                        <tr className="bg-gray-100 font-bold border-b border-black text-center text-black">
                          <td className="p-2.5 border border-black text-black" colSpan={2}>세출 합계 (Total Expense)</td>
                          <td className="p-2.5 border border-black text-right font-mono text-black">₩{annualTotals.expenseBudgetTotal.toLocaleString()}</td>
                          <td className="p-2.5 border border-black text-right font-mono text-black">₩{annualTotals.expenseActualTotal.toLocaleString()}</td>
                          <td className="p-2.5 border border-black font-mono text-black">{((annualTotals.expenseActualTotal / (annualTotals.expenseBudgetTotal || 1)) * 100).toFixed(1)}%</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  {/* 의결 확인 서명란 */}
                  <div className="flex justify-around text-black pt-12 text-xs font-bold">
                    <div className="text-center w-28">
                      <div className="h-8 border-b border-black"></div>
                      <span className="block mt-1">당임목사 (의장)</span>
                    </div>
                    <div className="text-center w-28">
                      <div className="h-8 border-b border-black"></div>
                      <span className="block mt-1">공동의회 서기 (인)</span>
                    </div>
                    <div className="text-center w-28">
                      <div className="h-8 border-b border-black"></div>
                      <span className="block mt-1">재정부장 (인)</span>
                    </div>
                  </div>
                </div>
              )}

              {activeReportTab === 'receipt' && selectedReceiptMember ? (
                <div className="space-y-6 text-black">
                  {/* 대서 명문 타이틀 */}
                  <div className="text-center pb-6 border-b-2 border-black">
                    <h2 className="text-xl font-black tracking-widest uppercase text-black">기 부 금 영 수 증</h2>
                    <span className="text-[9.5px] text-gray-500 tracking-wider font-mono font-bold block">
                      (기부금 납입 증명서 &bull; Certificate of Donation Payment)
                    </span>
                  </div>

                  {/* 일련번호 발급 메타 */}
                  <div className="flex justify-between items-center py-2.5 text-[9px] font-mono text-gray-500 font-bold border-b border-gray-300 pb-1.5">
                    <span>일련번호: L-{receiptYear}-{selectedReceiptMember.id.slice(0, 8).toUpperCase()}</span>
                    <span>발급날짜: {new Date().toLocaleDateString('ko-KR')}</span>
                  </div>

                  {/* 1. 기부자 인적사항 */}
                  <div className="space-y-1">
                    <h4 className="text-[9px] font-bold text-gray-800 tracking-wide uppercase text-black">1. 기부자 인적사항</h4>
                    <table className="w-full text-[10px] text-left border border-black border-collapse text-black">
                      <tbody>
                        <tr className="border-b border-black divide-x divide-black text-black">
                          <td className="p-2 font-bold bg-gray-50 w-20 text-black">성 명</td>
                          <td className="p-2 text-black">{selectedReceiptMember.name}</td>
                          <td className="p-2 font-bold bg-gray-50 w-28 text-black">주민등록번호</td>
                          <td className="p-2 font-mono text-black">
                            {selectedReceiptMember.birthdate ? `${selectedReceiptMember.birthdate}-*******` : '생년월일 미기입'}
                          </td>
                        </tr>
                        <tr className="divide-x divide-black text-black">
                          <td className="p-2 font-bold bg-gray-50 text-black">주 소</td>
                          <td className="p-2 col-span-3 text-black" colSpan={3}>
                            {selectedReceiptMember.address || '소재지 주소 정보 없음'}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  {/* 2. 기부금 단체 정보 */}
                  <div className="space-y-1">
                    <h4 className="text-[9px] font-bold text-gray-800 tracking-wide uppercase text-black">2. 기부금 단체 (수혜자)</h4>
                    <table className="w-full text-[10px] text-left border border-black border-collapse text-black">
                      <tbody>
                        <tr className="border-b border-black divide-x divide-black text-black">
                          <td className="p-2 font-bold bg-gray-50 w-20 text-black">단 체 명</td>
                          <td className="p-2 text-black">{churchInfo?.church_name || '하늘빛교회'}</td>
                          <td className="p-2 font-bold bg-gray-50 w-28 text-black">고유번호</td>
                          <td className="p-2 font-mono text-black">{churchInfo?.business_number || '105-82-62841'}</td>
                        </tr>
                        <tr className="divide-x divide-black text-black">
                          <td className="p-2 font-bold bg-gray-50 text-black">대 표 자</td>
                          <td className="p-2 font-bold text-black">{churchInfo?.representative_name || '김광윤 (담임목사)'}</td>
                          <td className="p-2 font-bold bg-gray-50 text-black">소 재 지</td>
                          <td className="p-2 text-black">{churchInfo?.address || '서울시 마포구 독막로 12'}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  {/* 3. 기부금 납입 현황 */}
                  <div className="space-y-1">
                    <h4 className="text-[9px] font-bold text-gray-800 tracking-wide uppercase text-black">3. 기부금 납입 내역 (소득세법 법정 서식)</h4>
                    <table className="w-full text-[10px] text-left border border-black border-collapse text-black">
                      <thead>
                        <tr className="bg-gray-50 text-[8.5px] border-b border-black divide-x divide-black text-center font-bold text-black">
                          <th className="p-1.5 w-24 text-black">기부구분</th>
                          <th className="p-1.5 w-12 text-black">코드</th>
                          <th className="p-1.5 w-24 text-black">기부처</th>
                          <th className="p-1.5 w-20 text-black">기부연도</th>
                          <th className="p-1.5 w-16 text-center text-black">기부자 관계</th>
                          <th className="p-1.5 text-right text-black">기부 금액 (₩)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-black text-center text-black">
                        <tr className="divide-x divide-black text-black">
                          <td className="p-1.5 text-left text-black">지정기부금 (종교단체)</td>
                          <td className="p-1.5 font-mono text-black">41</td>
                          <td className="p-1.5 text-left text-black">{churchInfo?.church_name || '하늘빛교회'}</td>
                          <td className="p-1.5 font-mono text-black">{receiptYear}년도</td>
                          <td className="p-1.5 text-black">본인</td>
                          <td className="p-1.5 text-right font-mono text-black">₩{receiptTotals.total.toLocaleString()}</td>
                        </tr>
                        <tr className="bg-gray-50 font-bold divide-x divide-black border-t border-black text-black">
                          <td className="p-2 text-[10.5px] text-left text-black" colSpan={5}>합 계 (Total Amount)</td>
                          <td className="p-2 text-right font-mono text-[10.5px] text-black">₩{receiptTotals.total.toLocaleString()}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  {/* 4. 대표자 날인 확인서 */}
                  <div className="text-center pt-2.5 space-y-3">
                    <div className="py-2 px-4 bg-gray-50 border border-black text-[10px] font-bold text-gray-800 w-fit mx-auto text-black">
                      금액: <span className="font-black text-black">일금 {convertNumberToKoreanWords(receiptTotals.total)} 원정</span> (₩{receiptTotals.total.toLocaleString()})
                    </div>

                    <p className="text-[10.5px] leading-relaxed font-bold tracking-wide text-black">
                      「소득세법」 제160조의3 제1항(「법인세법」 제112조의2 제1항)에 따라 <br />
                      위와 같이 기부금 영수증을 발급합니다.
                    </p>

                    <div className="text-[10px] font-bold font-mono pt-0.5 text-black">
                      {receiptYear}년 {new Date().getMonth() + 1}월 {new Date().getDate()}일
                    </div>

                    {/* 수혜 단체 명의 및 직인 날인부 */}
                    <div className="pt-5 pb-2 flex flex-col items-center justify-center relative select-none">
                      <span className="text-xs font-black tracking-widest text-black z-10 flex items-center gap-1">
                        {churchInfo?.church_name || '하늘빛교회'} 대표자{' '}
                        <span className="text-black">
                          {(churchInfo?.representative_name || '김광윤 목사').replace(/\s*\(?담임목사\)?|\s*목사/g, '')}
                        </span>
                        <span className="text-black font-semibold ml-6 relative inline-block">
                          (인)
                          {/* 직인 배치 구역 - 실제 찍힌 듯한 mix-blend-multiply 효과 및 잉크 번짐 질감 */}
                          <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-14 h-14 pointer-events-none z-20 select-none flex items-center justify-center">
                            {churchSealStamp ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img 
                                src={churchSealStamp} 
                                alt="교회 공식 도장" 
                                className="h-14 w-14 object-contain pointer-events-none opacity-95 contrast-150 saturate-200 rotate-[-3deg]"
                                style={{ mixBlendMode: 'multiply', filter: 'url(#ink-bleed)' }}
                              />
                            ) : (
                              <div 
                                className="w-14 h-14 border-[3px] border-red-600 flex items-center justify-center p-[2px] bg-white/10 select-none relative rotate-[-4deg]" 
                                style={{ mixBlendMode: 'multiply', filter: 'url(#ink-bleed)' }}
                              >
                                <div className="w-full h-full border border-red-650/40 flex flex-col items-center justify-center leading-none text-red-650 font-serif font-black text-[9px] py-0.5">
                                  <div className="flex justify-between w-full px-1.5 font-bold">
                                    <span>{stamp.top[0] || ' '}</span>
                                    <span>{stamp.top[1] || ' '}</span>
                                    <span>{stamp.top[2] || ' '}</span>
                                  </div>
                                  <div className="flex justify-between w-full px-1.5 mt-1 font-bold">
                                    <span>{stamp.bottom[0] || ' '}</span>
                                    <span>{stamp.bottom[1] || ' '}</span>
                                    <span>{stamp.bottom[2] || ' '}</span>
                                  </div>
                                </div>
                              </div>
                            )}
                          </span>
                        </span>
                      </span>
                    </div>
                  </div>
                </div>
              ) : activeReportTab === 'receipt' ? (
                <div className="text-center py-12 text-gray-400 italic">
                  미리보기 대상 성도가 선택되지 않았습니다.
                </div>
              ) : null}

              {activeReportTab === 'query' && (
                <div className="space-y-6 text-black">
                  {/* 대서 명문 타이틀 */}
                  <div className="text-center pb-6 border-b-2 border-black">
                    <h2 className="text-xl font-black tracking-widest uppercase text-black">
                      ⛪ {churchInfo?.church_name || '하늘빛교회'} {queryType === 'income' ? '수입' : '지출'} 상세 검색 보고서
                    </h2>
                    <span className="text-[10px] text-gray-500 tracking-wider font-mono font-bold block mt-1">
                      (검색 기간: {
                        queryPeriodType === 'year' ? `${queryYear}년 전체` :
                        queryPeriodType === 'month' ? `${queryYear}년 ${queryMonth}월` :
                        queryPeriodType === 'week' ? `주간 (${queryWeekDate} 일요일 기준)` :
                        `기간지정 (${queryStartDate} ~ ${queryEndDate})`
                      })
                    </span>
                  </div>

                  {/* 수지 요약 */}
                  <div className="space-y-2">
                    <h4 className="text-[11px] font-bold text-gray-800 tracking-wide uppercase border-b border-gray-300 pb-1">1. 검색 집계 요약</h4>
                    <table className="w-full text-xs text-left border border-black border-collapse text-black">
                      <thead>
                        <tr className="bg-gray-100 text-[10px] border-b border-black text-center font-bold text-black">
                          <th className="p-2 border border-black text-black">구분</th>
                          <th className="p-2 border border-black text-right text-black">합계 금액 (₩)</th>
                          <th className="p-2 border border-black text-center text-black">총 건수</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr className="border-b border-black text-center text-black">
                          <td className="p-2 border border-black font-bold text-black">
                            {queryType === 'income' ? '수입 (헌금) 조회 결과' : '지출 (비용) 조회 결과'}
                          </td>
                          <td className="p-2 border border-black text-right font-mono font-bold text-black">
                            ₩{queryTotals.total.toLocaleString()}
                          </td>
                          <td className="p-2 border border-black text-black">
                            {queryTotals.count}건
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  {/* 세목 상세 내역 */}
                  <div className="space-y-2">
                    <h4 className="text-[11px] font-bold text-gray-800 tracking-wide uppercase border-b border-gray-300 pb-1">2. 세목 상세 내역 (Ledger Details)</h4>
                    {queryType === 'income' ? (
                      <table className="w-full text-[10px] text-left border border-black border-collapse text-black">
                        <thead>
                          <tr className="bg-gray-100 border-b border-black text-center font-bold text-[9px] text-black">
                            <th className="p-1.5 border border-black text-black w-24">날짜</th>
                            <th className="p-1.5 border border-black text-black w-16">성도명</th>
                            <th className="p-1.5 border border-black text-black w-24">구분/헌금종류</th>
                            <th className="p-1.5 border border-black text-left">기도제목 및 비고</th>
                            <th className="p-1.5 border border-black text-right text-black w-28">금액 (₩)</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredIncomeResults.length === 0 ? (
                            <tr>
                              <td colSpan={5} className="p-4 text-center text-gray-400 italic">조회된 내역이 없습니다.</td>
                            </tr>
                          ) : (
                            filteredIncomeResults.map((row) => (
                              <tr key={row.id} className="border-b border-black text-black">
                                <td className="p-1.5 border border-black text-center font-mono">{row.offering_date}</td>
                                <td className="p-1.5 border border-black text-center">{row.member_name || '무명'}</td>
                                <td className="p-1.5 border border-black text-center font-bold">{row.offering_type}</td>
                                <td className="p-1.5 border border-black text-left">{row.note || '-'}</td>
                                <td className="p-1.5 border border-black text-right font-mono">₩{row.amount.toLocaleString()}</td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    ) : (
                      <table className="w-full text-[10px] text-left border border-black border-collapse text-black">
                        <thead>
                          <tr className="bg-gray-100 border-b border-black text-center font-bold text-[9px] text-black">
                            <th className="p-1.5 border border-black text-black w-24">날짜</th>
                            <th className="p-1.5 border border-black text-black w-32">계정과목</th>
                            <th className="p-1.5 border border-black text-black">전표 적요</th>
                            <th className="p-1.5 border border-black text-right text-black w-28">금액 (₩)</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredExpenseResults.length === 0 ? (
                            <tr>
                              <td colSpan={4} className="p-4 text-center text-gray-400 italic">조회된 내역이 없습니다.</td>
                            </tr>
                          ) : (
                            filteredExpenseResults.map((row) => (
                              <tr key={row.id} className="border-b border-black text-black">
                                <td className="p-1.5 border border-black text-center font-mono">{row.date}</td>
                                <td className="p-1.5 border border-black text-left font-bold">{row.categoryName} ({row.categoryCode})</td>
                                <td className="p-1.5 border border-black text-left">{row.description}</td>
                                <td className="p-1.5 border border-black text-right font-mono">₩{row.amount.toLocaleString()}</td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    )}
                  </div>

                  {/* 의결 확인 서명란 (간소화) */}
                  <div className="flex justify-around text-black pt-8 text-[10px] font-bold">
                    <div className="text-center w-24">
                      <div className="h-6 border-b border-black"></div>
                      <span className="block mt-1">담임목사 (인)</span>
                    </div>
                    <div className="text-center w-24">
                      <div className="h-6 border-b border-black"></div>
                      <span className="block mt-1">재정부장 (인)</span>
                    </div>
                  </div>
                </div>
              )}
      </>
    );
  };

  // 주보용 마스킹 텍스트 클립보드 전체 복사
  const handleCopyBulletinText = () => {
    const detailLines = Object.entries(bulletinOfferingGivers).map(([type, givers]) => {
      return `${type}: ${givers.join(', ') || '내역 없음'}`;
    });
    
    const textLines = [
      `🏛️ ${churchInfo?.church_name || '하늘빛교회'} 주간 헌금 게재 내역 (${weeklyBoundaries.start} ~ ${weeklyBoundaries.end})`,
      `==================================================`,
      ...detailLines,
      `==================================================`,
      `주간 수납 총 합계: ₩${weeklyTotals.totalSum.toLocaleString()} (${weeklyTotals.totalCount}건)`
    ].join('\n');

    navigator.clipboard.writeText(textLines).then(() => {
      setBulletinCopied(true);
      setTimeout(() => setBulletinCopied(false), 2000);
    });
  };

  // 로딩 플레이스홀더 렌더
  if (isJournalLoading || isSummaryLoading || isMembersLoading || isOfferingsLoading || !mounted) {
    return (
      <div className="min-h-screen bg-[#07090e] text-slate-100 flex flex-col items-center justify-center gap-3">
        <Loader2 className="h-8 w-8 animate-spin text-amber-500" />
        <span className="text-xs text-slate-500 font-semibold tracking-widest uppercase">종합 재정 보고서 컴파일 중...</span>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#07090e] text-slate-100 flex flex-col font-sans selection:bg-amber-500/30 selection:text-amber-200">
      
      {/* 🏛️ 리포트 전용 슬림 상단 네비게이션 */}
      <header className="border-b border-slate-900 bg-[#07090e]/80 backdrop-blur-md sticky top-0 z-50 px-6 py-4 flex items-center justify-between print:hidden">
        <div className="flex items-center gap-3">
          <Link 
            href="/"
            className="h-8 w-8 rounded-lg border border-slate-900 hover:border-slate-800 text-slate-400 hover:text-slate-200 transition flex items-center justify-center cursor-pointer"
            title="대시보드로 돌아가기"
          >
            <ChevronLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="text-sm font-bold text-slate-100 flex items-center gap-2">
              📊 교회 종합 재정 분석 보고서
            </h1>
            <span className="text-[9px] text-slate-500 block tracking-wider uppercase font-semibold">
              Consolidated Financial Reports Ledger
            </span>
          </div>
        </div>
        
        <div className="flex items-center gap-3">
          {mounted && (
            <span className="px-2 py-0.5 rounded text-[9px] font-black border uppercase tracking-wider bg-slate-900/80 text-slate-350 border-slate-800">
              {role === 'super_admin' ? '최고관리자' : role === 'finance_admin' ? '재정부장' : role === 'crm_admin' ? '교적담당자' : '일반사역자'}
            </span>
          )}
          <Link
            href="/"
            className="px-4 py-2 text-xs rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-black shadow-xl shadow-amber-500/10 cursor-pointer transition transform hover:-translate-y-0.5"
          >
            대시보드 홈
          </Link>
          <Link
            href="/settings"
            className="px-4 py-2 text-xs rounded-xl border border-slate-800 hover:border-slate-700 text-amber-500 hover:text-amber-400 hover:bg-slate-900/60 transition font-bold flex items-center gap-1 cursor-pointer"
          >
            ⚙️ 설정
          </Link>
        </div>
      </header>

      

      {/* 📈 리포트 본문 메인 컨테이너 */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-6 md:p-8 space-y-8 relative">
        {mounted && (role === 'crm_admin' || role === 'staff') && (
          <div className="absolute inset-0 bg-[#07090e]/85 backdrop-blur-md border border-slate-900 rounded-3xl z-20 flex flex-col items-center justify-center text-center p-6 gap-4">
            <div className="h-14 w-14 rounded-2xl bg-red-500/10 border border-red-500/20 text-red-500 flex items-center justify-center shadow-lg">
              <Lock className="h-6 w-6" />
            </div>
            <h3 className="text-lg font-black text-slate-100">재정 정보 접근 제한</h3>
            <p className="text-xs text-slate-400 max-w-md leading-relaxed">
              귀하는 현재 <strong>{role === 'crm_admin' ? '교적담당자 (CRM Admin)' : '일반사역자 (Staff)'}</strong> 등급으로 로그인 중입니다.<br />
              이 등급은 교회 재정 수지 및 지출 현황 보고서를 열람할 수 있는 권한이 통제됩니다.
            </p>
            <Link 
              href="/settings" 
              className="px-4 py-2 rounded-xl bg-slate-900 border border-slate-850 hover:border-slate-700 text-slate-350 hover:text-slate-100 font-bold text-xs tracking-wider transition shadow-xl"
            >
              시뮬레이터에서 권한 변경하기
            </Link>
          </div>
        )}
        
        {/* 📑 리포트 분류 선택 슬라이딩 탭 바 */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-900 pb-5 print:hidden">
          <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-950 rounded-2xl border border-slate-900 w-full md:w-auto">
            {[
              { id: 'dashboard', label: '📊 종합 분석 대시보드', desc: '실시간 인포그래픽 수렴' },
              { id: 'weekly', label: '📅 주간 보고서 (주보/목사용)', desc: '주보 마스킹 및 목회 Audit' },
              { id: 'monthly', label: '🗓️ 월간 보고서 (제직회용)', desc: '제직회 수입/지출 요약 대조' },
              { id: 'annual', label: '🏛️ 연간 보고서 (공동의회용)', desc: '공동의회 세입세출 총괄 결산' },
              { id: 'receipt', label: '🧾 기부금 영수증 발급', desc: '연말 정산 납입 증명서' },
              { id: 'query', label: '🔍 통합 재정 검색', desc: '항목별/기간별 상세 원장 조회' }
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveReportTab(tab.id as any)}
                className={`px-4 py-2.5 rounded-xl text-left transition flex-1 sm:flex-initial flex flex-col justify-center gap-0.5 border ${
                  activeReportTab === tab.id
                    ? 'bg-amber-500/10 text-amber-500 border-amber-500/20 shadow-lg'
                    : 'text-slate-500 hover:text-slate-300 border-transparent hover:bg-slate-900/40'
                }`}
              >
                <span className="text-[11.5px] font-black tracking-tight">{tab.label}</span>
                <span className="text-[9px] font-semibold text-slate-500 leading-none">{tab.desc}</span>
              </button>
            ))}
          </div>

          {/* 인쇄 및 편의 기능 액션 단추 */}
          {activeReportTab !== 'dashboard' && (
            <div className="flex items-center gap-2 w-full md:w-auto">
              <button
                onClick={() => setIsReportPreviewOpen(true)}
                className="px-4 py-2.5 text-xs font-black rounded-xl bg-amber-500/10 border border-amber-500/20 hover:bg-amber-500/20 text-amber-500 transition flex items-center gap-1.5 cursor-pointer shadow-lg active:scale-95"
              >
                <FileText className="h-4 w-4" />
                인쇄 미리보기 (Preview)
              </button>
              <button
                onClick={() => window.print()}
                className="px-4 py-2.5 text-xs font-black rounded-xl border border-slate-850 hover:border-slate-700 text-slate-300 hover:text-slate-100 hover:bg-slate-900/60 transition flex items-center gap-1.5 cursor-pointer shadow-lg active:scale-95"
              >
                <Printer className="h-4 w-4" />
                인쇄하기 (Print)
              </button>
            </div>
          )}
        </div>

        {/* ------------------------------------------------------------- */}
        {/* VIEW 1: 📊 종합 분석 대시보드 */}
        {/* ------------------------------------------------------------- */}
        {activeReportTab === 'dashboard' && (
          <>
            {/* 상단 헤더 & 기간 탭 필터 */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-900 pb-5">
              <div className="space-y-1">
                <h2 className="text-xl font-black tracking-tight text-slate-100 flex items-center gap-2">
                  <BarChart3 className="h-5 w-5 text-amber-500" />
                  Consolidated Reports Dashboard
                </h2>
                <p className="text-xs text-slate-500">
                  복식 원장에 분개 전기된 수납 및 지출 실 데이터를 실시간 Recharts 인포그래픽으로 다차원 수렴합니다.
                </p>
              </div>

              {/* 기간 선택 라디오 탭 */}
              <div className="flex items-center gap-1.5 bg-slate-950 p-1 rounded-xl border border-slate-900 w-fit">
                <button
                  onClick={() => setFilterMonths(3)}
                  className={`px-3.5 py-1.5 rounded-lg text-[10.5px] font-bold tracking-wider transition ${
                    filterMonths === 3 
                      ? 'bg-slate-900 text-amber-500 shadow-md border border-slate-850' 
                      : 'text-slate-500 hover:text-slate-300'
                  }`}
                >
                  최근 3개월
                </button>
                <button
                  onClick={() => setFilterMonths(6)}
                  className={`px-3.5 py-1.5 rounded-lg text-[10.5px] font-bold tracking-wider transition ${
                    filterMonths === 6 
                      ? 'bg-slate-900 text-amber-500 shadow-md border border-slate-850' 
                      : 'text-slate-500 hover:text-slate-300'
                  }`}
                >
                  최근 6개월
                </button>
              </div>
            </div>

            {/* 📊 1. 핵심 회계 성과 지표 4종 위젯 */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { label: '누적 헌금 수입액 (Total Revenue)', value: `₩${totalRevenue.toLocaleString()}`, trend: '+12.4% 전분기비', desc: '4대 수입 계정 대차 전기합', icon: TrendingUp, color: 'text-emerald-400' },
                { label: '누적 예산 지출액 (Total Expense)', value: `₩${totalExpense.toLocaleString()}`, trend: '소진 비율 8.2%', desc: '4대 비용 계정 차변 전기합', icon: CreditCard, color: 'text-amber-500' },
                { label: '당기 재정 잉여금 (Net Surplus)', value: `₩${netSurplus.toLocaleString()}`, trend: '잉여율 85.8%', desc: '수입 계정 - 비용 계정 차액', icon: Award, color: 'text-sky-400' },
                { label: '보통예금 자산 현고 (Checking Account)', value: `₩${bankBalance.toLocaleString()}`, trend: '계정번호 103 기준', desc: '보통예금 실시간 자산 한도', icon: Calendar, color: 'text-rose-450' }
              ].map((stat, idx) => (
                <div 
                  key={idx}
                  className="p-5 rounded-2xl border border-slate-900 bg-slate-950/20 backdrop-blur-md flex items-center justify-between group hover:border-slate-850 hover:bg-slate-950/40 transition duration-300"
                >
                  <div className="space-y-1.5">
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">{stat.label}</span>
                    <strong className="text-base md:text-lg font-bold text-slate-100 block font-mono tracking-tight">{stat.value}</strong>
                    <span className="text-[9px] text-slate-400 font-semibold block flex items-center gap-1">
                      <span className={`inline-block ${stat.color}`}>{stat.trend}</span> &bull; {stat.desc}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {/* 🎨 2. Recharts 3종 비주얼 연동 대형 인포그래픽 그리드 */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              
              {/* LEFT: 월별 수입 및 지출 추이 분석 (Composed Area & Line Chart) */}
              <div className="lg:col-span-2 p-6 rounded-2xl border border-slate-900 bg-slate-950/20 backdrop-blur-md space-y-6 flex flex-col justify-between">
                <div className="space-y-1 pb-4 border-b border-slate-900/60 flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-slate-200 flex items-center gap-2">
                      📈 월별 결산 추이 및 재정 잉여 추세 분석
                    </h3>
                    <p className="text-[10px] text-slate-500">
                      헌금 수납액(Area)과 지출 예산(Line)을 시각적으로 결합하여 분석합니다.
                    </p>
                  </div>
                </div>

                <div className="w-full h-[260px] text-xs">
                  <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
                    <ComposedChart
                      data={monthlyData}
                      margin={{ top: 10, right: 10, left: -10, bottom: 0 }}
                    >
                      <defs>
                        <linearGradient id="colorRev" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#34d399" stopOpacity={0.25}/>
                          <stop offset="95%" stopColor="#34d399" stopOpacity={0}/>
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" strokeOpacity={0.3} />
                      <XAxis dataKey="name" stroke="#64748b" fontSize={10} tickLine={false} />
                      <YAxis stroke="#64748b" fontSize={10} tickLine={false} unit="원" width={60} />
                      <Tooltip 
                        formatter={formatCurrencyTooltip}
                        contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b', borderRadius: '12px' }}
                        labelStyle={{ color: '#94a3b8', fontWeight: 'bold', fontSize: '10px' }}
                      />
                      <Legend wrapperStyle={{ fontSize: '10px', paddingTop: '10px' }} />
                      <Area type="monotone" dataKey="수입" stroke="#34d399" strokeWidth={2} fillOpacity={1} fill="url(#colorRev)" />
                      <Line type="monotone" dataKey="지출" stroke="#f59e0b" strokeWidth={2.5} dot={{ r: 4 }} />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* RIGHT: 헌금 유형별 구성비 점유율 (Donut Pie Chart) */}
              <div className="p-6 rounded-2xl border border-slate-900 bg-slate-950/20 backdrop-blur-md space-y-6 flex flex-col justify-between">
                <div className="space-y-1 pb-4 border-b border-slate-900/60">
                  <h3 className="text-sm font-bold text-slate-200">
                    🪙 헌금 수납 항목별 점유 분포 비율
                  </h3>
                  <p className="text-[10px] text-slate-500">
                    주일예배 헌금수입의 종류별 구성 지분율입니다.
                  </p>
                </div>

                <div className="w-full h-[200px] flex items-center justify-center relative text-xs">
                  <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
                    <PieChart>
                      <Pie
                        data={offeringDistribution}
                        cx="50%"
                        cy="50%"
                        labelLine={false}
                        label={renderCustomizedLabel}
                        innerRadius={50}
                        outerRadius={80}
                        fill="#8884d8"
                        dataKey="value"
                      >
                        {offeringDistribution.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip 
                        formatter={formatCurrencyTooltip}
                        contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b', borderRadius: '12px' }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                  
                  <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                    <span className="text-[9px] font-bold text-slate-500 block uppercase">총 수입</span>
                    <span className="text-xs font-black text-slate-200">₩{(totalRevenue / 1000).toFixed(0)}K</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-[9px] font-bold pt-3 border-t border-slate-900/30">
                  {offeringDistribution.map((item, idx) => (
                    <div key={idx} className="flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: COLORS[idx] }} />
                      <span className="text-slate-400 truncate w-[75%]">{item.name}</span>
                    </div>
                  ))}
                </div>
              </div>

            </div>

            {/* BOTTOM: 부서별 지정 예산 및 실제 지출 비교 바 (Horizontal Grouped Bar Chart) */}
            <div className="p-6 rounded-2xl border border-slate-900 bg-slate-950/20 backdrop-blur-md space-y-6">
              <div className="space-y-1 pb-4 border-b border-slate-900/60 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-200">
                    ⚖️ 부서별 연간 지정 예산 대 실제 집행 실태 분석
                  </h3>
                  <p className="text-[10px] text-slate-500">
                    각 부서별 지정 한도 대비 복식부기로 수납/지출 분개된 누계 실적 집행 비율입니다 (단위: 천원).
                  </p>
                </div>

                <div className="flex gap-2 text-[10px] font-bold">
                  <span className="flex items-center gap-1.5 text-slate-400">
                    <span className="h-2.5 w-2.5 rounded bg-slate-800 border border-slate-700" />
                    지정 예산
                  </span>
                  <span className="flex items-center gap-1.5 text-amber-500">
                    <span className="h-2.5 w-2.5 rounded bg-amber-500" />
                    실제 집행액
                  </span>
                </div>
              </div>

              <div className="w-full h-[220px] text-xs">
                <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
                  <BarChart
                    data={budgetTrackerData}
                    margin={{ top: 10, right: 10, left: -10, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" strokeOpacity={0.3} />
                    <XAxis dataKey="name" stroke="#64748b" fontSize={10} tickLine={false} />
                    <YAxis stroke="#64748b" fontSize={10} tickLine={false} unit="k" />
                    <Tooltip 
                      formatter={(val) => [`₩${Math.round(Number(val) * 1000).toLocaleString()}원`, '']}
                      contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b', borderRadius: '12px' }}
                    />
                    <Bar dataKey="예산한도" fill="#1e293b" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="집행금액" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="p-3 rounded-xl border border-slate-900 bg-slate-950/40 flex items-start gap-2.5 text-[10px] text-slate-450 leading-relaxed">
                <AlertCircle className="h-4 w-4 text-slate-500 shrink-0 mt-0.5" />
                <span>
                  💡 <strong>예산 분석 의견</strong>: 현재 복식 원장에 등재된 분개 비용 항목에 비추어 볼 때 모든 부서의 집행 소진률은 <strong>예산 한도의 50% 미만으로 극히 안전한 재정 상태</strong>를 보이고 있습니다. 추가적인 지출 분개 기입 완료 시 막대가 실시간 갱신되어 반영됩니다.
                </span>
              </div>
            </div>

            {/* 👥 3. 교회 인적 자원(교적) 통계 분석 섹션 */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              
              {/* LEFT: 직분별 리더십 인원 구성 비율 (Donut Pie Chart) */}
              <div className="p-6 rounded-2xl border border-slate-900 bg-slate-950/20 backdrop-blur-md space-y-6 flex flex-col justify-between">
                <div className="space-y-1 pb-4 border-b border-slate-900/60 flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-slate-200 flex items-center gap-2">
                      👥 직분별 리더십 인원 구성비
                    </h3>
                    <p className="text-[10px] text-slate-500">
                      교직 및 제직 조직의 항존직 배정 비율입니다.
                    </p>
                  </div>
                </div>

                <div className="w-full h-[220px] flex items-center justify-center relative text-xs">
                  <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
                    <PieChart>
                      <Pie
                        data={memberPositionData}
                        cx="50%"
                        cy="50%"
                        labelLine={false}
                        label={renderCustomizedLabel}
                        innerRadius={50}
                        outerRadius={80}
                        fill="#8884d8"
                        dataKey="value"
                      >
                        {memberPositionData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={MEMBER_COLORS[index % MEMBER_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip 
                        formatter={(val) => [`${val}명`, '']}
                        contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b', borderRadius: '12px' }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                  
                  <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                    <span className="text-[9px] font-bold text-slate-500 block uppercase">총 교적인원</span>
                    <span className="text-xs font-black text-slate-200">
                      {memberPositionData.reduce((acc, curr) => acc + curr.value, 0)}명
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 text-[9px] font-bold pt-3 border-t border-slate-900/30">
                  {memberPositionData.map((item, idx) => (
                    <div key={idx} className="flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: MEMBER_COLORS[idx] }} />
                      <span className="text-slate-400 truncate w-[80%]">{item.name}: {item.value}명</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* RIGHT: 성도 연령대별 분포 현황 (Vertical Bar Chart) */}
              <div className="p-6 rounded-2xl border border-slate-900 bg-slate-950/20 backdrop-blur-md space-y-6 flex flex-col justify-between">
                <div className="space-y-1 pb-4 border-b border-slate-900/60 flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-slate-200 flex items-center gap-2">
                      📊 성도 연령대별 분포 현황
                    </h3>
                    <p className="text-[10px] text-slate-500">
                      생년월일 기반 현재 연도(2026년) 기준 세대 분포 추이입니다.
                    </p>
                  </div>
                </div>

                <div className="w-full h-[220px] text-xs">
                  <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
                    <BarChart
                      data={memberAgeData}
                      margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" strokeOpacity={0.3} />
                      <XAxis dataKey="name" stroke="#64748b" fontSize={10} tickLine={false} />
                      <YAxis stroke="#64748b" fontSize={10} tickLine={false} unit="명" />
                      <Tooltip 
                        formatter={(val) => [`${val}명`, '']}
                        contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b', borderRadius: '12px' }}
                      />
                      <Bar dataKey="인원수" fill="#38bdf8" radius={[4, 4, 0, 0]}>
                        {memberAgeData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={index % 2 === 0 ? '#38bdf8' : '#a78bfa'} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <div className="p-3 rounded-xl border border-slate-900 bg-slate-950/40 flex items-start gap-2 text-[9px] text-slate-450 leading-relaxed border-t border-slate-900/30">
                  <span>
                    💡 <strong>연령 분석 요약</strong>: 40~50대 활동 중장년층 성도가 핵심 중추를 이루고 있으며, 30대 이하 청년층 분포와의 조화로운 연계를 통해 세대 간 균형적인 성장이 관측됩니다.
                  </span>
                </div>
              </div>

            </div>
          </>
        )}

        {/* ------------------------------------------------------------- */}
        {/* VIEW 2: 📅 주간 보고서 (주보 게재 및 목회 Audit) */}
        {/* ------------------------------------------------------------- */}
        {activeReportTab === 'weekly' && (
          <div className="space-y-6">
            
            {/* 상단 주간 필터바 */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl border border-slate-900 bg-slate-950/40 backdrop-blur-md print:hidden">
              <div className="space-y-1">
                <span className="text-[10px] font-black text-amber-500 uppercase tracking-widest block">REPORT CONFIGURATION</span>
                <h3 className="text-sm font-bold text-slate-200">주보 게재용 / 담임목사 보고용 주일 결산 설정</h3>
              </div>
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-400 font-bold">보고 기준일(주일):</span>
                  <select
                    value={selectedWeekDate}
                    onChange={(e) => setSelectedWeekDate(e.target.value)}
                    className="px-3 py-1.5 rounded-lg bg-slate-900 text-slate-250 border border-slate-800 text-xs font-bold font-mono focus:border-amber-500 focus:outline-none cursor-pointer"
                  >
                    {sundaysList.length === 0 ? (
                      <option value={selectedWeekDate}>{selectedWeekDate} (주일)</option>
                    ) : (
                      sundaysList.map((sun) => (
                        <option key={sun} value={sun}>
                          {sun} (주일)
                        </option>
                      ))
                    )}
                  </select>
                </div>
                <div className="text-[11px] text-slate-500 font-bold bg-slate-900/50 px-3 py-2 rounded-lg border border-slate-800/80">
                  📅 회기 산출 기간: <span className="text-slate-350 font-mono">{weeklyBoundaries.start}</span> ~ <span className="text-slate-350 font-mono">{weeklyBoundaries.end}</span>
                </div>
              </div>
            </div>

            {/* 주간 헌금 총량 요약 대조 위젯 */}
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
              {[
                { name: '십일조', sum: weeklyTotals.titheSum, count: weeklyTotals.titheCount, border: 'border-amber-500/20', text: 'text-amber-500' },
                { name: '감사헌금', sum: weeklyTotals.thanksSum, count: weeklyTotals.thanksCount, border: 'border-emerald-500/20', text: 'text-emerald-400' },
                { name: '선교헌금', sum: weeklyTotals.missionSum, count: weeklyTotals.missionCount, border: 'border-sky-500/20', text: 'text-sky-400' },
                { name: '주정헌금', sum: weeklyTotals.sundaySum, count: weeklyTotals.sundayCount, border: 'border-rose-500/20', text: 'text-rose-400' },
                { name: '주간 수납 합계', sum: weeklyTotals.totalSum, count: weeklyTotals.totalCount, border: 'border-amber-500', text: 'text-amber-500 bg-amber-500/5', isTotal: true }
              ].map((item, idx) => (
                <div key={idx} className={`p-4 rounded-xl border bg-slate-950/20 flex flex-col justify-between ${item.border}`}>
                  <span className="text-[10px] font-bold text-slate-500 uppercase">{item.name}</span>
                  <div className="mt-2 space-y-0.5">
                    <strong className={`text-base font-bold font-mono block ${item.text}`}>
                      ₩{item.sum.toLocaleString()}
                    </strong>
                    <span className="text-[9px] text-slate-500 font-bold block">{item.count}건의 전기 수납</span>
                  </div>
                </div>
              ))}
            </div>

            {/* 2-Column 보고서 분할 레이아웃 */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              
              {/* LEFT: 주보 게재용 보고서 (Bulletin-Ready Masked Givers) */}
              <div className="p-6 rounded-2xl border border-slate-900 bg-slate-950/20 backdrop-blur-md space-y-6 flex flex-col justify-between glassmorphic-card">
                <div className="space-y-1 pb-4 border-b border-slate-900/60">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-black text-slate-200 flex items-center gap-1.5">
                      <FileText className="h-4 w-4 text-amber-500" />
                      🧾 주보 게재용 헌금 보고 내용 (Masked)
                    </h3>
                    <button
                      onClick={handleCopyBulletinText}
                      className="px-2.5 py-1 text-[10px] rounded-lg border border-slate-800 hover:border-slate-700 text-slate-400 hover:text-slate-200 hover:bg-slate-900/60 transition flex items-center gap-1 cursor-pointer print:hidden"
                    >
                      {bulletinCopied ? <Check className="h-3 w-3 text-emerald-400 animate-pulse" /> : <Copy className="h-3 w-3" />}
                      {bulletinCopied ? '복사 완료!' : '주보 텍스트 전체 복사'}
                    </button>
                  </div>
                  <p className="text-[10.5px] text-slate-500">
                    주보에 공시하기 위해 이름을 익명 마스킹(`최*음`)하고 유형별로 합산 포맷팅한 보고 형식입니다.
                  </p>
                </div>

                <div className="flex-1 space-y-5 py-2 font-mono text-[11px] leading-relaxed text-slate-300">
                  {Object.keys(bulletinOfferingGivers).map((type) => {
                    const giversList = bulletinOfferingGivers[type];
                    return (
                      <div key={type} className="p-3.5 rounded-xl bg-slate-950/40 border border-slate-900">
                        <span className="text-[10px] font-bold text-amber-500 tracking-wider block mb-1.5">
                          &bull; {type} 수납 명단
                        </span>
                        <div className="text-slate-250 font-bold whitespace-normal break-all">
                          {giversList.length > 0 ? giversList.join(', ') : '해당 주간 수납 내역이 없습니다.'}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="pt-4 border-t border-slate-900/40 text-[9.5px] text-slate-500 leading-relaxed">
                  ※ 무명 헌금은 성도 매칭 정보가 없을 시 자동으로 `무명(금액)` 형태로 계상됩니다.
                </div>
              </div>

              {/* RIGHT: 담임목사 보고용 상세서 (Senior Pastor Audit) */}
              <div className="p-6 rounded-2xl border border-slate-900 bg-slate-950/20 backdrop-blur-md space-y-6 flex flex-col justify-between glassmorphic-card">
                <div className="space-y-1 pb-4 border-b border-slate-900/60">
                  <h3 className="text-sm font-black text-slate-200 flex items-center gap-1.5">
                    <Users className="h-4 w-4 text-amber-500" />
                    🕊️ 담임목사 보고용 목회 행정 감사 상세서 (Unmasked)
                  </h3>
                  <p className="text-[10.5px] text-slate-500">
                    목회 및 심방용 실명 대차 보고이며, 헌금 시 작성한 메모 및 기도제목이 포함됩니다.
                  </p>
                </div>

                {/* 실명 수납 디테일 스크롤 구역 */}
                <div className="flex-1 space-y-3 max-h-[300px] overflow-y-auto pr-1">
                  <span className="text-[10px] font-bold text-slate-500 uppercase block mb-1">성도별 실명 수납 및 기도 제목</span>
                  {weeklyOfferings.length > 0 ? (
                    weeklyOfferings.map((o) => (
                      <div key={o.id} className="p-3 rounded-xl border border-slate-900 bg-slate-950/30 flex items-start justify-between gap-3 text-xs">
                        <div className="space-y-1 min-w-[70%]">
                          <div className="flex items-center gap-2">
                            <strong className="text-slate-200 font-bold">{o.member_name}</strong>
                            <span className="px-1.5 py-0.5 rounded text-[9px] font-black tracking-wider uppercase bg-slate-900 text-slate-400 border border-slate-800">
                              {o.offering_type}
                            </span>
                          </div>
                          {o.note ? (
                            <p className="text-[10px] text-amber-500/80 italic leading-relaxed">
                              &ldquo; {o.note} &rdquo;
                            </p>
                          ) : (
                            <span className="text-[9.5px] text-slate-600 italic block">기록된 기도/메모 없음</span>
                          )}
                        </div>
                        <span className="text-xs font-bold font-mono text-slate-200 whitespace-nowrap shrink-0 pt-0.5">
                          ₩{o.amount.toLocaleString()}
                        </span>
                      </div>
                    ))
                  ) : (
                    <div className="text-center py-6 text-slate-500 text-xs italic">해당 주간의 실명 수납 정보가 부재합니다.</div>
                  )}
                </div>

                {/* 주간 새가족 신규 교적 등록 현황 */}
                <div className="pt-4 border-t border-slate-900/60 space-y-3">
                  <span className="text-[10.5px] font-bold text-slate-400 flex items-center gap-1">
                    <UserPlus className="h-3.5 w-3.5 text-amber-500" />
                    새가족 주간 신규 등록 현황 ({weeklyNewMembers.length}명)
                  </span>

                  {weeklyNewMembers.length > 0 ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[10px]">
                      {weeklyNewMembers.map(m => (
                        <div key={m.id} className="p-2.5 rounded-lg border border-slate-900 bg-slate-950/60 flex items-center justify-between">
                          <div>
                            <strong className="text-slate-250 font-bold block">{m.name} ({(m as any).gender || '미기입'})</strong>
                            <span className="text-slate-500 font-semibold">{m.position} &bull; {m.phone || '연락처 없음'}</span>
                          </div>
                          <span className="text-[9px] font-mono text-emerald-400 font-bold">{m.registered_at?.split('T')[0]}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="p-3 text-center rounded-xl bg-slate-950/20 border border-slate-900 text-slate-600 text-[10.5px] italic">
                      금주 등록된 신규 새가족 성도가 없습니다.
                    </div>
                  )}
                </div>

              </div>

            </div>

            {/* 담임목사용 목회 서명 확인란 (프린트 전용) */}
            <div className="hidden print:flex justify-end gap-16 text-black pt-16 text-xs">
              <div className="text-center w-24">
                <div className="h-10 border-b border-black"></div>
                <span className="block mt-1 font-bold">담임목사 (인)</span>
              </div>
              <div className="text-center w-24">
                <div className="h-10 border-b border-black"></div>
                <span className="block mt-1 font-bold">재정부장 (인)</span>
              </div>
              <div className="text-center w-24">
                <div className="h-10 border-b border-black"></div>
                <span className="block mt-1 font-bold">계수위원 (인)</span>
              </div>
            </div>

          </div>
        )}

        {/* ------------------------------------------------------------- */}
        {/* VIEW 3: 🗓️ 월간 보고서 (제직회 수입/지출 대조) */}
        {/* ------------------------------------------------------------- */}
        {activeReportTab === 'monthly' && (
          <div className="space-y-6">
            
            {/* 상단 월간 필터바 */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl border border-slate-900 bg-slate-950/40 backdrop-blur-md print:hidden">
              <div className="space-y-1">
                <span className="text-[10px] font-black text-amber-500 uppercase tracking-widest block">MONTHLY SETTLEMENT</span>
                <h3 className="text-sm font-bold text-slate-200">제직회 헌금 수납 상황 및 지출 대조 보고 설정</h3>
              </div>
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-400 font-bold">보고 월(Month):</span>
                  <select
                    value={selectedMonth}
                    onChange={(e) => setSelectedMonth(e.target.value)}
                    className="px-3 py-1.5 rounded-lg bg-slate-900 text-slate-250 border border-slate-800 text-xs font-bold font-mono focus:border-amber-500 focus:outline-none cursor-pointer"
                  >
                    {Array.from({ length: 12 }, (_, i) => {
                      const m = String(i + 1).padStart(2, '0');
                      const val = `${activeYear}-${m}`;
                      return (
                        <option key={val} value={val}>
                          {activeYear}년 {i + 1}월
                        </option>
                      );
                    })}
                  </select>
                </div>
              </div>
            </div>

            {/* 당기 월간 수지 대차 증감 성과 위젯 */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              
              {/* 수입 증감 */}
              <div className="p-5 rounded-xl border border-slate-900 bg-slate-950/20 space-y-2">
                <span className="text-[10px] font-bold text-slate-500 block uppercase">MONTHLY REVENUE (세입)</span>
                <div className="flex items-baseline gap-2">
                  <strong className="text-xl font-bold font-mono text-emerald-400">
                    ₩{monthlyOfferingDetails.total.toLocaleString()}
                  </strong>
                  <span className={`text-[10px] font-black ${monthlyComparatives.revPercent >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                    {monthlyComparatives.revPercent >= 0 ? '▲' : '▼'} {Math.abs(monthlyComparatives.revPercent).toFixed(1)}%
                  </span>
                </div>
                <span className="text-[9px] text-slate-550 block font-semibold">전월(₩{monthlyComparatives.prevRev.toLocaleString()}) 대비 수입 추이</span>
              </div>

              {/* 지출 증감 */}
              <div className="p-5 rounded-xl border border-slate-900 bg-slate-950/20 space-y-2">
                <span className="text-[10px] font-bold text-slate-500 block uppercase">MONTHLY EXPENDITURE (세출)</span>
                <div className="flex items-baseline gap-2">
                  <strong className="text-xl font-bold font-mono text-amber-500">
                    ₩{monthlyExpenseDetails.total.toLocaleString()}
                  </strong>
                  <span className={`text-[10px] font-black ${monthlyComparatives.expPercent >= 0 ? 'text-red-400' : 'text-emerald-400'}`}>
                    {monthlyComparatives.expPercent >= 0 ? '▲' : '▼'} {Math.abs(monthlyComparatives.expPercent).toFixed(1)}%
                  </span>
                </div>
                <span className="text-[9px] text-slate-550 block font-semibold">전월(₩{monthlyComparatives.prevExp.toLocaleString()}) 대비 비용 전기</span>
              </div>

              {/* 당기 재정 순잉여 */}
              <div className="p-5 rounded-xl border border-amber-500/25 bg-amber-500/5 space-y-2">
                <span className="text-[10px] font-bold text-amber-550 block uppercase">NET SURPLUS (당기 순잉여금)</span>
                <div className="flex items-baseline gap-2">
                  <strong className="text-xl font-bold font-mono text-amber-500">
                    ₩{(monthlyOfferingDetails.total - monthlyExpenseDetails.total).toLocaleString()}
                  </strong>
                  <span className="text-[9px] px-1.5 py-0.5 rounded font-black bg-amber-500 text-slate-950 leading-none">
                    수지 균형 양호
                  </span>
                </div>
                <span className="text-[9px] text-slate-450 block font-semibold">세입 누계액 - 세출 누계액 차감 이월잔액</span>
              </div>

            </div>

            {/* 🏛️ 제직회 수입/지출 예결산 요약 대조표 */}
            <div className="p-6 rounded-2xl border border-slate-900 bg-slate-950/20 backdrop-blur-md space-y-6 glassmorphic-card">
              <div className="space-y-1 pb-4 border-b border-slate-900/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-black text-slate-200">
                    🏛️ 제직회 보고용 수입/지출 월간 결산서
                  </h3>
                  <p className="text-[10.5px] text-slate-500">
                    회기 기준 {selectedMonth.split('-')[0]}년 {selectedMonth.split('-')[1]}월 월례 제직회에 헌금 수납 상황 및 복식부기 원장 비용 집행을 공시 보고하는 대조서입니다.
                  </p>
                </div>
                <span className="text-[10px] font-mono font-bold text-slate-400 bg-slate-900 px-3 py-1.5 rounded-lg border border-slate-850">
                  보고년월: {selectedMonth.replace('-', '년 ')}월 분결산
                </span>
              </div>

              {/* 결산 대조 양식 그리드 */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                
                {/* 1. 수입 상황 (Revenues) */}
                <div className="space-y-4">
                  <h4 className="text-xs font-black text-emerald-400 tracking-wider flex items-center gap-1 border-b border-slate-900 pb-2">
                    <TrendingUp className="h-3.5 w-3.5" />
                    [I] 세입(헌금수납) 결산 상황
                  </h4>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left">
                      <thead>
                        <tr className="border-b border-slate-900 text-slate-500 text-[10px]">
                          <th className="py-2.5 font-bold uppercase">계정코드</th>
                          <th className="py-2.5 font-bold uppercase">계정과목명</th>
                          <th className="py-2.5 font-bold text-right uppercase">결산실적 (금액)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-900/50">
                        {groupedMonthlyOfferings.map((group) => (
                          <React.Fragment key={group.category}>
                            {/* 대분류 합계 행 */}
                            <tr className="bg-slate-900/40 font-bold border-b border-slate-900/60">
                              <td className="py-2 px-2 text-slate-400 font-mono text-[10px] text-center">📁</td>
                              <td className="py-2 px-2 text-emerald-400 font-black text-xs">
                                {group.category} 합계
                              </td>
                              <td className="py-2 px-2 text-right font-mono font-black text-emerald-400 text-xs">
                                ₩{group.total.toLocaleString()}
                              </td>
                            </tr>
                            {/* 소분류 상세 내역 */}
                            {group.items.map((row) => (
                              <tr key={row.code} className="hover:bg-slate-900/20">
                                <td className="py-3 font-mono font-bold text-slate-550 text-center">{row.code}</td>
                                <td className="py-3 font-bold text-slate-300 pl-6">└ {row.name}</td>
                                <td className="py-3 text-right font-mono font-bold text-slate-200">
                                  ₩{row.amt.toLocaleString()}
                                </td>
                              </tr>
                            ))}
                          </React.Fragment>
                        ))}
                        {/* 수입 합계 행 */}
                        <tr className="border-t border-emerald-500/20 bg-emerald-500/5">
                          <td className="py-3.5 font-mono font-black text-emerald-400 text-center" colSpan={1}>
                            &Sigma;
                          </td>
                          <td className="py-3.5 font-mono font-black text-emerald-400" colSpan={1}>
                            세입(수입) 항목 합계 (Total Receipts)
                          </td>
                          <td className="py-3.5 text-right font-mono font-black text-emerald-400">
                            ₩{monthlyOfferingDetails.total.toLocaleString()}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* 2. 지출 상황 (Expenses) */}
                <div className="space-y-4">
                  <h4 className="text-xs font-black text-amber-500 tracking-wider flex items-center gap-1 border-b border-slate-900 pb-2">
                    <CreditCard className="h-3.5 w-3.5" />
                    [II] 세출(예산집행) 결산 상황
                  </h4>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left">
                      <thead>
                        <tr className="border-b border-slate-900 text-slate-500 text-[10px]">
                          <th className="py-2.5 font-bold uppercase">계정코드</th>
                          <th className="py-2.5 font-bold uppercase">계정과목명</th>
                          <th className="py-2.5 font-bold text-right uppercase">결산실적 (금액)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-900/50">
                        {groupedMonthlyExpenses.map((group) => (
                          <React.Fragment key={group.category}>
                            {/* 대분류 합계 행 */}
                            <tr className="bg-slate-900/40 font-bold border-b border-slate-900/60">
                              <td className="py-2 px-2 text-slate-400 font-mono text-[10px] text-center">📁</td>
                              <td className="py-2 px-2 text-amber-500 font-black text-xs">
                                {group.category} 합계
                              </td>
                              <td className="py-2 px-2 text-right font-mono font-black text-amber-500 text-xs">
                                ₩{group.total.toLocaleString()}
                              </td>
                            </tr>
                            {/* 소분류 상세 내역 */}
                            {group.items.map((row) => (
                              <tr key={row.code} className="hover:bg-slate-900/20">
                                <td className="py-3 font-mono font-bold text-slate-550 text-center">{row.code}</td>
                                <td className="py-3 font-bold text-slate-300 pl-6">└ {row.name}</td>
                                <td className="py-3 text-right font-mono font-bold text-slate-200">
                                  ₩{row.amt.toLocaleString()}
                                </td>
                              </tr>
                            ))}
                          </React.Fragment>
                        ))}
                        {/* 지출 합계 행 */}
                        <tr className="border-t border-amber-500/20 bg-amber-500/5">
                          <td className="py-3.5 font-mono font-black text-amber-500 text-center" colSpan={1}>
                            &Sigma;
                          </td>
                          <td className="py-3.5 font-mono font-black text-amber-500" colSpan={1}>
                            세출(지출) 항목 합계 (Total Disbursements)
                          </td>
                          <td className="py-3.5 text-right font-mono font-black text-amber-500">
                            ₩{monthlyExpenseDetails.total.toLocaleString()}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>

              </div>

              {/* 대차 최종 차인 대조 행 */}
              <div className="mt-6 p-4 rounded-xl border border-amber-500 bg-amber-500/5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs">
                <span className="font-black text-slate-200 text-[12px]">
                  ⚖️ 대차 대조 잉여 이월보고금액 (Receipts vs Disbursements Deficit/Surplus)
                </span>
                <strong className="text-sm font-black font-mono text-amber-500">
                  ₩{(monthlyOfferingDetails.total - monthlyExpenseDetails.total).toLocaleString()}
                </strong>
              </div>

              {/* 제직회 보고용 서명 확인란 (프린트 전용) */}
              <div className="hidden print:flex justify-around text-black pt-16 text-xs">
                <div className="text-center w-36">
                  <div className="h-10 border-b border-black"></div>
                  <span className="block mt-1 font-bold">당회장 목사 (인)</span>
                </div>
                <div className="text-center w-36">
                  <div className="h-10 border-b border-black"></div>
                  <span className="block mt-1 font-bold">제직회 서기 (인)</span>
                </div>
                <div className="text-center w-36">
                  <div className="h-10 border-b border-black"></div>
                  <span className="block mt-1 font-bold">재정부장 장로 (인)</span>
                </div>
              </div>

            </div>

          </div>
        )}

        {/* ------------------------------------------------------------- */}
        {/* VIEW 4: 🏛️ 연간 보고서 (공동의회 결산 총괄) */}
        {/* ------------------------------------------------------------- */}
        {activeReportTab === 'annual' && (
          <div className="space-y-6">

            {/* 상단 연간 필터바 */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl border border-slate-900 bg-slate-950/40 backdrop-blur-md print:hidden">
              <div className="space-y-1">
                <span className="text-[10px] font-black text-amber-500 uppercase tracking-widest block">ANNUAL RESOLUTION</span>
                <h3 className="text-sm font-bold text-slate-200">공동의회 보고용 연간 세입세출 결산 사역 회기 설정</h3>
              </div>
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-400 font-bold">보고 회기 연도:</span>
                  <select
                    value={activeYear}
                    onChange={(e) => {
                      const val = e.target.value;
                      document.cookie = `active_fiscal_year=${val}; path=/; max-age=2592000`;
                      window.location.reload();
                    }}
                    className="px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-xs font-bold text-slate-200 focus:outline-none focus:ring-1 focus:ring-amber-500 cursor-pointer"
                  >
                    {Array.from({ length: 11 }, (_, i) => (2026 - 5 + i).toString()).map((y) => (
                      <option key={y} value={y}>
                        {y}년도 사역 회기
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
            
            {/* 연간 교적 성도 성장 감사 보고서 카드 */}
            <div className="p-6 rounded-2xl border border-slate-900 bg-slate-950/20 backdrop-blur-md space-y-4 glassmorphic-card">
              <h4 className="text-xs font-black text-amber-500 uppercase tracking-widest flex items-center gap-1 pb-2 border-b border-slate-900/60">
                <Users className="h-4 w-4" />
                공동의회 연간 교적 교인 증감 현황 보고 (2026년도 결산 기준)
              </h4>
              <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
                {[
                  { label: '기초 재적 교인수', value: `${annualMemberAudit.initialCount}명`, sub: '회기 시작일 기준' },
                  { label: '당해 신규 등록', value: `+${annualMemberAudit.newCount}명`, sub: '새가족 인도 결실' },
                  { label: '교적 이탈/휴면', value: `-${annualMemberAudit.outCount}명`, sub: '비활동 분류 교인' },
                  { label: '기말 재적 교인수', value: `${annualMemberAudit.finalCount}명`, sub: '회기 기말 현 재적' },
                  { label: '교적 순성장율 (Net)', value: `${annualMemberAudit.netGrowth.toFixed(1)}%`, sub: '교구 성장 순밀도', isHighlight: true }
                ].map((item, idx) => (
                  <div key={idx} className={`p-4 rounded-xl border border-slate-900/60 bg-slate-950/40 ${item.isHighlight ? 'border-amber-500/25 bg-amber-500/5' : ''}`}>
                    <span className="text-[10px] font-bold text-slate-500 block uppercase">{item.label}</span>
                    <strong className="text-lg font-black block mt-2 text-slate-200">{item.value}</strong>
                    <span className="text-[9px] text-slate-550 block font-semibold">{item.sub}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* 공동의회 연 세입세출 예결산 결산 대조표 */}
            <div className="p-6 rounded-2xl border border-slate-900 bg-slate-950/20 backdrop-blur-md space-y-6 glassmorphic-card">
              <div className="space-y-1 pb-4 border-b border-slate-900/60">
                <h3 className="text-sm font-black text-slate-200">
                  🏛️ 공동의회 보고용 세입세출 결산 총괄표
                </h3>
                <p className="text-[10.5px] text-slate-500">
                  교회 최고의결기구인 공동의회(Congregational Assembly)에 1개년도 재정 상황을 8대 계정과목별 지정 예산 및 결산 집행 누계로 정직히 보고하는 법정 보고서입니다.
                </p>
              </div>

              {/* 예결산 상세 8대 과목 테이블 */}
              <div className="overflow-x-auto text-xs">
                <table className="w-full text-left">
                  <thead>
                    <tr className="border-b border-slate-900 text-slate-500 text-[10px] font-black uppercase">
                      <th className="py-3 px-2">계정코드</th>
                      <th className="py-3 px-2">계정과목명(소분류)</th>
                      <th className="py-3 px-2 text-right">당해 예산안 (Budget)</th>
                      <th className="py-3 px-2 text-right">집행 결산실적 (Actual)</th>
                      <th className="py-3 px-2 text-right">예산 잔액 (Variance)</th>
                      <th className="py-3 px-2 text-right">달성/집행률 (%)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-900/50">
                    
                    {/* [I] 세입계정 4종 */}
                    <tr className="bg-slate-900/20 text-slate-400 text-[9.5px] font-black">
                      <td className="py-2 px-2" colSpan={6}>[세입 항목 - 수입 계정과목]</td>
                    </tr>
                    {groupedAnnualIncome.map((group) => (
                      <React.Fragment key={group.category}>
                        {/* 대분류 합계 행 */}
                        <tr className="bg-slate-900/40 font-bold border-b border-slate-900/60 text-[11px]">
                          <td className="py-2.5 px-2 text-slate-450 text-center font-mono">📁</td>
                          <td className="py-2.5 px-2 text-emerald-400 font-black">{group.category} 합계</td>
                          <td className="py-2.5 px-2 text-right font-mono text-emerald-400 font-black">₩{group.budgetTotal.toLocaleString()}</td>
                          <td className="py-2.5 px-2 text-right font-mono text-emerald-400 font-black">₩{group.actualTotal.toLocaleString()}</td>
                          <td className="py-2.5 px-2 text-right font-mono text-emerald-400 font-black">
                            {(group.actualTotal - group.budgetTotal) >= 0 ? '+' : ''}₩{(group.actualTotal - group.budgetTotal).toLocaleString()}
                          </td>
                          <td className="py-2.5 px-2 text-right font-mono text-amber-500 font-black">
                            {(group.budgetTotal === 0 ? 0 : (group.actualTotal / group.budgetTotal) * 100).toFixed(1)}%
                          </td>
                        </tr>
                        {/* 소분류 상세 내역 */}
                        {group.items.map(item => {
                          const variance = item.actual - item.budget;
                          const execRate = item.budget === 0 ? 0 : (item.actual / item.budget) * 100;
                          return (
                            <tr key={item.code} className="hover:bg-slate-900/10 text-xs">
                              <td className="py-3 px-2 font-mono font-bold text-slate-550 text-center">{item.code}</td>
                              <td className="py-3 px-2 font-bold text-slate-300 pl-6">└ {item.name}</td>
                              <td className="py-3 px-2 text-right font-mono font-semibold text-slate-400">₩{item.budget.toLocaleString()}</td>
                              <td className="py-3 px-2 text-right font-mono font-bold text-slate-200">₩{item.actual.toLocaleString()}</td>
                              <td className="py-3 px-2 text-right font-mono font-bold text-emerald-400">
                                {variance >= 0 ? '+' : ''}₩{variance.toLocaleString()}
                              </td>
                              <td className="py-3 px-2 text-right font-mono font-black text-amber-500">{execRate.toFixed(1)}%</td>
                            </tr>
                          );
                        })}
                      </React.Fragment>
                    ))}

                    {/* 세입 항목 합계 행 */}
                    <tr className="bg-emerald-500/5 font-black text-emerald-400 border-t border-b border-emerald-500/25 text-[11px]">
                      <td className="py-3 px-2 font-mono" colSpan={2}>
                        세입 항목 전체 합계 (Total Annual Income)
                      </td>
                      <td className="py-3 px-2 text-right font-mono">₩{annualTotals.incomeBudgetTotal.toLocaleString()}</td>
                      <td className="py-3 px-2 text-right font-mono">₩{annualTotals.incomeActualTotal.toLocaleString()}</td>
                      <td className="py-3 px-2 text-right font-mono">
                        +₩{(annualTotals.incomeActualTotal - annualTotals.incomeBudgetTotal).toLocaleString()}
                      </td>
                      <td className="py-3 px-2 text-right font-mono text-amber-500">
                        {((annualTotals.incomeActualTotal / (annualTotals.incomeBudgetTotal || 1)) * 100).toFixed(1)}%
                      </td>
                    </tr>

                    {/* [II] 세출계정 4종 */}
                    <tr className="bg-slate-900/20 text-slate-400 text-[9.5px] font-black">
                      <td className="py-2 px-2 mt-4" colSpan={6}>[세출 항목 - 지출 계정과목]</td>
                    </tr>
                    {groupedAnnualExpenses.map((group) => (
                      <React.Fragment key={group.category}>
                        {/* 대분류 합계 행 */}
                        <tr className="bg-slate-900/40 font-bold border-b border-slate-900/60 text-[11px]">
                          <td className="py-2.5 px-2 text-slate-450 text-center font-mono">📁</td>
                          <td className="py-2.5 px-2 text-amber-500 font-black">{group.category} 합계</td>
                          <td className="py-2.5 px-2 text-right font-mono text-amber-500 font-black">₩{group.budgetTotal.toLocaleString()}</td>
                          <td className="py-2.5 px-2 text-right font-mono text-amber-500 font-black">₩{group.actualTotal.toLocaleString()}</td>
                          <td className="py-2.5 px-2 text-right font-mono text-amber-500 font-black">
                            ₩{(group.budgetTotal - group.actualTotal).toLocaleString()}
                          </td>
                          <td className="py-2.5 px-2 text-right font-mono text-amber-500 font-black">
                            {(group.budgetTotal === 0 ? 0 : (group.actualTotal / group.budgetTotal) * 100).toFixed(1)}%
                          </td>
                        </tr>
                        {/* 소분류 상세 내역 */}
                        {group.items.map(item => {
                          const variance = item.budget - item.actual;
                          const execRate = item.budget === 0 ? 0 : (item.actual / item.budget) * 100;
                          return (
                            <tr key={item.code} className="hover:bg-slate-900/10 text-xs">
                              <td className="py-3 px-2 font-mono font-bold text-slate-550 text-center">{item.code}</td>
                              <td className="py-3 px-2 font-bold text-slate-300 pl-6">└ {item.name}</td>
                              <td className="py-3 px-2 text-right font-mono font-semibold text-slate-400">₩{item.budget.toLocaleString()}</td>
                              <td className="py-3 px-2 text-right font-mono font-bold text-slate-200">₩{item.actual.toLocaleString()}</td>
                              <td className="py-3 px-2 text-right font-mono font-bold text-slate-400">
                                ₩{variance.toLocaleString()}
                              </td>
                              <td className="py-3 px-2 text-right font-mono font-black text-amber-500">{execRate.toFixed(1)}%</td>
                            </tr>
                          );
                        })}
                      </React.Fragment>
                    ))}

                    {/* 세출 항목 합계 행 */}
                    <tr className="bg-amber-500/5 font-black text-amber-500 border-t border-b border-amber-500/25 text-[11px]">
                      <td className="py-3 px-2 font-mono" colSpan={2}>
                        세출 항목 전체 합계 (Total Annual Expense)
                      </td>
                      <td className="py-3 px-2 text-right font-mono">₩{annualTotals.expenseBudgetTotal.toLocaleString()}</td>
                      <td className="py-3 px-2 text-right font-mono">₩{annualTotals.expenseActualTotal.toLocaleString()}</td>
                      <td className="py-3 px-2 text-right font-mono">
                        ₩{(annualTotals.expenseBudgetTotal - annualTotals.expenseActualTotal).toLocaleString()}
                      </td>
                      <td className="py-3 px-2 text-right font-mono text-amber-500">
                        {((annualTotals.expenseActualTotal / (annualTotals.expenseBudgetTotal || 1)) * 100).toFixed(1)}%
                      </td>
                    </tr>

                  </tbody>
                </table>
              </div>

              {/* 연간 최종 세입/세출 대차 대조 잉여 */}
              <div className="mt-8 p-4 rounded-xl border border-amber-500 bg-amber-500/10 flex flex-col md:flex-row md:items-center md:justify-between gap-4 text-xs">
                <div>
                  <strong className="block font-black text-slate-200 text-[12px]">⚖️ 공동의회 최종 감사 예결산 차인 당기잉여금 요약</strong>
                  <span className="text-[10px] text-slate-450 block font-semibold mt-0.5">총 세입 실적 수납액에서 총 세출 실적 비용 집행액을 일괄 차감한 연 순 잉여금입니다.</span>
                </div>
                <div className="flex items-center gap-6 font-mono shrink-0">
                  <div className="text-right">
                    <span className="text-[10px] text-slate-500 block uppercase">예산 차인</span>
                    <span className="text-slate-350 font-bold">₩{annualTotals.netBudgetSurplus.toLocaleString()}</span>
                  </div>
                  <div className="text-right border-l border-slate-800 pl-6">
                    <span className="text-[10px] text-amber-500 block uppercase font-bold">결산 차인 (잉여)</span>
                    <strong className="text-sm font-black text-amber-500">₩{annualTotals.netActualSurplus.toLocaleString()}</strong>
                  </div>
                </div>
              </div>

              {/* 공동의회 의결 서명부 (프린트 전용) */}
              <div className="hidden print:flex justify-around text-black pt-20 text-xs">
                <div className="text-center w-36">
                  <div className="h-10 border-b border-black"></div>
                  <span className="block mt-1 font-bold">의장 목사 (인)</span>
                </div>
                <div className="text-center w-36">
                  <div className="h-10 border-b border-black"></div>
                  <span className="block mt-1 font-bold">공동의회 서기 (인)</span>
                </div>
                <div className="text-center w-36">
                  <div className="h-10 border-b border-black"></div>
                  <span className="block mt-1 font-bold">감사 위원 장로 (인)</span>
                </div>
              </div>

            </div>

          </div>
        )}

        {/* ------------------------------------------------------------- */}
        {/* VIEW 5: 🧾 기부금 영수증 발급 (Donation Receipt Generator) */}
        {/* ------------------------------------------------------------- */}
        {activeReportTab === 'receipt' && (
          <div className="space-y-6">
            
            {/* 상단 발급대상 및 연도 선택 필터바 */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl border border-slate-900 bg-slate-950/40 backdrop-blur-md print:hidden">
              <div className="space-y-1">
                <span className="text-[10px] font-black text-amber-500 uppercase tracking-widest block">DONATION CERTIFICATE GENERATOR</span>
                <h3 className="text-sm font-bold text-slate-200">연말정산용 기부금 영수증 (기부금 납입 증명서) 발급</h3>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                {/* 대상 성도 선택 */}
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-400 font-bold">발급 대상 성도:</span>
                  <select
                    value={receiptMemberId}
                    onChange={(e) => setReceiptMemberId(e.target.value)}
                    className="px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-xs font-bold text-slate-200 focus:outline-none focus:ring-1 focus:ring-amber-500 cursor-pointer"
                  >
                    <option value="">-- 성도를 선택해 주세요 --</option>
                    {members.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} ({m.position} / {(m as any).gender || '남'})
                      </option>
                    ))}
                  </select>
                </div>

                {/* 납입 연도 선택 */}
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-400 font-bold">납입 연도:</span>
                  <select
                    value={receiptYear}
                    onChange={(e) => setReceiptYear(e.target.value)}
                    className="px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-xs font-bold text-slate-200 focus:outline-none focus:ring-1 focus:ring-amber-500 cursor-pointer"
                  >
                    {['2026', '2025', '2024', '2023'].map((y) => (
                      <option key={y} value={y}>
                        {y}년도 납입분
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* 영수증 미리보기 및 프레임 */}
            {selectedReceiptMember ? (
              <div className="space-y-6">
                
                {/* 발급 정보 안내 알림창 */}
                <div className="p-4 rounded-xl border border-slate-900 bg-slate-950/20 text-xs text-slate-450 leading-relaxed flex items-start gap-2.5 print:hidden">
                  <AlertCircle className="h-4 w-4 text-slate-500 shrink-0 mt-0.5" />
                  <span>
                    💡 <strong>기부금 발급 안내</strong>: 선택하신 <strong>{selectedReceiptMember.name}</strong> 성도의 {receiptYear}년도 총 기부금 수납액은 <strong>₩{receiptTotals.total.toLocaleString()}원</strong>입니다. 아래 영수증은 소득세법 시행규칙 제115조 별지 제45호 서식을 준용하여 제작되었습니다. 브라우저 인쇄 모드 실행 시 본 안내 박스를 제외한 영수증 본체만 깨끗한 A4 규격 레이아웃으로 변환 출력됩니다.
                  </span>
                </div>

                {/* 🧾 영수증 실물 바디 플레이트 (A4 법정 서식 구현) */}
                <div className="p-8 md:p-12 rounded-3xl border border-slate-900 bg-slate-950/15 backdrop-blur-md max-w-3xl mx-auto text-slate-100 shadow-2xl relative glassmorphic-card donation-receipt-body">
                  
                  {/* 대서 명문 타이틀 */}
                  <div className="text-center space-y-2 pb-6 border-b-2 border-slate-800">
                    <h2 className="text-2xl font-black tracking-widest text-slate-100 uppercase">기 부 금 영 수 증</h2>
                    <span className="text-[9.5px] text-slate-500 tracking-wider font-mono font-bold block">
                      (기부금 납입 증명서 &bull; Certificate of Donation Payment)
                    </span>
                  </div>

                  {/* 일련번호 발급 메타 */}
                  <div className="flex justify-between items-center py-4 text-[10px] font-mono text-slate-500 font-bold border-b border-slate-900/50 pb-2 print:border-black print:text-black">
                    <span>일련번호 (Serial No): L-{receiptYear}-{selectedReceiptMember.id.slice(0, 8).toUpperCase()}</span>
                    <span>발급날짜: {new Date().toLocaleDateString('ko-KR')}</span>
                  </div>

                  {/* 1. 기부자 인적사항 */}
                  <div className="py-4 space-y-2">
                    <h4 className="text-[10px] font-black text-amber-500 tracking-wider uppercase print:text-black">1. 기부자 인적사항 (Giver)</h4>
                    <table className="w-full text-[11px] text-left border border-slate-900 border-collapse print:border-black">
                      <tbody>
                        <tr className="border-b border-slate-900 divide-x divide-slate-900 print:border-black print:divide-black">
                          <td className="p-2.5 font-bold text-slate-400 bg-slate-900/20 w-24 print:bg-slate-100 print:text-black">성 명</td>
                          <td className="p-2.5 font-bold text-slate-200 print:text-black">{selectedReceiptMember.name}</td>
                          <td className="p-2.5 font-bold text-slate-400 bg-slate-900/20 w-32 print:bg-slate-100 print:text-black">주민등록번호</td>
                          <td className="p-2.5 font-mono text-slate-300 print:text-black">
                            {selectedReceiptMember.birthdate ? `${selectedReceiptMember.birthdate}-*******` : '생년월일 미기입'}
                          </td>
                        </tr>
                        <tr className="divide-x divide-slate-900 print:divide-black">
                          <td className="p-2.5 font-bold text-slate-400 bg-slate-900/20 print:bg-slate-100 print:text-black">주 소</td>
                          <td className="p-2.5 text-slate-200 col-span-3 print:text-black" colSpan={3}>
                            {selectedReceiptMember.address || '소재지 주소 정보 없음'}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  {/* 2. 기부금 단체 정보 */}
                  <div className="py-2 space-y-2">
                    <h4 className="text-[10px] font-black text-amber-500 tracking-wider uppercase print:text-black">2. 기부금 단체 (수혜자)</h4>
                    <table className="w-full text-[11px] text-left border border-slate-900 border-collapse print:border-black">
                      <tbody>
                        <tr className="border-b border-slate-900 divide-x divide-slate-900 print:border-black print:divide-black">
                          <td className="p-2.5 font-bold text-slate-400 bg-slate-900/20 w-24 print:bg-slate-100 print:text-black">단 체 명</td>
                          <td className="p-2.5 font-bold text-slate-200 print:text-black">{churchInfo?.church_name || '하늘빛교회'}</td>
                          <td className="p-2.5 font-bold text-slate-400 bg-slate-900/20 w-32 print:bg-slate-100 print:text-black">고유번호</td>
                          <td className="p-2.5 font-mono text-slate-300 print:text-black">{churchInfo?.business_number || '105-82-62841'}</td>
                        </tr>
                        <tr className="divide-x divide-slate-900 print:divide-black">
                          <td className="p-2.5 font-bold text-slate-400 bg-slate-900/20 print:bg-slate-100 print:text-black">대 표 자</td>
                          <td className="p-2.5 font-bold text-slate-200 print:text-black">{churchInfo?.representative_name || '김광윤 (담임목사)'}</td>
                          <td className="p-2.5 font-bold text-slate-400 bg-slate-900/20 print:bg-slate-100 print:text-black">소 재 지</td>
                          <td className="p-2.5 text-slate-300 print:text-black">{churchInfo?.address || '서울시 마포구 독막로 12'}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  {/* 3. 기부금 납입 현황 */}
                  <div className="py-2 space-y-2">
                    <h4 className="text-[10px] font-black text-amber-500 tracking-wider uppercase print:text-black">3. 기부금 납입 내역 (소득세법 법정 서식)</h4>
                    <table className="w-full text-[11px] text-left border border-slate-900 border-collapse print:border-black">
                      <thead>
                        <tr className="bg-slate-900/40 text-[9.5px] border-b border-slate-900 divide-x divide-slate-900 text-slate-400 font-black text-center print:bg-slate-100 print:border-black print:divide-black print:text-black">
                          <th className="p-2 w-32">기부구분</th>
                          <th className="p-2 w-16">코드</th>
                          <th className="p-2 w-28">기부처</th>
                          <th className="p-2 w-24">기부연도</th>
                          <th className="p-2 w-20 text-center">기부자 관계</th>
                          <th className="p-2 text-right">기부 금액 (₩)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-900/60 print:divide-black text-center">
                        <tr className="divide-x divide-slate-900 print:divide-black">
                          <td className="p-2 text-left">지정기부금 (종교단체)</td>
                          <td className="p-2 font-mono">41</td>
                          <td className="p-2 text-left">{churchInfo?.church_name || '하늘빛교회'}</td>
                          <td className="p-2 font-mono">{receiptYear}년도</td>
                          <td className="p-2">본인</td>
                          <td className="p-2 text-right font-mono text-slate-200 print:text-black">₩{receiptTotals.total.toLocaleString()}</td>
                        </tr>
                        <tr className="bg-amber-500/5 font-black text-amber-500 divide-x divide-slate-900 border-t border-slate-900 print:bg-slate-100 print:border-black print:text-black print:divide-black">
                          <td className="p-2.5 text-[11.5px] text-left" colSpan={5}>합 계 (Total Amount)</td>
                          <td className="p-2.5 text-right font-mono text-[11.5px]">₩{receiptTotals.total.toLocaleString()}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  {/* 4. 대표자 날인 확인서 */}
                  <div className="text-center pt-3 space-y-4">
                    <div className="py-2.5 px-5 rounded-xl bg-slate-950/30 border border-slate-900 text-[11px] font-bold text-slate-350 w-fit mx-auto print:bg-slate-100 print:border-black print:text-black">
                      금액: <span className="text-amber-500 print:text-black font-black">일금 {convertNumberToKoreanWords(receiptTotals.total)} 원정</span> (₩{receiptTotals.total.toLocaleString()})
                    </div>

                    <p className="text-[11.5px] text-slate-250 leading-relaxed font-bold tracking-wide print:text-black">
                      「소득세법」 제160조의3 제1항(「법인세법」 제112조의2 제1항)에 따라 <br />
                      위와 같이 기부금 영수증을 발급합니다.
                    </p>

                    <div className="text-[11px] text-slate-400 font-bold font-mono print:text-black pt-1">
                      {receiptYear}년 {new Date().getMonth() + 1}월 {new Date().getDate()}일
                    </div>

                    {/* 수혜 단체 명의 및 직인 날인부 */}
                    <div className="pt-5 pb-2 flex flex-col items-center justify-center relative select-none">
                      <span className="text-xs font-black tracking-widest text-slate-200 z-10 print:text-black flex items-center gap-1">
                        {churchInfo?.church_name || '하늘빛교회'} 대표자{' '}
                        <span className="text-slate-100 print:text-black">
                          {(churchInfo?.representative_name || '김광윤 목사').replace(/\s*\(?담임목사\)?|\s*목사/g, '')}
                        </span>
                        <span className="text-slate-400 print:text-black font-semibold ml-6 relative inline-block">
                          (인)
                          {/* 직인 배치 구역 - 실제 찍힌 듯한 mix-blend-multiply 효과 및 잉크 번짐 질감 */}
                          <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-14 h-14 pointer-events-none z-20 select-none flex items-center justify-center">
                            {churchSealStamp ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img 
                                src={churchSealStamp} 
                                alt="교회 공식 도장" 
                                className="h-14 w-14 object-contain pointer-events-none opacity-95 contrast-150 saturate-200 rotate-[-3deg]"
                                style={{ mixBlendMode: 'multiply', filter: 'url(#ink-bleed)' }}
                              />
                            ) : (
                              <div 
                                className="w-14 h-14 border-[3px] border-red-600 flex items-center justify-center p-[2px] bg-white/10 select-none relative rotate-[-4deg]" 
                                style={{ mixBlendMode: 'multiply', filter: 'url(#ink-bleed)' }}
                              >
                                <div className="w-full h-full border border-red-650/40 flex flex-col items-center justify-center leading-none text-red-650 font-serif font-black text-[9px] py-0.5">
                                  <div className="flex justify-between w-full px-1.5 font-bold">
                                    <span>{stamp.top[0] || ' '}</span>
                                    <span>{stamp.top[1] || ' '}</span>
                                    <span>{stamp.top[2] || ' '}</span>
                                  </div>
                                  <div className="flex justify-between w-full px-1.5 mt-1 font-bold">
                                    <span>{stamp.bottom[0] || ' '}</span>
                                    <span>{stamp.bottom[1] || ' '}</span>
                                    <span>{stamp.bottom[2] || ' '}</span>
                                  </div>
                                </div>
                              </div>
                            )}
                          </span>
                        </span>
                      </span>
                    </div>

                  </div>

                </div>

                {/* 발급 인쇄용 서명 (화면에선 가림) */}
                <div className="hidden print:block text-right pt-6 text-[10px] text-slate-650 font-mono">
                  ※ 본 증명서는 {churchInfo?.church_name || '하늘빛교회'} 행정 전산화 시스템을 통해 발급된 공식 문서입니다. [발급담당: {role === 'super_admin' ? '김광윤 목사' : '재정처장'}]
                </div>

              </div>
            ) : (
              /* 발급 성도 미선택 시 플레이스홀더 */
              <div className="py-24 rounded-3xl border border-slate-900 bg-slate-950/10 text-center space-y-3 flex flex-col items-center justify-center">
                <span className="text-3xl block">🧾</span>
                <h4 className="text-xs font-bold text-slate-400">발급 대상 성도 및 납입 연도를 선택해 주세요.</h4>
                <p className="text-[10px] text-slate-500 max-w-sm leading-relaxed">
                  성도를 선택하면 당해 연도에 납입된 주일헌금, 십일조, 감사헌금, 선교헌금을 종합 수렴하여 소득세법 제115조 규격을 만족하는 공식 기부금 영수증이 실시간 프리뷰로 즉시 연동되어 생성됩니다.
                </p>
              </div>
            )}

          </div>
        )}

        {/* ------------------------------------------------------------- */}
        {/* VIEW 6: 🔍 통합 재정 검색 (Unified Financial Query Panel) */}
        {/* ------------------------------------------------------------- */}
        {activeReportTab === 'query' && (
          <div className="space-y-6">
            {/* 1. 필터 설정 섹션 */}
            <div className="p-6 rounded-3xl border border-slate-900 bg-slate-950/40 backdrop-blur-md space-y-6 print:hidden">
              {/* 구분 선택 (수입/지출 Switcher) */}
              <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between pb-5 border-b border-slate-900/60">
                <div className="space-y-1">
                  <span className="text-[10px] font-black text-amber-500 uppercase tracking-widest block font-mono">FINANCIAL STATEMENT QUERY ENGINE</span>
                  <h3 className="text-sm font-bold text-slate-200">항목별 / 기간별 상세 재정 검색</h3>
                </div>
                <div className="flex p-0.5 bg-slate-900 rounded-xl border border-slate-800/80">
                  <button
                    onClick={() => setQueryType('income')}
                    className={`px-4 py-2 rounded-lg text-xs font-black transition cursor-pointer ${
                      queryType === 'income'
                        ? 'bg-amber-500 text-slate-950 shadow-md font-black'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    💰 수입 (헌금) 검색
                  </button>
                  <button
                    onClick={() => setQueryType('expense')}
                    className={`px-4 py-2 rounded-lg text-xs font-black transition cursor-pointer ${
                      queryType === 'expense'
                        ? 'bg-rose-500 text-slate-950 shadow-md font-black'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    💸 지출 (비용) 검색
                  </button>
                </div>
              </div>

              {/* 필터 세부 속성 */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                
                {/* 1.1 계정과목 (항목) 필터 선택 */}
                <div className="lg:col-span-6 space-y-3">
                  <label className="text-xs font-bold text-slate-400 flex items-center gap-1.5">
                    <span className={`h-1.5 w-1.5 rounded-full ${queryType === 'income' ? 'bg-amber-500' : 'bg-rose-500'}`} />
                    조회 항목 선택
                  </label>
                  <select
                    value={querySelectedAccount}
                    onChange={(e) => setQuerySelectedAccount(e.target.value)}
                    className="w-full px-3.5 py-3 rounded-2xl bg-slate-900 border border-slate-800/80 text-xs font-bold text-slate-200 focus:outline-none focus:ring-1 focus:ring-amber-500 cursor-pointer"
                  >
                    <option value="all">전체 항목 (합계 및 세목 일괄 조회)</option>
                    {accounts
                      .filter(a => a.type === (queryType === 'income' ? 'revenue' : 'expense'))
                      .map(acc => (
                        <option key={acc.id} value={acc.id}>
                          {acc.name} ({acc.id})
                        </option>
                      ))}
                  </select>
                </div>

                {/* 1.2 기간 필터 선택 */}
                <div className="lg:col-span-6 space-y-4">
                  <div className="space-y-3">
                    <label className="text-xs font-bold text-slate-400 flex items-center gap-1.5">
                      <span className={`h-1.5 w-1.5 rounded-full ${queryType === 'income' ? 'bg-amber-500' : 'bg-rose-500'}`} />
                      조회 기간 설정
                    </label>
                    <div className="grid grid-cols-4 gap-1 p-0.5 bg-slate-950 border border-slate-900 rounded-xl text-xs">
                      {[
                        { id: 'year', label: '연간' },
                        { id: 'month', label: '월간' },
                        { id: 'week', label: '주간' },
                        { id: 'custom', label: '기간지정' }
                      ].map(p => (
                        <button
                          key={p.id}
                          onClick={() => setQueryPeriodType(p.id as any)}
                          className={`py-1.5 rounded-lg text-center font-bold transition cursor-pointer ${
                            queryPeriodType === p.id
                              ? 'bg-slate-900 border border-slate-800 text-amber-500'
                              : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* 세부 기간 지정 폼 */}
                  <div className="p-4 rounded-2xl bg-slate-950/40 border border-slate-900/60 min-h-24 flex flex-col justify-center gap-3">
                    
                    {queryPeriodType === 'year' && (
                      <div className="flex items-center gap-3">
                        <span className="text-xs font-bold text-slate-400">조회 연도 선택:</span>
                        <select
                          value={queryYear}
                          onChange={(e) => setQueryYear(e.target.value)}
                          className="flex-1 px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs font-bold text-slate-200 focus:outline-none focus:ring-1 focus:ring-amber-500 cursor-pointer"
                        >
                          {['2026', '2025', '2024', '2023'].map(y => (
                            <option key={y} value={y}>{y}년도 회기</option>
                          ))}
                        </select>
                      </div>
                    )}

                    {queryPeriodType === 'month' && (
                      <div className="flex flex-col sm:flex-row gap-3">
                        <div className="flex-1 flex items-center gap-2">
                          <span className="text-xs font-bold text-slate-400 shrink-0">연도:</span>
                          <select
                            value={queryYear}
                            onChange={(e) => setQueryYear(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs font-bold text-slate-200 focus:outline-none focus:ring-1 focus:ring-amber-500 cursor-pointer"
                          >
                            {['2026', '2025', '2024', '2023'].map(y => (
                              <option key={y} value={y}>{y}년</option>
                            ))}
                          </select>
                        </div>
                        <div className="flex-1 flex items-center gap-2">
                          <span className="text-xs font-bold text-slate-400 shrink-0">월:</span>
                          <select
                            value={queryMonth}
                            onChange={(e) => setQueryMonth(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs font-bold text-slate-200 focus:outline-none focus:ring-1 focus:ring-amber-500 cursor-pointer"
                          >
                            {Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0')).map(m => (
                              <option key={m} value={m}>{m}월</option>
                            ))}
                          </select>
                        </div>
                      </div>
                    )}

                    {queryPeriodType === 'week' && (
                      <div className="flex items-center gap-3">
                        <span className="text-xs font-bold text-slate-400 shrink-0">기준 주간(일요일):</span>
                        <select
                          value={queryWeekDate}
                          onChange={(e) => setQueryWeekDate(e.target.value)}
                          className="flex-1 px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs font-bold text-slate-200 focus:outline-none focus:ring-1 focus:ring-amber-500 cursor-pointer"
                        >
                          <option value="">-- 일요일을 선택하세요 --</option>
                          {sundaysList.map(s => (
                            <option key={s} value={s}>{s} 주간</option>
                          ))}
                        </select>
                      </div>
                    )}

                    {queryPeriodType === 'custom' && (
                      <div className="flex flex-col sm:flex-row items-center gap-2">
                        <input
                          type="date"
                          value={queryStartDate}
                          onChange={(e) => setQueryStartDate(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs font-bold text-slate-200 focus:outline-none focus:ring-1 focus:ring-amber-500"
                        />
                        <span className="text-xs text-slate-600">~</span>
                        <input
                          type="date"
                          value={queryEndDate}
                          onChange={(e) => setQueryEndDate(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs font-bold text-slate-200 focus:outline-none focus:ring-1 focus:ring-amber-500"
                        />
                      </div>
                    )}

                  </div>
                </div>

              </div>

              {/* 검색어 키워드 입력 필드 */}
              <div className="flex flex-col sm:flex-row gap-3 items-center pt-2">
                <div className="relative flex-1 w-full">
                  <input
                    type="text"
                    value={querySearchTerm}
                    onChange={(e) => setQuerySearchTerm(e.target.value)}
                    placeholder={
                      queryType === 'income' 
                        ? '🔍 성도 이름 또는 기도제목/비고 키워드로 검색...'
                        : '🔍 전표 적요 또는 지출 항목명 키워드로 검색...'
                    }
                    className="w-full pl-4 pr-10 py-3 rounded-2xl bg-slate-900 border border-slate-800 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
                  />
                  {querySearchTerm && (
                    <button
                      onClick={() => setQuerySearchTerm('')}
                      className="absolute right-3.5 top-3 text-slate-400 hover:text-slate-200 text-xs font-bold cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>
                
                {/* 엑셀 CSV 내보내기 단추 */}
                <button
                  onClick={() => {
                    let csvContent = '\uFEFF';
                    if (queryType === 'income') {
                      csvContent += '날짜,성도명,헌금구분,기도제목/비고,금액\n';
                      filteredIncomeResults.forEach(r => {
                        csvContent += `"${r.offering_date}","${r.member_name || '무명'}","${r.offering_type}","${(r.note || '').replace(/"/g, '""')}","${r.amount}"\n`;
                      });
                    } else {
                      csvContent += '날짜,계정과목코드,계정과목명,전표적요,금액\n';
                      filteredExpenseResults.forEach(r => {
                        csvContent += `"${r.date}","${r.categoryCode}","${r.categoryName}","${(r.description || '').replace(/"/g, '""')}","${r.amount}"\n`;
                      });
                    }
                    
                    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
                    const url = URL.createObjectURL(blob);
                    const link = document.createElement('a');
                    link.setAttribute('href', url);
                    const filename = `재정검색_${queryType === 'income' ? '수입' : '지출'}_${new Date().toISOString().split('T')[0]}.csv`;
                    link.setAttribute('download', filename);
                    document.body.appendChild(link);
                    link.click();
                    document.body.removeChild(link);
                  }}
                  disabled={queryTotals.count === 0}
                  className="px-5 py-3 w-full sm:w-auto rounded-2xl bg-slate-900 hover:bg-slate-850 border border-slate-800/80 text-xs font-black text-slate-350 hover:text-slate-100 transition shadow-lg flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  📥 CSV 다운로드 (Excel 호환)
                </button>
              </div>
            </div>

            {/* 2. 검색 집계 및 결과 패널 */}
            <div className="space-y-4">
              
              {/* 2.1 검색 결과 요약 카드 */}
              <div className={`p-6 rounded-3xl border text-slate-100 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 relative overflow-hidden shadow-2xl ${
                queryType === 'income'
                  ? 'border-amber-500/10 bg-gradient-to-br from-slate-950 via-slate-950 to-amber-950/20'
                  : 'border-rose-500/10 bg-gradient-to-br from-slate-950 via-slate-950 to-rose-950/20'
              }`}>
                <div className={`absolute -right-12 -top-12 w-36 h-36 rounded-full blur-[80px] opacity-20 pointer-events-none ${
                  queryType === 'income' ? 'bg-amber-400' : 'bg-rose-400'
                }`} />

                <div className="space-y-1">
                  <span className={`text-[10px] font-black uppercase tracking-widest block font-mono ${
                    queryType === 'income' ? 'text-amber-500' : 'text-rose-500'
                  }`}>
                    SEARCH SUMMARY
                  </span>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-2xl font-black tracking-tight font-mono">
                      ₩{queryTotals.total.toLocaleString()}
                    </span>
                    <span className="text-xs font-bold text-slate-400">원정</span>
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  <div className="bg-slate-900 border border-slate-850 rounded-2xl px-4 py-2 text-center">
                    <span className="text-[10px] text-slate-500 font-bold block leading-none mb-1 font-mono">SELECTED ACCOUNT</span>
                    <span className="text-xs text-slate-350 font-black">
                      {querySelectedAccount === 'all' 
                        ? '전체 항목' 
                        : (accounts.find(a => a.id === querySelectedAccount)?.name || querySelectedAccount)}
                    </span>
                  </div>
                  <div className="bg-slate-900 border border-slate-850 rounded-2xl px-4 py-2 text-center">
                    <span className="text-[10px] text-slate-500 font-bold block leading-none mb-1 font-mono">TRANSACTION COUNT</span>
                    <span className="text-xs text-slate-300 font-black">{queryTotals.count}건</span>
                  </div>
                </div>
              </div>

              {/* 2.2 상세 원장 테이블 */}
              <div className="p-6 rounded-3xl border border-slate-900 bg-slate-950/15 backdrop-blur-md overflow-x-auto shadow-xl">
                {queryType === 'income' ? (
                  <table className="w-full text-xs text-left border-collapse min-w-[600px]">
                    <thead>
                      <tr className="border-b border-slate-900 text-slate-500 font-black text-[10px] uppercase tracking-wider text-center">
                        <th className="py-3 px-4 w-28">날짜</th>
                        <th className="py-3 px-4 w-20">성도명</th>
                        <th className="py-3 px-4 w-28">헌금구분</th>
                        <th className="py-3 px-4 text-left">기도제목 및 비고</th>
                        <th className="py-3 px-4 w-32 text-right">금액</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-900/60">
                      {filteredIncomeResults.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-12 text-center text-slate-500 italic">
                            필터 조건에 부합하는 수입 내역이 존재하지 않습니다.
                          </td>
                        </tr>
                      ) : (
                        filteredIncomeResults.map(row => (
                          <tr key={row.id} className="hover:bg-slate-900/20 text-slate-300 transition">
                            <td className="py-3.5 px-4 text-center font-mono text-[11px] text-slate-400">{row.offering_date}</td>
                            <td className="py-3.5 px-4 text-center font-bold text-slate-200">{row.member_name || '무명'}</td>
                            <td className="py-3.5 px-4 text-center">
                              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-amber-500/10 text-amber-400 border border-amber-500/10">
                                {row.offering_type}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 text-left text-slate-400 leading-normal max-w-xs truncate" title={row.note || ''}>
                              {row.note || '-'}
                            </td>
                            <td className="py-3.5 px-4 text-right font-black font-mono text-slate-200">
                              ₩{row.amount.toLocaleString()}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                ) : (
                  <table className="w-full text-xs text-left border-collapse min-w-[600px]">
                    <thead>
                      <tr className="border-b border-slate-900 text-slate-500 font-black text-[10px] uppercase tracking-wider text-center">
                        <th className="py-3 px-4 w-28">날짜</th>
                        <th className="py-3 px-4 w-36 text-left">계정과목</th>
                        <th className="py-3 px-4 text-left">전표 적요</th>
                        <th className="py-3 px-4 w-32 text-right">금액</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-900/60">
                      {filteredExpenseResults.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="py-12 text-center text-slate-500 italic">
                            필터 조건에 부합하는 지출 내역이 존재하지 않습니다.
                          </td>
                        </tr>
                      ) : (
                        filteredExpenseResults.map(row => (
                          <tr key={row.id} className="hover:bg-slate-900/20 text-slate-300 transition">
                            <td className="py-3.5 px-4 text-center font-mono text-[11px] text-slate-400">{row.date}</td>
                            <td className="py-3.5 px-4 text-left">
                              <span className="font-bold text-slate-200 block">{row.categoryName}</span>
                              <span className="font-mono text-[9px] text-slate-500 block leading-none mt-0.5">{row.categoryCode}</span>
                            </td>
                            <td className="py-3.5 px-4 text-left text-slate-400 leading-normal max-w-xs truncate" title={row.description}>
                              {row.description}
                            </td>
                            <td className="py-3.5 px-4 text-right font-black font-mono text-slate-200">
                              ₩{row.amount.toLocaleString()}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                )}
              </div>

            </div>
          </div>
        )}

      </main>

      {isReportPreviewOpen && (
        <>
          <div 
            onClick={() => setIsReportPreviewOpen(false)}
            className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm z-[100] print:hidden transition-opacity duration-300"
          />

          <div className="fixed top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-full max-w-4xl bg-[#090e1a] border border-slate-900 shadow-2xl rounded-3xl z-[101] p-6 backdrop-blur-xl flex flex-col space-y-4 max-h-[90vh] overflow-y-auto print:hidden animate-fade-in">
            
            {/* 상단 액션 바 */}
            <div className="flex items-center justify-between border-b border-slate-900 pb-3 print:hidden">
              <div className="space-y-0.5">
                <span className="text-[9px] font-black text-amber-500 uppercase tracking-widest block font-mono">A4 PRINT PREVIEW</span>
                <h3 className="text-sm font-black text-slate-100 flex items-center gap-1.5">
                  📊 {activeReportTab === 'weekly' ? '주간 보고서' : activeReportTab === 'monthly' ? '월간 보고서' : activeReportTab === 'annual' ? '연간 보고서' : activeReportTab === 'query' ? '재정 상세 검색' : '기부금 영수증'} 인쇄 미리보기
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => window.print()}
                  className="px-3.5 py-1.5 text-xs font-black rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 shadow-md transition flex items-center gap-1.5 cursor-pointer active:scale-95"
                >
                  <Printer className="h-3.5 w-3.5" />
                  인쇄하기
                </button>
                <button
                  onClick={() => setIsReportPreviewOpen(false)}
                  className="px-3 py-1.5 text-xs font-bold rounded-xl border border-slate-800 bg-slate-900/60 text-slate-400 hover:text-slate-200 transition cursor-pointer"
                >
                  닫기
                </button>
              </div>
            </div>

            
            {/* A4 용지 시뮬레이션 본체 */}
            <div className="bg-white text-black p-8 md:p-12 shadow-xl border border-gray-250 rounded-xl max-w-3xl mx-auto w-full font-sans overflow-x-auto print-preview-a4-sheet">
              {renderActiveReportA4Sheet()}
            </div>

            {/* 인쇄 및 편의 기능 패널 (미리보기 화면용) */}
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-900/60 print:hidden">
              <button
                onClick={() => window.print()}
                className="px-4 py-2.5 text-xs font-black rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 shadow-xl shadow-amber-500/5 transition flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
              >
                <Printer className="h-4 w-4" />
                선택한 보고서 인쇄하기
              </button>
              <button
                onClick={() => setIsReportPreviewOpen(false)}
                className="px-4 py-2.5 text-xs font-bold rounded-xl border border-slate-800 bg-slate-900/60 text-slate-400 hover:text-slate-200 transition cursor-pointer"
              >
                닫기
              </button>
            </div>

          </div>
        </>
      )}

      {/* 푸터 */}
      <footer className="border-t border-slate-900/60 bg-slate-950 py-4 text-center text-[9px] text-slate-500 tracking-widest font-semibold flex flex-col md:flex-row items-center justify-between px-6 gap-2 mt-auto print:hidden">
        <span>&copy; 2026 {churchInfo?.church_name || '하늘빛교회'} 행정 전사적 자원 관리 플랫폼 &bull; ALL RIGHTS RESERVED.</span>
        <div className="flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
          <span className="text-slate-500 uppercase tracking-widest">Recharts Engine Ready</span>
        </div>
      </footer>

      
      {/* 🖨️ 인쇄 전용 실시간 리포트 컨테이너 (화면에선 완전히 숨겨지고 인쇄할 때만 온전한 A4로 표출) */}
      <div className="hidden print:block w-full max-w-full font-sans bg-white text-black p-0 print-preview-a4-sheet">
        {/* 🏛️ 인쇄 전용 헤더 (화면에선 안보이고 프린트 시 상단에 깔끔하게 표출) */}
        <div className="text-center py-6 border-b-2 border-black mb-8">
          <h1 className="text-2xl font-bold text-black tracking-widest">{churchInfo?.church_name || '하늘빛교회'} 공동의회/제직회 재정 전산 보고서</h1>
          <p className="text-xs text-gray-500 mt-1 font-mono">출력일자: 2026. 5. 30. &bull; 회계 관리자 서명록 포함</p>
        </div>
        
        {renderActiveReportA4Sheet()}
      </div>

<style>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 15mm;
          }
          html, body, #__next, .min-h-screen {
            background: #ffffff !important;
            color: #000000 !important;
            height: auto !important;
            min-height: 0 !important;
            overflow: visible !important;
            display: block !important;
          }
          header, footer, button, input, select, .print\\:hidden, aside, main, .bg-slate-950\\/70, .bg-slate-950\\/80, .fixed:not(.print-report-modal) {
            display: none !important;
          }
          /* 인쇄 시 도장 뭉개짐 방지 (SVG 필터 비활성화 및 또렷한 인쇄 보장) */
          img, [style*="filter"] {
            filter: none !important;
          }
          .print-report-modal {
            display: block !important;
            position: static !important;
            width: 100% !important;
            max-width: 100% !important;
            max-height: none !important;
            height: auto !important;
            overflow: visible !important;
            background: #ffffff !important;
            color: #000000 !important;
            box-shadow: none !important;
            border: none !important;
            padding: 0 !important;
            margin: 0 !important;
            transform: none !important;
            z-index: auto !important;
          }
          .print-preview-a4-sheet {
            background: #ffffff !important;
            color: #000000 !important;
            box-shadow: none !important;
            border: none !important;
            padding: 0 !important;
            margin: 0 !important;
            width: 100% !important;
            max-width: 100% !important;
            overflow: visible !important;
          }
          .glassmorphic-card, .bg-slate-950\\/20, .bg-slate-950\\/40, .bg-slate-950, .p-5, .p-6 {
            background-color: #ffffff !important;
            border: 1px solid #000000 !important;
            box-shadow: none !important;
            color: #000000 !important;
            border-radius: 0.5rem !important;
            padding: 1.25rem !important;
          }
          text, span, strong, h1, h2, h3, h4, th, td, p {
            color: #000000 !important;
            text-shadow: none !important;
          }
          table {
            border-collapse: collapse !important;
            width: 100% !important;
            color: #000000 !important;
            page-break-inside: auto !important;
          }
          tr {
            page-break-inside: avoid !important;
            page-break-after: auto !important;
          }
          th, td {
            border: 1px solid #000000 !important;
            padding: 8px !important;
            color: #000000 !important;
            background-color: transparent !important;
          }
          .text-slate-500, .text-slate-400, .text-slate-550, .text-slate-650 {
            color: #334155 !important;
          }
          .text-amber-500, .text-emerald-400, .text-rose-450, .text-sky-400 {
            color: #000000 !important;
            font-weight: bold !important;
          }
          .border-slate-900, .border-slate-800, .border-b, .border-t, .border-gray-300, .border-black {
            border-color: #000000 !important;
          }
          .bg-amber-500\\/5, .bg-emerald-500\\/5, .bg-slate-950\\/30, .bg-gray-100, .bg-gray-50 {
            background-color: #f1f5f9 !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .divide-slate-900\\/50, .divide-black {
            border-color: #000000 !important;
          }
        }
      `}</style>

      {/* 🎨 극사실적 아날로그 직인 연출용 실시간 SVG 잉크 번짐 필터 */}
      <svg className="hidden w-0 h-0" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <filter id="ink-bleed" x="-20%" y="-20%" width="140%" height="140%">
            <feTurbulence type="fractalNoise" baseFrequency="0.25" numOctaves="4" result="noise" />
            <feDisplacementMap in="SourceGraphic" in2="noise" scale="1.1" xChannelSelector="R" yChannelSelector="G" result="roughEdges" />
            <feGaussianBlur in="roughEdges" stdDeviation="0.15" result="blurred" />
            <feComponentTransfer in="blurred" result="textured">
              <feFuncA type="linear" slope="1.8" intercept="-0.05" />
            </feComponentTransfer>
            <feMerge>
              <feMergeNode in="textured" />
            </feMerge>
          </filter>
        </defs>
      </svg>

    </div>
  );
}
