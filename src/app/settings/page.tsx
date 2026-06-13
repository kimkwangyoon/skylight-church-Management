'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { getChurchInfo, updateChurchInfo, getSystemUsers, createSystemUser, deleteSystemUser } from '@/features/settings/actions/settings-actions';
import { resetDatabaseAction, deleteDataByFiscalYearAction, deleteDataByDateRangeAction } from '@/features/settings/actions/db-control-actions';
import { getAccounts, createAccount, updateAccount, deleteAccount } from '@/features/finance/actions/finance-actions';
import { churchInfoFormSchema, ChurchInfoFormValues, systemUserFormSchema, SystemUserFormValues, SystemUser } from '@/features/settings/schemas/settings-schema';
import { Settings, Shield, UserPlus, Trash2, Check, AlertTriangle, Info, ChevronRight, Lock, Loader2, X, Database, Coins, Plus, Edit2, CreditCard, RefreshCw as RefreshIcon } from 'lucide-react';

export default function SettingsPage() {
  const queryClient = useQueryClient();
  const [mounted, setMounted] = useState(false);
  const [activeTab, setActiveTab] = useState<'profile' | 'users' | 'simulation' | 'database' | 'metadata'>('profile');
  const [currentRole, setCurrentRole] = useState<string>('super_admin');
  const [isAddUserOpen, setIsAddUserOpen] = useState(false);
  const [userFormError, setUserFormError] = useState<string | null>(null);
  const [isResetting, setIsResetting] = useState(false);
  const [selectedDeleteYear, setSelectedDeleteYear] = useState<string>('2026');
  const [deleteStartDate, setDeleteStartDate] = useState<string>('2026-01-01');
  const [deleteEndDate, setDeleteEndDate] = useState<string>('2026-12-31');
  const [deleteModeType, setDeleteModeType] = useState<'year' | 'range'>('year');
  const [isDeletingYear, setIsDeletingYear] = useState(false);
  const [churchSealStamp, setChurchSealStamp] = useState<string | null>(null);

  // 교적 항목 및 예산 관리를 위한 상태
  const [positions, setPositions] = useState<string[]>([]);
  const [duties, setDuties] = useState<string[]>([]);
  const [budgetsState, setBudgetsState] = useState<Record<string, number>>({});
  const [newPosition, setNewPosition] = useState('');
  const [newDuty, setNewDuty] = useState('');

  // 교적부 사용자 정의 필드 관리를 위한 상태
  const [customFields, setCustomFields] = useState<any[]>([]);
  const [newFieldName, setNewFieldName] = useState('');
  const [newFieldType, setNewFieldType] = useState<'text' | 'number' | 'select'>('text');
  const [newFieldOptions, setNewFieldOptions] = useState('');

  const [editingFieldId, setEditingFieldId] = useState<string | null>(null);
  const [editingFieldName, setEditingFieldName] = useState('');
  const [editingFieldOptions, setEditingFieldOptions] = useState('');

  // 신규 계정과목 관리를 위한 상태
  const [newAccCode, setNewAccCode] = useState('');
  const [newAccName, setNewAccName] = useState('');
  const [newAccType, setNewAccType] = useState<'revenue' | 'expense'>('revenue');
  const [newAccCategory, setNewAccCategory] = useState('일반헌금');
  const [editingAccId, setEditingAccId] = useState<string | null>(null);
  const [editingAccName, setEditingAccName] = useState('');
  const [editingAccCategory, setEditingAccCategory] = useState('');

  // 계정과목 리스트 패치
  const { data: accounts = [], refetch: refetchAccounts } = useQuery({
    queryKey: ['settings-accounts'],
    queryFn: () => getAccounts()
  });

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setChurchSealStamp(localStorage.getItem('church_seal_stamp') || null);

      // 교적 분류 데이터 로드
      const defaultPositions = ['목사', '사모', '강도사', '전도사', '장로', '권사', '안수집사', '서리집사', '성도', '학생'];
      const defaultDuties = ['구역장', '구역교사', '찬양대원', '교사', '당회원', '여전도회 회장', '남전도회 회장'];
      
      const storedPositions = localStorage.getItem('member_positions');
      const storedDuties = localStorage.getItem('member_duties');

      let parsedPositions = defaultPositions;
      let parsedDuties = defaultDuties;

      if (storedPositions) {
        try { parsedPositions = JSON.parse(storedPositions); } catch (e) {}
      } else {
        localStorage.setItem('member_positions', JSON.stringify(defaultPositions));
      }
      if (storedDuties) {
        try { parsedDuties = JSON.parse(storedDuties); } catch (e) {}
      } else {
        localStorage.setItem('member_duties', JSON.stringify(defaultDuties));
      }

      setPositions(parsedPositions);
      setDuties(parsedDuties);

      // 교적부 사용자 정의 필드 데이터 로드
      const storedCustomFields = localStorage.getItem('member_custom_fields');
      let parsedCustomFields = [];
      if (storedCustomFields) {
        try { parsedCustomFields = JSON.parse(storedCustomFields); } catch (e) {}
      }
      setCustomFields(parsedCustomFields);

      // 예산 데이터 로드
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

      setBudgetsState(budgetMap);
    }
  }, []);

  // accounts 로드 후 예산 상태 보정
  useEffect(() => {
    if (accounts.length > 0 && typeof window !== 'undefined') {
      const budgetMap: Record<string, number> = { ...budgetsState };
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
      setBudgetsState(budgetMap);
    }
  }, [accounts]);

  const handleStampChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // 10MB 크기 제한으로 넉넉하게 확장
    if (file.size > 10 * 1024 * 1024) {
      alert('직인 이미지는 10MB 이하의 크기여야 합니다.');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      
      // 이미지 로드 후 Canvas를 사용해 모바일 사진 등 고해상도 이미지 압축 처리
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;
        
        // 기부금 영수증 출력 크기에 맞춰 최대 해상도를 300px로 최적화 (저장공간 및 성능 극대화)
        const MAX_DIM = 300;
        if (width > MAX_DIM || height > MAX_DIM) {
          if (width > height) {
            height = Math.round((height * MAX_DIM) / width);
            width = MAX_DIM;
          } else {
            width = Math.round((width * MAX_DIM) / height);
            height = MAX_DIM;
          }
        }
        
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          // 도장 투명성(Alpha channel) 보존을 위해 PNG로 결합
          ctx.drawImage(img, 0, 0, width, height);
          try {
            const compressedBase64 = canvas.toDataURL('image/png');
            localStorage.setItem('church_seal_stamp', compressedBase64);
            setChurchSealStamp(compressedBase64);
            alert('교회 직인이 고화질로 압축 및 최적화되어 성공적으로 등록되었습니다.');
          } catch (err) {
            console.error('Image compression failed:', err);
            // 압축 실패 시 차선책으로 원본 주입 시도
            try {
              localStorage.setItem('church_seal_stamp', dataUrl);
              setChurchSealStamp(dataUrl);
              alert('교회 직인이 등록되었습니다. (압축 적용 안 됨)');
            } catch (storageErr) {
              alert('이미지 크기가 너무 커서 브라우저 저장 공간이 부족합니다. 더 작은 이미지를 사용해 주세요.');
            }
          }
        }
      };
      img.onerror = () => {
        alert('올바른 이미지 파일이 아닙니다.');
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  const handleResetStamp = () => {
    if (confirm('등록된 교회 직인 이미지를 삭제하고 기본 디지털 직인으로 초기화하시겠습니까?')) {
      localStorage.removeItem('church_seal_stamp');
      setChurchSealStamp(null);
    }
  };

  const handleResetDb = async (mode: 'demo' | 'real') => {
    if (currentRole !== 'super_admin') {
      alert('권한 없음: 최고관리자(Super Admin) 등급에만 전산 초기화 권한이 허용됩니다.');
      return;
    }
    
    if (mode === 'real') {
      const confirm1 = confirm('⚠️ 경고: 실제 등록된 성도 명부, 헌금 대장 및 복식 전표 기록이 영구 삭제됩니다.\\n이 작업은 복구가 불가능합니다. 계속 진행하시겠습니까?');
      if (!confirm1) return;

      const confirmText = prompt('실제 운영 데이터를 영구 초기화하려면 아래 입력창에 "초기화 승인"이라고 정확하게 입력해 주세요.');
      if (confirmText !== '초기화 승인') {
        alert('승인 문구가 일치하지 않아 데이터 초기화를 취소했습니다.');
        return;
      }
    } else {
      const confirmDemo = confirm('시연용 데모 데이터를 초기 시드 상태(4인 성도 및 기본 헌금 대장)로 초기화하고 복구하시겠습니까?');
      if (!confirmDemo) return;
    }

    setIsResetting(true);
    try {
      const res = await resetDatabaseAction(mode);
      if (res.success) {
        alert(mode === 'real' 
          ? '🎉 실제 운영 데이터가 완전히 초기화되어 0(Clean Slate) 상태가 되었습니다!' 
          : '🧹 시연용 데모 데이터가 초기 시드 상태로 깨끗하게 복구되었습니다.'
        );
        window.location.reload();
      } else {
        alert(res.error || '초기화에 실패했습니다.');
      }
    } catch (e) {
      alert('초기화 요청 중 네트워크 오류가 발생했습니다.');
    } finally {
      setIsResetting(false);
    }
  };

  const handleDeleteYearData = async () => {
    if (currentRole !== 'super_admin') {
      alert('권한 없음: 최고관리자(Super Admin) 등급에만 데이터 삭제 권한이 허용됩니다.');
      return;
    }

    const getCookie = (name: string): string => {
      if (typeof document === 'undefined') return 'demo';
      const ca = document.cookie.split(';');
      for (let i = 0; i < ca.length; i++) {
        let c = ca[i];
        while (c.charAt(0) === ' ') c = c.substring(1);
        if (c.indexOf(name + '=') === 0) return c.substring(name.length + 1, c.length);
      }
      return 'demo';
    };
    
    const activeDataMode = (getCookie('active_data_mode') || 'demo') as 'demo' | 'real';

    let titleText = '';
    let confirmPromptText = '';
    let safetyCode = '';

    if (deleteModeType === 'year') {
      titleText = `[${selectedDeleteYear}년도] 사역 회기`;
      confirmPromptText = `⚠️ 경고: ${titleText}의 모든 재정 데이터(헌금 수납 대장 및 지출/회계 전표 기록)가 일괄 삭제됩니다.\n이 작업은 복구가 불가능하며, 교적부나 계정과목 등은 안전하게 유지됩니다. 계속 진행하시겠습니까?`;
      safetyCode = `${selectedDeleteYear} 삭제 승인`;
    } else {
      if (!deleteStartDate || !deleteEndDate) {
        alert('시작일과 종료일을 정확히 기입해 주세요.');
        return;
      }
      if (deleteStartDate > deleteEndDate) {
        alert('시작일이 종료일보다 늦을 수 없습니다.');
        return;
      }
      titleText = `[${deleteStartDate} ~ ${deleteEndDate}] 기간`;
      confirmPromptText = `⚠️ 경고: ${titleText} 동안의 모든 재정 데이터(헌금 수납 대장 및 지출/회계 전표 기록)가 일괄 삭제됩니다.\n이 작업은 복구가 불가능하며, 교적부나 계정과목 등은 안전하게 유지됩니다. 계속 진행하시겠습니까?`;
      safetyCode = `기간 삭제 승인`;
    }

    const confirm1 = confirm(confirmPromptText);
    if (!confirm1) return;

    const confirmText = prompt(`${titleText} 데이터를 완전히 삭제하시려면 아래 입력창에 "${safetyCode}"이라고 정확하게 입력해 주세요.`);
    if (confirmText !== safetyCode) {
      alert('승인 문구가 일치하지 않아 데이터 삭제를 취소했습니다.');
      return;
    }

    setIsDeletingYear(true);
    try {
      const res = deleteModeType === 'year'
        ? await deleteDataByFiscalYearAction(selectedDeleteYear, activeDataMode)
        : await deleteDataByDateRangeAction(deleteStartDate, deleteEndDate, activeDataMode);
        
      if (res.success) {
        alert(`🎉 성공적으로 ${titleText}의 데이터를 일괄 삭제하였습니다!\n\n- 삭제된 헌금 내역: ${res.offeringsCount}건\n- 삭제된 회계 전표: ${res.transactionsCount}건\n- 삭제된 분개 라인: ${res.lineItemsCount}건`);
        window.location.reload();
      } else {
        alert(res.error || '데이터 삭제에 실패했습니다.');
      }
    } catch (e) {
      alert('데이터 삭제 요청 중 네트워크 오류가 발생했습니다.');
    } finally {
      setIsDeletingYear(false);
    }
  };


  // 1. SSR 수명주기 Hydration mismatch 차단
  useEffect(() => {
    setMounted(true);
    const savedRole = localStorage.getItem('simulated_role') || 'super_admin';
    setCurrentRole(savedRole);
  }, []);

  // 2. 교회 설정 및 사용자 로드 (TanStack Query)
  const { data: churchInfo, isLoading: isChurchLoading } = useQuery({
    queryKey: ['church-info'],
    queryFn: () => getChurchInfo()
  });

  const { data: systemUsers = [], isLoading: isUsersLoading } = useQuery({
    queryKey: ['system-users'],
    queryFn: () => getSystemUsers()
  });

  // 3. 교회 정보 수정 폼 설정
  const {
    register: registerProfile,
    handleSubmit: handleProfileSubmit,
    setValue: setProfileValue,
    formState: { errors: profileErrors, isSubmitting: isProfileSubmitting }
  } = useForm<ChurchInfoFormValues>({
    resolver: zodResolver(churchInfoFormSchema)
  });

  // 교회 정보가 로드되면 폼 초기값 주입
  useEffect(() => {
    if (churchInfo) {
      setProfileValue('church_name', churchInfo.church_name);
      setProfileValue('business_number', churchInfo.business_number);
      setProfileValue('representative_name', churchInfo.representative_name);
      setProfileValue('address', churchInfo.address);
      setProfileValue('phone', churchInfo.phone);
    }
  }, [churchInfo, setProfileValue]);

  // 4. 행정 사용자 추가 폼 설정
  const {
    register: registerUser,
    handleSubmit: handleUserSubmit,
    reset: resetUserForm,
    formState: { errors: userErrors }
  } = useForm<SystemUserFormValues>({
    resolver: zodResolver(systemUserFormSchema),
    defaultValues: {
      name: '',
      email: '',
      role: 'staff',
      department: ''
    }
  });

  // 5. Mutations
  const updateProfileMutation = useMutation({
    mutationFn: (values: ChurchInfoFormValues) => updateChurchInfo(values),
    onSuccess: (res) => {
      if (res.success) {
        queryClient.invalidateQueries({ queryKey: ['church-info'] });
        alert('교회 기본 설정이 저장되었습니다.');
      } else {
        alert(res.error || '저장에 실패했습니다.');
      }
    }
  });

  const createUserMutation = useMutation({
    mutationFn: (values: SystemUserFormValues) => createSystemUser(values),
    onSuccess: (res) => {
      if (res.success) {
        queryClient.invalidateQueries({ queryKey: ['system-users'] });
        setIsAddUserOpen(false);
        resetUserForm();
      } else {
        setUserFormError(res.error || '사용자 추가에 실패했습니다.');
      }
    }
  });

  const deleteUserMutation = useMutation({
    mutationFn: (id: string) => deleteSystemUser(id),
    onSuccess: (res) => {
      if (res.success) {
        queryClient.invalidateQueries({ queryKey: ['system-users'] });
      }
    }
  });

  // 역할 변경 핸들러
  const handleRoleChange = (role: string) => {
    localStorage.setItem('simulated_role', role);
    setCurrentRole(role);
    window.location.reload(); // 즉각 권한 변경 전파를 위한 강제 새로고침
  };

  const onProfileSave = (values: ChurchInfoFormValues) => {
    if (currentRole !== 'super_admin') {
      alert('권한 없음: 최고관리자(Super Admin) 등급에만 저장 권한이 있습니다.');
      return;
    }
    updateProfileMutation.mutate(values);
  };

  const onUserAddSubmit = (values: SystemUserFormValues) => {
    if (currentRole !== 'super_admin') {
      setUserFormError('최고관리자만 사용자를 추가할 수 있습니다.');
      return;
    }
    setUserFormError(null);
    createUserMutation.mutate(values);
  };

  const handleUserDelete = (id: string, name: string) => {
    if (currentRole !== 'super_admin') {
      alert('권한 없음: 최고관리자만 사용자를 제거할 수 있습니다.');
      return;
    }
    if (confirm(`행정 사용자 ${name} 성도의 행정 권한을 해제하시겠습니까?`)) {
      deleteUserMutation.mutate(id);
    }
  };

  const handleSaveBudgets = () => {
    if (currentRole !== 'super_admin') {
      alert('권한 없음: 최고관리자(Super Admin) 등급에만 예산안 설정 수정 권한이 허용됩니다.');
      return;
    }
    Object.entries(budgetsState).forEach(([id, amt]) => {
      localStorage.setItem(`budget_${id}`, String(amt));
    });
    alert('사역 회기 예산안 설정이 성공적으로 저장되었습니다!');
    queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
  };

  const handleAddAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (currentRole !== 'super_admin') {
      alert('권한 없음: 최고관리자(Super Admin) 등급에만 계정과목 추가 권한이 허용됩니다.');
      return;
    }
    if (!newAccCode.trim() || !newAccName.trim()) {
      alert('계정 코드와 계정 과목명을 정확하게 기입해 주세요.');
      return;
    }
    
    // 중복 체크
    if (accounts.some(acc => acc.id === newAccCode.trim())) {
      alert('이미 존재하는 계정 코드입니다.');
      return;
    }

    const res = await createAccount(newAccCode.trim(), newAccName.trim(), newAccType, newAccCategory);
    if (res.success) {
      alert('새 계정과목이 성공적으로 등록되었습니다.');
      setNewAccCode('');
      setNewAccName('');
      setNewAccCategory(newAccType === 'revenue' ? '일반헌금' : '예배/선교');
      refetchAccounts();
      queryClient.invalidateQueries({ queryKey: ['accounts-list-for-expenses'] });
      queryClient.invalidateQueries({ queryKey: ['accounts-list-for-offerings'] });
      queryClient.invalidateQueries({ queryKey: ['accounts-list-for-reports'] });
    } else {
      alert(res.error || '계정과목 등록에 실패했습니다.');
    }
  };

  const handleDeleteAccount = async (id: string) => {
    if (currentRole !== 'super_admin') {
      alert('권한 없음: 최고관리자만 계정과목을 삭제할 수 있습니다.');
      return;
    }
    if (confirm(`정말로 계정과목 [코드 ${id}]을(를) 삭제하시겠습니까?`)) {
      const res = await deleteAccount(id);
      if (res.success) {
         alert('계정과목이 성공적으로 삭제되었습니다.');
         refetchAccounts();
         queryClient.invalidateQueries({ queryKey: ['accounts-list-for-expenses'] });
         queryClient.invalidateQueries({ queryKey: ['accounts-list-for-offerings'] });
         queryClient.invalidateQueries({ queryKey: ['accounts-list-for-reports'] });
      } else {
         alert(res.error || '계정과목 삭제에 실패했습니다.');
      }
    }
  };

  const handleUpdateAccount = async (id: string, name: string, category?: string) => {
    if (currentRole !== 'super_admin') {
      alert('권한 없음: 최고관리자만 계정과목을 수정할 수 있습니다.');
      return;
    }
    const res = await updateAccount(id, name, category);
    if (res.success) {
      alert('계정과목 정보가 성공적으로 수정되었습니다.');
      setEditingAccId(null);
      refetchAccounts();
      queryClient.invalidateQueries({ queryKey: ['accounts-list-for-expenses'] });
      queryClient.invalidateQueries({ queryKey: ['accounts-list-for-offerings'] });
      queryClient.invalidateQueries({ queryKey: ['accounts-list-for-reports'] });
    } else {
      alert(res.error || '계정과목 수정에 실패했습니다.');
    }
  };

  const handleAddPosition = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPosition.trim()) return;
    if (positions.includes(newPosition.trim())) {
      alert('이미 존재하는 직분명입니다.');
      return;
    }
    const updated = [...positions, newPosition.trim()];
    setPositions(updated);
    localStorage.setItem('member_positions', JSON.stringify(updated));
    setNewPosition('');
  };

  const handleDeletePosition = (posToDelete: string) => {
    if (positions.length <= 1) {
      alert('최소 1개 이상의 직분명이 존재해야 합니다.');
      return;
    }
    if (confirm(`직분 "${posToDelete}"을(를) 정말로 삭제하시겠습니까?`)) {
      const updated = positions.filter(p => p !== posToDelete);
      setPositions(updated);
      localStorage.setItem('member_positions', JSON.stringify(updated));
    }
  };

  const handleAddDuty = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDuty.trim()) return;
    if (duties.includes(newDuty.trim())) {
      alert('이미 존재하는 직책명입니다.');
      return;
    }
    const updated = [...duties, newDuty.trim()];
    setDuties(updated);
    localStorage.setItem('member_duties', JSON.stringify(updated));
    setNewDuty('');
  };

  const handleDeleteDuty = (dutyToDelete: string) => {
    if (confirm(`직책 "${dutyToDelete}"을(를) 정말로 삭제하시겠습니까?`)) {
      const updated = duties.filter(d => d !== dutyToDelete);
      setDuties(updated);
      localStorage.setItem('member_duties', JSON.stringify(updated));
    }
  };

  const handleAddCustomField = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFieldName.trim()) return;
    const name = newFieldName.trim();
    if (customFields.some(f => f.name === name)) {
      alert('이미 존재하는 항목명입니다.');
      return;
    }
    
    const newField = {
      id: `cf_${Date.now()}`,
      name,
      type: newFieldType,
      options: newFieldType === 'select' ? newFieldOptions.split(',').map(o => o.trim()).filter(Boolean) : []
    };
    
    const updated = [...customFields, newField];
    setCustomFields(updated);
    localStorage.setItem('member_custom_fields', JSON.stringify(updated));
    setNewFieldName('');
    setNewFieldOptions('');
    alert('새 항목이 성공적으로 추가되었습니다.');
  };

  const handleDeleteCustomField = (id: string) => {
    if (confirm('이 항목을 삭제하시겠습니까? 삭제 시 기존 등록된 성도들의 해당 항목 내용이 유실될 수 있습니다.')) {
      const updated = customFields.filter(f => f.id !== id);
      setCustomFields(updated);
      localStorage.setItem('member_custom_fields', JSON.stringify(updated));
    }
  };

  const handleStartEditCustomField = (field: any) => {
    setEditingFieldId(field.id);
    setEditingFieldName(field.name);
    setEditingFieldOptions(field.options?.join(', ') || '');
  };

  const handleSaveEditCustomField = () => {
    if (!editingFieldName.trim()) return;
    const name = editingFieldName.trim();
    const updated = customFields.map(f => {
      if (f.id === editingFieldId) {
        return {
          ...f,
          name,
          options: f.type === 'select' ? editingFieldOptions.split(',').map(o => o.trim()).filter(Boolean) : []
        };
      }
      return f;
    });
    setCustomFields(updated);
    localStorage.setItem('member_custom_fields', JSON.stringify(updated));
    setEditingFieldId(null);
    alert('항목이 성공적으로 수정되었습니다.');
  };

  const getRoleLabel = (role: string) => {
    switch (role) {
      case 'super_admin': return '최고관리자 (Super Admin)';
      case 'finance_admin': return '재정부장 (Finance Admin)';
      case 'crm_admin': return '교적담당자 (CRM Admin)';
      case 'staff': return '일반사역자 (Staff)';
      default: return '일반사역자';
    }
  };

  const getRoleBadgeColor = (role: string) => {
    switch (role) {
      case 'super_admin': return 'bg-red-500/10 text-red-400 border-red-550/20';
      case 'finance_admin': return 'bg-amber-500/10 text-amber-400 border-amber-550/20';
      case 'crm_admin': return 'bg-sky-500/10 text-sky-400 border-sky-550/20';
      case 'staff': return 'bg-emerald-500/10 text-emerald-400 border-emerald-550/20';
      default: return 'bg-slate-800 text-slate-400 border-slate-700';
    }
  };

  if (isChurchLoading || isUsersLoading || !mounted) {
    return (
      <div className="min-h-screen bg-[#07090e] text-slate-100 flex flex-col items-center justify-center gap-3">
        <Loader2 className="h-8 w-8 animate-spin text-amber-500" />
        <span className="text-xs text-slate-500 font-semibold tracking-widest uppercase">설정 및 권한 제어 모듈 로드 중...</span>
      </div>
    );
  }

  const isSuperAdmin = currentRole === 'super_admin';

  return (
    <div className="min-h-screen bg-[#07090e] text-slate-100 flex flex-col font-sans selection:bg-amber-500/30 selection:text-amber-200">
      
      {/* 🏛️ 상단 네비게이션 */}
      <header className="border-b border-slate-900 bg-slate-950/80 backdrop-blur-md sticky top-0 z-50 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="h-10 w-10 rounded-xl bg-amber-500/10 text-amber-500 border border-amber-500/20 flex items-center justify-center text-xl shadow-lg">
            ⛪
          </span>
          <div>
            <h1 className="text-base md:text-lg font-bold text-slate-100 flex items-center gap-2">
              {churchInfo?.church_name || '하늘빛교회'} 통합 행정 ERP 설정
            </h1>
            <span className="text-[10px] text-slate-400 block tracking-wider uppercase font-semibold">
              Settings & RBAC Permission Management
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <span className={`px-2.5 py-0.5 rounded text-[10px] font-black border ${getRoleBadgeColor(currentRole)} uppercase tracking-wider`}>
            {getRoleLabel(currentRole)} (시뮬레이터 모드)
          </span>
          <Link
            href="/"
            className="px-4 py-2 text-xs rounded-lg border border-slate-800 text-slate-400 hover:text-slate-200 hover:bg-slate-900 transition font-medium"
          >
            대시보드 홈
          </Link>
        </div>
      </header>

      {/* 메인 콘텐츠 콘테이너 */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-6 md:p-8 space-y-8">
        
        {/* 상단 웰컴 타이틀 */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-5 border-b border-slate-900">
          <div className="space-y-1.5">
            <h2 className="text-xl md:text-2xl font-black text-slate-100 tracking-tight flex items-center gap-2.5">
              <Settings className="h-7 w-7 text-amber-500" />
              시스템 설정 및 행정 권한 관리
            </h2>
            <p className="text-slate-400 text-xs md:text-sm">
              교회 메타데이터 구성과 역할 기반 접근 통제(RBAC) 등급을 정교하게 제어합니다.
            </p>
          </div>
        </div>

        {/* 4대 탭 메뉴 버튼 그리드 */}
        <div className="flex border-b border-slate-900 gap-1 bg-slate-950 p-1 rounded-xl w-fit overflow-x-auto max-w-full">
          <button
            onClick={() => setActiveTab('profile')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition flex items-center gap-2 shrink-0 ${
              activeTab === 'profile' 
                ? 'bg-slate-900 text-amber-500 border border-slate-850 shadow-md' 
                : 'text-slate-500 hover:text-slate-300'
            }`}
          >
            🏛️ 교회 기본 정보 프로필
          </button>
          <button
            onClick={() => setActiveTab('users')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition flex items-center gap-2 shrink-0 ${
              activeTab === 'users' 
                ? 'bg-slate-900 text-amber-500 border border-slate-850 shadow-md' 
                : 'text-slate-500 hover:text-slate-300'
            }`}
          >
            🔐 행정 권한 및 사용자
          </button>
          <button
            onClick={() => setActiveTab('simulation')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition flex items-center gap-2 shrink-0 ${
              activeTab === 'simulation' 
                ? 'bg-slate-900 text-amber-500 border border-slate-850 shadow-md' 
                : 'text-slate-500 hover:text-slate-300'
            }`}
          >
            ⚡ 행정 등급 시뮬레이터 (RBAC)
          </button>
          <button
            onClick={() => setActiveTab('metadata')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition flex items-center gap-2 shrink-0 ${
              activeTab === 'metadata' 
                ? 'bg-slate-900 text-amber-500 border border-slate-850 shadow-md' 
                : 'text-slate-500 hover:text-slate-300'
            }`}
          >
            ⚙️ 사역 분류 및 예산 관리
          </button>
          <button
            onClick={() => setActiveTab('database')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition flex items-center gap-2 shrink-0 ${
              activeTab === 'database' 
                ? 'bg-slate-900 text-amber-500 border border-slate-850 shadow-md' 
                : 'text-slate-500 hover:text-slate-300'
            }`}
          >
            📊 데이터 및 전산 초기화
          </button>
        </div>

        {/* 탭 1: 교회 기본 정보 프로필 설정 */}
        {activeTab === 'profile' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            
            {/* 좌측: 설정 입력 폼 (2칸 차지) */}
            <div className="lg:col-span-2 p-6 rounded-2xl border border-slate-900 bg-slate-950/20 backdrop-blur-md space-y-6">
              <div className="flex justify-between items-center border-b border-slate-900 pb-4">
                <div>
                  <h3 className="text-sm font-bold text-slate-200">
                    🏛️ 교회 공식 행정 기관 정보
                  </h3>
                  <p className="text-[10px] text-slate-500">
                    고유번호증 및 세무 발급, 연말 기부금 영수증 처리에 포함되는 공식 메타데이터입니다.
                  </p>
                </div>
                {!isSuperAdmin && (
                  <span className="px-2 py-0.5 rounded text-[9px] font-bold bg-red-500/10 border border-red-500/20 text-red-400 flex items-center gap-1">
                    <Lock className="h-3 w-3" /> 수정 제한 (최고관리자 전용)
                  </span>
                )}
              </div>

              {!isSuperAdmin && (
                <div className="p-4 rounded-xl border border-red-500/20 bg-red-500/5 text-xs text-red-400 font-medium leading-relaxed flex items-start gap-2.5">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>
                    💡 <strong>권한 제한 안내</strong>: 현재 <strong>최고관리자(Super Admin)</strong> 등급이 아닙니다. 아래 폼의 수정 사항을 저장하려면 상단 `행정 등급 시뮬레이터` 탭에서 **최고관리자**로 권한을 변경하신 뒤에 시도해 주세요.
                  </span>
                </div>
              )}

              <form onSubmit={handleProfileSubmit(onProfileSave)} className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* 교회이름 */}
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">교회 이름</label>
                    <input
                      type="text"
                      className={`w-full px-4 py-2.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 transition disabled:opacity-50`}
                      disabled={!isSuperAdmin || isProfileSubmitting}
                      {...registerProfile('church_name')}
                    />
                    {profileErrors.church_name && <p className="mt-1 text-xs text-red-500">{profileErrors.church_name.message}</p>}
                  </div>

                  {/* 고유번호증 */}
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">고유번호 (사업자등록증 포맷)</label>
                    <input
                      type="text"
                      className={`w-full px-4 py-2.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 transition disabled:opacity-50`}
                      disabled={!isSuperAdmin || isProfileSubmitting}
                      {...registerProfile('business_number')}
                    />
                    {profileErrors.business_number && <p className="mt-1 text-xs text-red-500">{profileErrors.business_number.message}</p>}
                  </div>

                  {/* 대표자명 */}
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">대표자명 (담임목사)</label>
                    <input
                      type="text"
                      className={`w-full px-4 py-2.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 transition disabled:opacity-50`}
                      disabled={!isSuperAdmin || isProfileSubmitting}
                      {...registerProfile('representative_name')}
                    />
                    {profileErrors.representative_name && <p className="mt-1 text-xs text-red-500">{profileErrors.representative_name.message}</p>}
                  </div>

                  {/* 대표 전화번호 */}
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">대표 전화번호</label>
                    <input
                      type="text"
                      className={`w-full px-4 py-2.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 transition disabled:opacity-50`}
                      disabled={!isSuperAdmin || isProfileSubmitting}
                      {...registerProfile('phone')}
                    />
                    {profileErrors.phone && <p className="mt-1 text-xs text-red-500">{profileErrors.phone.message}</p>}
                  </div>

                  {/* 공식 등록 주소 */}
                  <div className="col-span-1 md:col-span-2">
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">공식 등록 주소</label>
                    <input
                      type="text"
                      className={`w-full px-4 py-2.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 transition disabled:opacity-50`}
                      disabled={!isSuperAdmin || isProfileSubmitting}
                      {...registerProfile('address')}
                    />
                    {profileErrors.address && <p className="mt-1 text-xs text-red-500">{profileErrors.address.message}</p>}
                  </div>
                </div>

                <div className="flex justify-end pt-4 border-t border-slate-900">
                  <button
                    type="submit"
                    disabled={!isSuperAdmin || isProfileSubmitting}
                    className="px-6 py-2.5 rounded-lg bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-bold focus:outline-none disabled:opacity-40 transition shadow-lg shadow-amber-500/10 cursor-pointer text-xs"
                  >
                    {isProfileSubmitting ? '저장 중...' : '교회 프로필 설정 저장'}
                  </button>
                </div>
              </form>
            </div>

            {/* 우측: 직인 도장 및 안내 카드 (1칸 차지) */}
            <div className="p-6 rounded-2xl border border-slate-900 bg-slate-950/20 backdrop-blur-md flex flex-col justify-between h-fit gap-6">
              <div className="space-y-3">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">기관 인장 직인 (Seal Stamp)</span>
                
                {/* 직인 렌더 코너 */}
                <div className="h-44 w-full bg-slate-950/50 rounded-2xl border border-slate-900 flex items-center justify-center relative p-3">
                  {churchSealStamp ? (
                    <div className="relative group flex flex-col items-center">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img 
                        src={churchSealStamp} 
                        alt="교회 직인 실시간 등록" 
                        className="h-28 w-28 object-contain rounded-xl bg-white border border-slate-800 p-1"
                        style={{ mixBlendMode: 'multiply', filter: 'url(#ink-bleed)' }}
                      />
                      <span className="text-[9px] text-slate-500 font-bold block mt-1">사용자 업로드 직인</span>
                    </div>
                  ) : (
                    /* 디폴트 프리미엄 사각형 디지털 서명 도장 (교회 공식 직인 규격) */
                    <div 
                      className="h-28 w-28 border-[5px] border-red-600 flex items-center justify-center p-1 bg-white select-none relative rotate-[-4deg] shadow-lg"
                      style={{ filter: 'url(#ink-bleed)' }}
                    >
                      <div className="w-full h-full border border-red-600/40 flex flex-col items-center justify-center leading-none text-red-650 font-serif font-black text-lg py-1.5">
                        <div className="flex justify-between w-full px-3 font-bold">
                          <span>하</span>
                          <span>늘</span>
                          <span>빛</span>
                        </div>
                        <div className="flex justify-between w-full px-3 mt-2.5 font-bold">
                          <span>교</span>
                          <span>회</span>
                          <span>인</span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                <p className="text-[10px] text-slate-500 leading-relaxed text-center">
                  기부금 영수증에 동적으로 삽입되는 법인 고유 직인입니다.
                </p>

                {/* 최고관리자 등급인 경우 파일 업로드 버튼 지원 */}
                {isSuperAdmin ? (
                  <div className="space-y-2 pt-2">
                    <label className="block text-center cursor-pointer px-4 py-2 text-[10.5px] font-bold rounded-lg border border-slate-800 hover:border-slate-700 text-slate-300 hover:text-slate-100 hover:bg-slate-900 transition active:scale-95 shadow-md">
                      📁 교회 직인 새 이미지 업로드
                      <input 
                        type="file" 
                        accept="image/*" 
                        className="hidden" 
                        onChange={handleStampChange}
                      />
                    </label>
                    
                    {churchSealStamp && (
                      <button
                        onClick={handleResetStamp}
                        className="w-full text-center py-1.5 text-[9.5px] text-red-500 hover:text-red-400 font-bold underline transition"
                      >
                        🧼 직인 삭제 및 디폴트로 복귀
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="p-2.5 rounded-lg border border-slate-900 bg-slate-950/40 text-center text-[9px] text-slate-500 font-semibold italic">
                    ※ 최고관리자 등급에만 직인 업로드가 노출됩니다.
                  </div>
                )}
              </div>

              <div className="p-3.5 rounded-xl border border-slate-900 bg-slate-950/40 text-[9.5px] text-slate-450 leading-relaxed space-y-1">
                <span className="font-bold text-slate-300 block flex items-center gap-1.5"><Info className="h-3.5 w-3.5 text-amber-500" /> 아키텍트 가이드</span>
                <span>등록하신 직인은 기부금 영수증 출력 시 하단 서명부 직인란에 ₩1:1 크기로 깔끔하게 연동 투영됩니다. (최대 1MB)</span>
              </div>
            </div>

          </div>
        )}

        {/* 탭 2: 행정 권한 및 사용자 관리 */}
        {activeTab === 'users' && (
          <div className="space-y-6">
            
            {/* 행정 사용자 그리드 리스트 */}
            <div className="p-6 rounded-2xl border border-slate-900 bg-slate-950/20 backdrop-blur-md space-y-6">
              <div className="flex justify-between items-center border-b border-slate-900 pb-4">
                <div>
                  <h3 className="text-sm font-bold text-slate-200 flex items-center gap-2">
                    🔐 행정 전산망 접근 권한 사용자 대장
                  </h3>
                  <p className="text-[10px] text-slate-500">
                    통합 행정 ERP에 전산 등록된 실제 행정 사역자와 그에 따른 등급 권한 목록입니다.
                  </p>
                </div>
                
                <button
                  onClick={() => {
                    if (!isSuperAdmin) {
                      alert('권한 없음: 최고관리자만 전산 사용자를 추가할 수 있습니다.');
                      return;
                    }
                    setUserFormError(null);
                    setIsAddUserOpen(true);
                  }}
                  className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition ${
                    isSuperAdmin
                      ? 'bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 shadow-lg cursor-pointer transform hover:-translate-y-0.5'
                      : 'bg-slate-900 border border-slate-850 text-slate-500 cursor-not-allowed opacity-50'
                  }`}
                  disabled={!isSuperAdmin}
                  title={isSuperAdmin ? '새로운 행정자 등록' : '최고관리자만 등록 가능'}
                >
                  <UserPlus className="h-4 w-4" />
                  행정 사용자 추가
                </button>
              </div>

              {!isSuperAdmin && (
                <div className="p-3.5 rounded-xl border border-amber-500/10 bg-amber-500/[0.01] text-xs text-amber-500 font-medium flex items-center gap-2">
                  <Lock className="h-4 w-4 shrink-0" />
                  <span>행정 사용자의 등록 해제(삭제) 및 등급 할당 변경 권한은 <strong>최고관리자(Super Admin)</strong>에게만 허용됩니다.</span>
                </div>
              )}

              {/* 가로 형태의 사역자 테이블 리스트 */}
              <div className="border border-slate-900 rounded-2xl overflow-hidden bg-slate-900/10">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-slate-950/60 border-b border-slate-900 text-slate-400 font-bold uppercase tracking-wider">
                    <tr>
                      <th className="p-3 w-12 text-center">번호</th>
                      <th className="p-3 w-28">사역자 이름</th>
                      <th className="p-3 w-40">이메일</th>
                      <th className="p-3 w-32">담당부서</th>
                      <th className="p-3 w-48">행정 권한 등급</th>
                      <th className="p-3 w-20 text-center">액션</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-900/40 text-slate-300">
                    {systemUsers.map((user, idx) => (
                      <tr key={user.id} className="hover:bg-slate-900/10 transition">
                        <td className="p-3 text-center text-slate-500 font-mono">{idx + 1}</td>
                        <td className="p-3 font-bold text-slate-100">{user.name}</td>
                        <td className="p-3 font-mono">{user.email}</td>
                        <td className="p-3">{user.department}</td>
                        <td className="p-3">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${getRoleBadgeColor(user.role)}`}>
                            {getRoleLabel(user.role)}
                          </span>
                        </td>
                        <td className="p-3 text-center">
                          <button
                            onClick={() => handleUserDelete(user.id, user.name)}
                            disabled={!isSuperAdmin}
                            className={`p-1.5 rounded transition ${
                              isSuperAdmin
                                ? 'text-red-400 hover:bg-red-500/10 hover:text-red-300 cursor-pointer'
                                : 'text-slate-650 cursor-not-allowed opacity-30'
                            }`}
                            title="권한 박탈"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* 권한 매트릭스 표 (Permissions Matrix) */}
            <div className="p-6 rounded-2xl border border-slate-900 bg-slate-950/20 backdrop-blur-md space-y-4">
              <div className="space-y-1 pb-3 border-b border-slate-900/60">
                <h4 className="text-xs font-bold text-slate-200">
                  📋 역할 등급별 권한 매트릭스 (Role-Based Capabilities)
                </h4>
                <p className="text-[10px] text-slate-500">
                  각 역할에 설정된 구체적인 시스템 통제 규칙입니다.
                </p>
              </div>

              <div className="border border-slate-900 rounded-xl overflow-hidden bg-slate-950/40 text-[11px]">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-slate-950 text-slate-400 font-bold border-b border-slate-900">
                    <tr>
                      <th className="p-2.5">전산 기능 분야</th>
                      <th className="p-2.5 text-center">최고관리자</th>
                      <th className="p-2.5 text-center">재정부장</th>
                      <th className="p-2.5 text-center">교적담당자</th>
                      <th className="p-2.5 text-center">일반사역자</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-900/30 text-slate-400">
                    {[
                      { area: '🏛️ 교회 기본 정보 및 인장 직인 변경', r1: '✓ 전권 허용', r2: 'X 접근 불가', r3: 'X 접근 불가', r4: 'X 접근 불가' },
                      { area: '🔐 행정 사용자 권한 등급 발급 및 삭제', r1: '✓ 전권 허용', r2: 'X 접근 불가', r3: 'X 접근 불가', r4: 'X 접근 불가' },
                      { area: '🪙 재정 헌금 수납, 분개 원장 전표 작성', r1: '✓ 허용', r2: '✓ 허용', r3: 'X 차단', r4: 'X 차단' },
                      { area: '📊 재정 분석 인포그래픽 리포트 대시보드 조회', r1: '✓ 허용', r2: '✓ 허용', r3: 'X 차단', r4: 'X 차단' },
                      { area: '👥 성도 가입/수정 및 Excel 일괄 적재', r1: '✓ 허용', r2: 'X 차단', r3: '✓ 허용', r4: 'X 차단 (조회만)' }
                    ].map((row, idx) => (
                      <tr key={idx} className="hover:bg-slate-900/5">
                        <td className="p-2.5 font-semibold text-slate-300">{row.area}</td>
                        <td className="p-2.5 text-center text-red-400 font-semibold">{row.r1}</td>
                        <td className="p-2.5 text-center text-amber-400 font-semibold">{row.r2}</td>
                        <td className="p-2.5 text-center text-sky-400 font-semibold">{row.r3}</td>
                        <td className="p-2.5 text-center text-emerald-400 font-semibold">{row.r4}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

          </div>
        )}

        {/* 탭 3: 행정 등급 시뮬레이터 */}
        {activeTab === 'simulation' && (
          <div className="p-6 rounded-2xl border border-slate-900 bg-slate-950/20 backdrop-blur-md space-y-6">
            <div className="space-y-1.5 border-b border-slate-900 pb-4">
              <h3 className="text-sm font-bold text-slate-200 flex items-center gap-2">
                ⚡ 행정 권한 등급 시뮬레이터 (Local Role State Toggle)
              </h3>
              <p className="text-[10px] text-slate-500">
                원하는 사역자의 역할을 선택하고 테스트해 보세요. 역할을 전환하면 <strong>교적 대장 CRUD 권한 차단, 재정 마스킹 및 페이지 접근 금지가 즉시 연동</strong>됩니다.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              {[
                { role: 'super_admin', label: '최고관리자 (Super Admin)', desc: '교회 설정 변경, 행정사용자 관리, 재정 원장 분개, 성도 CRUD 등 모든 기능 완벽 승인 개방.', badge: '최고등급' },
                { role: 'finance_admin', label: '재정부장 (Finance Admin)', desc: '재정 대장, 수입/지출 전표 기입 및 Recharts 종합 리포트에 완전 접근 가능 (단, 교회 설정 및 사용자 추가 불가).', badge: '재정대장' },
                { role: 'crm_admin', label: '교적담당자 (CRM Admin)', desc: '성도 교적 관리, Zod 등록 폼, Excel 일괄 임포트 마법사 전담 접근 가능 (단, 모든 회계 데이터 차단 및 reports 진입 불가).', badge: '교인대장' },
                { role: 'staff', label: '일반사역자 (Staff)', desc: '성도 명부 조회 및 부분 검색만 허용. 성도 추가/수정/삭제 등 편집 제약 및 재정 정보 일체 접근 차단.', badge: '조회전용' }
              ].map((item) => {
                const isActive = currentRole === item.role;
                return (
                  <div
                    key={item.role}
                    onClick={() => handleRoleChange(item.role)}
                    className={`p-5 rounded-2xl border transition-all duration-300 flex flex-col justify-between gap-4 cursor-pointer hover:border-slate-700 ${
                      isActive 
                        ? 'border-amber-500 bg-amber-500/[0.02] shadow-xl shadow-amber-500/[0.02] scale-[1.02]' 
                        : 'border-slate-900 bg-slate-950/40'
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex justify-between items-center">
                        <span className={`px-2 py-0.5 rounded text-[8px] font-black border uppercase tracking-wider ${
                          isActive 
                            ? 'bg-amber-500/10 text-amber-400 border-amber-500/20' 
                            : 'bg-slate-900 text-slate-500 border-slate-800'
                        }`}>
                          {item.badge}
                        </span>
                        {isActive && <Check className="h-4 w-4 text-amber-500" />}
                      </div>
                      
                      <h4 className="text-xs font-bold text-slate-100">{item.label}</h4>
                      <p className="text-[10px] text-slate-500 leading-relaxed">{item.desc}</p>
                    </div>

                    <div className="pt-3 border-t border-slate-900/30 flex items-center justify-between text-[9px] font-bold">
                      <span className={isActive ? 'text-amber-500' : 'text-slate-650'}>
                        {isActive ? '현재 시뮬레이션 중' : '클릭하여 즉시 전환'}
                      </span>
                      <ChevronRight className={`h-3.5 w-3.5 ${isActive ? 'text-amber-500' : 'text-slate-650'}`} />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="p-4 rounded-xl border border-slate-900 bg-slate-950/40 text-[10.5px] text-slate-450 leading-relaxed flex items-start gap-2.5">
              <Shield className="h-4 w-4 text-slate-500 shrink-0 mt-0.5" />
              <span>
                💡 <strong>역할 시뮬레이션 작동 방식</strong>: 선택한 역할 권한은 `Simulated State`로 관리되며 전역 시스템 헤더에 전달됩니다. 역할을 변경하면 시스템이 해당 등급에 정의된 인가 레벨(Capabilities)을 인지하여 실시간 보안 마스킹과 접근 금지 레이어를 활성화합니다.
              </span>
            </div>
          </div>
        )}

        {/* 탭 3.5: 사역 분류 및 예산 관리 */}
        {activeTab === 'metadata' && (
          <div className="space-y-8">
            
            {/* 상단 안내 박스 */}
            {!isSuperAdmin && (
              <div className="p-4 rounded-xl border border-red-500/20 bg-red-500/5 text-xs text-red-400 font-medium leading-relaxed flex items-start gap-2.5">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>
                  💡 <strong>권한 제한 안내</strong>: 현재 <strong>최고관리자(Super Admin)</strong> 등급이 아닙니다. 계정과목의 추가/수정/삭제 및 사역 회기 예산안 설정을 수정하려면 상단 `행정 등급 시뮬레이터` 탭에서 **최고관리자**로 권한을 변경하신 뒤에 시도해 주세요.
                </span>
              </div>
            )}

            {/* 그리드 레이아웃: 예산 설정 및 계정과목 관리 */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              
              {/* 1. 예산 설정 카드 */}
              <div className="p-6 rounded-2xl border border-slate-900 bg-slate-950/20 backdrop-blur-md space-y-6">
                <div className="border-b border-slate-900 pb-4 flex justify-between items-center">
                  <div>
                    <h3 className="text-sm font-bold text-slate-200 flex items-center gap-2">
                      <Coins className="h-4 w-4 text-amber-500" />
                      📅 연간 사역 회기 예결산 예산안 설정
                    </h3>
                    <p className="text-[10px] text-slate-500 mt-1">
                      각 수입/지출 계정과목별 연간 행정 예산 한도를 직접 설정합니다. 대시보드와 리포트에 소진율이 실시간 반영됩니다.
                    </p>
                  </div>
                  {isSuperAdmin && (
                    <button
                      onClick={handleSaveBudgets}
                      className="px-4 py-2 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-500 hover:bg-amber-500/20 font-bold text-xs cursor-pointer transition shadow-md"
                    >
                      💾 예산안 저장
                    </button>
                  )}
                </div>

                <div className="max-h-[380px] overflow-y-auto space-y-3.5 pr-2">
                  {accounts.filter(a => a.type === 'revenue' || a.type === 'expense').map(acc => (
                    <div key={acc.id} className="flex items-center justify-between gap-4 p-3 rounded-xl bg-slate-900/30 border border-slate-900/80">
                      <div className="space-y-0.5">
                        <span className={`px-1.5 py-0.5 rounded text-[8px] font-bold border uppercase ${
                          acc.type === 'revenue' 
                            ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/25' 
                            : 'bg-red-500/10 text-red-400 border-red-500/25'
                        }`}>
                          {acc.type === 'revenue' ? '수입' : '지출'}
                        </span>
                        <span className="text-[10.5px] font-mono text-slate-500 ml-1.5">{acc.id}</span>
                        <strong className="text-xs font-bold text-slate-200 block mt-1">{acc.name}</strong>
                      </div>
                      
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 text-[10.5px] font-bold">₩</span>
                        <input
                          type="number"
                          value={budgetsState[acc.id] ?? 0}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            setBudgetsState(prev => ({ ...prev, [acc.id]: val }));
                          }}
                          className="w-44 pl-7 pr-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-right text-xs font-mono font-bold text-slate-100 focus:outline-none focus:ring-1 focus:ring-amber-500 disabled:opacity-40 transition"
                          disabled={!isSuperAdmin}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                {isSuperAdmin && (
                  <div className="pt-4 border-t border-slate-900 flex justify-end">
                    <button
                      onClick={handleSaveBudgets}
                      className="px-5 py-2.5 rounded-lg bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-bold transition text-xs shadow-lg shadow-amber-500/10 cursor-pointer"
                    >
                      💾 연간 예산안 일괄 저장하기
                    </button>
                  </div>
                )}
              </div>

              {/* 2. 계정과목 CRUD 카드 */}
              <div className="p-6 rounded-2xl border border-slate-900 bg-slate-950/20 backdrop-blur-md space-y-6">
                <div className="border-b border-slate-900 pb-4">
                  <h3 className="text-sm font-bold text-slate-200 flex items-center gap-2">
                    <CreditCard className="h-4 w-4 text-amber-500" />
                    🪙 수입/지출 계정과목 관리 (Chart of Accounts)
                  </h3>
                  <p className="text-[10px] text-slate-500 mt-1">
                    교회의 계정과목표 항목을 추가, 수정, 삭제합니다. 복식 전표와 헌금 대장에서 자동으로 연동 선택 가능해집니다.
                  </p>
                </div>

                {/* 계정과목 추가 폼 (최고관리자만 노출) */}
                {isSuperAdmin && (
                  <form onSubmit={handleAddAccount} className="p-4 rounded-xl border border-slate-900 bg-slate-950/40 space-y-4">
                    <span className="text-[9.5px] font-bold text-amber-500 uppercase tracking-wider block">🆕 신규 사역 계정과목 등록</span>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-[9px] font-bold text-slate-500 uppercase block mb-1">계정 코드</label>
                        <input
                          type="text"
                          value={newAccCode}
                          onChange={(e) => setNewAccCode(e.target.value)}
                          placeholder="예: 405"
                          className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs text-slate-100 placeholder-slate-650 focus:outline-none focus:ring-1 focus:ring-amber-500 transition"
                        />
                      </div>
                      <div>
                        <label className="text-[9px] font-bold text-slate-500 uppercase block mb-1">계정 과목명</label>
                        <input
                          type="text"
                          value={newAccName}
                          onChange={(e) => setNewAccName(e.target.value)}
                          placeholder="예: 건축헌금"
                          className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs text-slate-100 placeholder-slate-650 focus:outline-none focus:ring-1 focus:ring-amber-500 transition"
                        />
                      </div>
                      <div>
                        <label className="text-[9px] font-bold text-slate-500 uppercase block mb-1">계정 구분</label>
                        <select
                          value={newAccType}
                          onChange={(e) => {
                            const val = e.target.value as 'revenue' | 'expense';
                            setNewAccType(val);
                            setNewAccCategory(val === 'revenue' ? '일반헌금' : '예배/선교');
                          }}
                          className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs text-slate-200 cursor-pointer focus:outline-none focus:ring-1 focus:ring-amber-500 transition"
                        >
                          <option value="revenue">수입 (Revenue)</option>
                          <option value="expense">지출 (Expense)</option>
                        </select>
                      </div>
                      <div>
                        <label className="text-[9px] font-bold text-slate-500 uppercase block mb-1">대분류</label>
                        <select
                          value={newAccCategory}
                          onChange={(e) => setNewAccCategory(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs text-slate-200 cursor-pointer focus:outline-none focus:ring-1 focus:ring-amber-500 transition"
                        >
                          {newAccType === 'revenue' ? (
                            <>
                              <option value="일반헌금">일반헌금</option>
                              <option value="특별헌금">특별헌금</option>
                              <option value="절기헌금">절기헌금</option>
                            </>
                          ) : (
                            <>
                              <option value="예배/선교">예배/선교</option>
                              <option value="관리/운영">관리/운영</option>
                              <option value="교육/활동">교육/활동</option>
                              <option value="복지/구제">복지/구제</option>
                            </>
                          )}
                        </select>
                      </div>
                    </div>
                    <button
                      type="submit"
                      className="w-full py-2.5 rounded-lg bg-slate-900 border border-slate-800 hover:border-slate-700 text-slate-200 hover:text-slate-100 text-xs font-bold transition flex items-center justify-center gap-1.5 shadow-md cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" /> 새 계정과목 등록하기
                    </button>
                  </form>
                )}
                
                {/* 계정과목 목록 리스트 */}
                <div className="max-h-[220px] overflow-y-auto border border-slate-900 rounded-xl bg-slate-900/10 divide-y divide-slate-900/40 pr-1">
                  {accounts.filter(a => a.type === 'revenue' || a.type === 'expense').map(acc => (
                    <div key={acc.id} className="p-3 flex items-center justify-between text-xs hover:bg-slate-900/5 transition">
                      <div className="flex items-center gap-2 flex-1">
                        <span className={`px-1.5 py-0.5 rounded text-[8px] font-bold border uppercase shrink-0 ${
                          acc.type === 'revenue' 
                            ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' 
                            : 'bg-red-500/10 text-red-400 border-red-500/20'
                        }`}>
                          {acc.type === 'revenue' ? '수입' : '지출'}
                        </span>
                        
                        {acc.category && (
                          <span className="px-1.5 py-0.5 rounded text-[8px] font-bold border uppercase shrink-0 bg-slate-900 border-slate-800 text-slate-400">
                            {acc.category}
                          </span>
                        )}
                        
                        {editingAccId === acc.id ? (
                          <div className="flex flex-col sm:flex-row gap-2 items-center flex-1">
                            <input
                              type="text"
                              value={editingAccName}
                              onChange={(e) => setEditingAccName(e.target.value)}
                              className="px-2 py-1 rounded bg-slate-950 border border-slate-800 text-slate-100 text-xs font-bold focus:outline-none w-full sm:w-32"
                              autoFocus
                              placeholder="계정 과목명"
                            />
                            <select
                              value={editingAccCategory}
                              onChange={(e) => setEditingAccCategory(e.target.value)}
                              className="px-2 py-1 rounded bg-slate-950 border border-slate-800 text-slate-200 text-xs focus:outline-none w-full sm:w-32 cursor-pointer"
                            >
                              <option value="">-- 대분류 선택 --</option>
                              {acc.type === 'revenue' ? (
                                <>
                                  <option value="일반헌금">일반헌금</option>
                                  <option value="특별헌금">특별헌금</option>
                                  <option value="절기헌금">절기헌금</option>
                                </>
                              ) : acc.type === 'expense' ? (
                                <>
                                  <option value="예배/선교">예배/선교</option>
                                  <option value="관리/운영">관리/운영</option>
                                  <option value="교육/활동">교육/활동</option>
                                  <option value="복지/구제">복지/구제</option>
                                </>
                              ) : null}
                            </select>
                            <div className="flex gap-1">
                              <button
                                type="button"
                                onClick={() => handleUpdateAccount(acc.id, editingAccName, editingAccCategory)}
                                className="px-2 py-1 rounded bg-amber-500 text-slate-950 font-bold text-[10px] hover:bg-amber-400 transition"
                              >
                                저장
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingAccId(null)}
                                className="px-2 py-1 rounded bg-slate-900 border border-slate-800 text-slate-350 text-[10px] hover:text-slate-200 hover:bg-slate-800 transition"
                              >
                                취소
                              </button>
                            </div>
                          </div>
                        ) : (
                          <span 
                            onClick={() => {
                              if (isSuperAdmin) {
                                setEditingAccId(acc.id);
                                setEditingAccName(acc.name);
                                setEditingAccCategory(acc.category || '');
                              }
                            }}
                            className={`font-semibold text-slate-200 cursor-pointer ${isSuperAdmin ? 'hover:underline hover:text-amber-500' : ''}`}
                            title={isSuperAdmin ? "클릭하여 과목명 및 대분류 변경" : ""}
                          >
                            {acc.name} <span className="font-mono text-slate-500 text-[10px] ml-1.5">({acc.id})</span>
                          </span>
                        )}
                      </div>
 
                      {isSuperAdmin && (
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => {
                              setEditingAccId(acc.id);
                              setEditingAccName(acc.name);
                              setEditingAccCategory(acc.category || '');
                            }}
                            className="p-1 text-slate-500 hover:text-slate-350 transition cursor-pointer"
                            title="이름 및 대분류 수정"
                          >
                            <Edit2 className="h-3 w-3" />
                          </button>
                          <button
                            onClick={() => handleDeleteAccount(acc.id)}
                            className="p-1 text-red-555 hover:text-red-400 transition cursor-pointer"
                            title="계정과목 삭제"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* 3. 교적 분류 항목 관리 카드 (직분 / 직책) */}
            <div className="p-6 rounded-2xl border border-slate-900 bg-slate-950/20 backdrop-blur-md space-y-6">
              <div className="border-b border-slate-900 pb-4">
                <h3 className="text-sm font-bold text-slate-200 flex items-center gap-2">
                  <UserPlus className="h-4 w-4 text-amber-500" />
                  👥 교적부 분류 코드 항목 관리 (직분 및 직책 편집)
                </h3>
                <p className="text-[10px] text-slate-500 mt-1">
                  성도 교적 카드 등록 및 조회 시 사용되는 분류 코드(직분, 직책) 목록을 관리합니다.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                {/* 3.1 직분 설정 */}
                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <span className="text-xs font-bold text-slate-300">👥 활성 직분 목록 (Positions)</span>
                  </div>
                  
                  {isSuperAdmin && (
                    <form onSubmit={handleAddPosition} className="flex gap-2">
                      <input
                        type="text"
                        value={newPosition}
                        onChange={(e) => setNewPosition(e.target.value)}
                        placeholder="새 직분명 입력 (예: 안내집사)"
                        className="flex-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200 placeholder-slate-650 focus:outline-none focus:ring-1 focus:ring-amber-500"
                      />
                      <button
                        type="submit"
                        className="px-4 py-2 rounded-xl bg-slate-900 border border-slate-800 hover:border-slate-700 text-xs font-bold text-slate-200 transition cursor-pointer"
                      >
                        추가
                      </button>
                    </form>
                  )}

                  <div className="flex flex-wrap gap-2 p-4 rounded-xl border border-slate-900 bg-slate-900/10 min-h-[120px] max-h-[200px] overflow-y-auto">
                    {positions.map(pos => (
                      <span
                        key={pos}
                        className="px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-800 text-[10.5px] font-semibold text-slate-300 flex items-center gap-1.5 select-none hover:border-slate-700 transition"
                      >
                        {pos}
                        {isSuperAdmin && (
                          <button
                            type="button"
                            onClick={() => handleDeletePosition(pos)}
                            className="text-red-500 hover:text-red-400 transition cursor-pointer"
                            title="직분 삭제"
                          >
                            ✕
                          </button>
                        )}
                      </span>
                    ))}
                  </div>
                </div>

                {/* 3.2 직책 설정 */}
                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <span className="text-xs font-bold text-slate-300">🏢 사역 직책 목록 (Duties)</span>
                  </div>
                  
                  {isSuperAdmin && (
                    <form onSubmit={handleAddDuty} className="flex gap-2">
                      <input
                        type="text"
                        value={newDuty}
                        onChange={(e) => setNewDuty(e.target.value)}
                        placeholder="새 직책명 입력 (예: 재정부장)"
                        className="flex-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200 placeholder-slate-650 focus:outline-none focus:ring-1 focus:ring-amber-500"
                      />
                      <button
                        type="submit"
                        className="px-4 py-2 rounded-xl bg-slate-900 border border-slate-800 hover:border-slate-700 text-xs font-bold text-slate-200 transition cursor-pointer"
                      >
                        추가
                      </button>
                    </form>
                  )}

                  <div className="flex flex-wrap gap-2 p-4 rounded-xl border border-slate-900 bg-slate-900/10 min-h-[120px] max-h-[200px] overflow-y-auto">
                    {duties.map(duty => (
                      <span
                        key={duty}
                        className="px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-800 text-[10.5px] font-semibold text-slate-300 flex items-center gap-1.5 select-none hover:border-slate-700 transition"
                      >
                        {duty}
                        {isSuperAdmin && (
                          <button
                            type="button"
                            onClick={() => handleDeleteDuty(duty)}
                            className="text-red-500 hover:text-red-400 transition cursor-pointer"
                            title="직책 삭제"
                          >
                            ✕
                          </button>
                        )}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* 4. 교적부 사용자 정의 필드 설정 카드 (Custom Fields) */}
            <div className="p-6 rounded-2xl border border-slate-900 bg-slate-950/20 backdrop-blur-md space-y-6">
              <div className="border-b border-slate-900 pb-4">
                <h3 className="text-sm font-bold text-slate-200 flex items-center gap-2">
                  <UserPlus className="h-4 w-4 text-amber-500" />
                  ⚙️ 교적부 사용자 정의 필드 설정 (훈련과정, 전도 수 등)
                </h3>
                <p className="text-[10px] text-slate-500 mt-1">
                  교적부에 성별, 직분, 연락처 외에 새 필드를 추가하여 훈련 수료 여부나 행정 메모 등의 기록을 맞춤 관리합니다.
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* 왼쪽: 신규 필드 추가 폼 */}
                {isSuperAdmin && (
                  <div className="lg:col-span-1 p-4 rounded-xl border border-slate-900 bg-slate-950/40 space-y-4">
                    <span className="text-[9.5px] font-bold text-amber-500 uppercase tracking-wider block">🆕 신규 교적 필드 추가</span>
                    <form onSubmit={handleAddCustomField} className="space-y-3">
                      <div>
                        <label className="text-[9px] font-bold text-slate-500 uppercase block mb-1">필드명 (항목명)</label>
                        <input
                          type="text"
                          value={newFieldName}
                          onChange={(e) => setNewFieldName(e.target.value)}
                          placeholder="예: 훈련과정, 전도 수"
                          className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs text-slate-100 placeholder-slate-650 focus:outline-none focus:ring-1 focus:ring-amber-500 transition"
                        />
                      </div>
                      
                      <div>
                        <label className="text-[9px] font-bold text-slate-500 uppercase block mb-1">입력 타입</label>
                        <select
                          value={newFieldType}
                          onChange={(e) => setNewFieldType(e.target.value as any)}
                          className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs text-slate-200 cursor-pointer focus:outline-none focus:ring-1 focus:ring-amber-500 transition"
                        >
                          <option value="text">텍스트 (단답형)</option>
                          <option value="number">숫자 (정수)</option>
                          <option value="select">선택식 (드롭다운)</option>
                        </select>
                      </div>

                      {newFieldType === 'select' && (
                        <div>
                          <label className="text-[9px] font-bold text-slate-500 uppercase block mb-1">선택지 옵션 (쉼표로 구분)</label>
                          <input
                            type="text"
                            value={newFieldOptions}
                            onChange={(e) => setNewFieldOptions(e.target.value)}
                            placeholder="예: 새가족 교육, 제자훈련, 사역반"
                            className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs text-slate-100 placeholder-slate-650 focus:outline-none focus:ring-1 focus:ring-amber-500 transition"
                          />
                        </div>
                      )}

                      <button
                        type="submit"
                        className="w-full py-2.5 rounded-lg bg-slate-900 border border-slate-800 hover:border-slate-700 text-slate-200 hover:text-slate-100 text-xs font-bold transition flex items-center justify-center gap-1.5 shadow-md cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" /> 새 교적 필드 등록
                      </button>
                    </form>
                  </div>
                )}

                {/* 오른쪽: 필드 목록 및 수정 */}
                <div className={`space-y-4 ${isSuperAdmin ? 'lg:col-span-2' : 'lg:col-span-3'}`}>
                  <span className="text-xs font-bold text-slate-300 block">📋 활성화된 사용자 정의 필드</span>
                  
                  {customFields.length === 0 ? (
                    <div className="p-8 text-center border border-dashed border-slate-900 rounded-xl bg-slate-900/5 text-xs text-slate-500 font-semibold">
                      추가된 사용자 정의 필드가 없습니다.
                    </div>
                  ) : (
                    <div className="space-y-3.5">
                      {customFields.map((field) => (
                        <div key={field.id} className="p-4 rounded-xl border border-slate-900 bg-slate-900/20 hover:border-slate-850 transition flex flex-col md:flex-row md:items-center justify-between gap-4">
                          {editingFieldId === field.id ? (
                            /* 수정 모드 */
                            <div className="flex-1 space-y-3 text-left">
                              <div className="flex gap-2">
                                <input
                                  type="text"
                                  value={editingFieldName}
                                  onChange={(e) => setEditingFieldName(e.target.value)}
                                  className="flex-1 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-200 font-bold focus:outline-none"
                                  placeholder="항목명 수정"
                                />
                              </div>
                              {field.type === 'select' && (
                                <input
                                  type="text"
                                  value={editingFieldOptions}
                                  onChange={(e) => setEditingFieldOptions(e.target.value)}
                                  className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-200 focus:outline-none"
                                  placeholder="옵션 수정 (쉼표로 구분)"
                                />
                              )}
                              <div className="flex gap-2 justify-end">
                                <button
                                  type="button"
                                  onClick={() => setEditingFieldId(null)}
                                  className="px-2.5 py-1 text-[10.5px] rounded bg-slate-900 border border-slate-800 text-slate-400 hover:text-slate-200 transition cursor-pointer"
                                >
                                  취소
                                </button>
                                <button
                                  type="button"
                                  onClick={handleSaveEditCustomField}
                                  className="px-3 py-1 text-[10.5px] font-bold rounded bg-amber-500 text-slate-950 transition cursor-pointer"
                                >
                                  저장
                                </button>
                              </div>
                            </div>
                          ) : (
                            /* 조회 모드 */
                            <div className="space-y-1 text-left">
                              <div className="flex items-center gap-2">
                                <strong className="text-xs font-bold text-slate-200">{field.name}</strong>
                                <span className="px-1.5 py-0.5 rounded text-[8px] font-black uppercase bg-slate-900 border border-slate-800 text-slate-400">
                                  {field.type === 'text' ? '텍스트' : field.type === 'number' ? '숫자' : '선택식'}
                                </span>
                              </div>
                              {field.type === 'select' && field.options && (
                                <div className="text-[10px] text-slate-500 font-semibold flex flex-wrap gap-1 mt-1">
                                  <span>선택지:</span>
                                  {field.options.map((opt: string) => (
                                    <span key={opt} className="px-1 rounded bg-slate-950 border border-slate-900 text-slate-400">
                                      {opt}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                          )}

                          {isSuperAdmin && editingFieldId !== field.id && (
                            <div className="flex items-center gap-1 self-end md:self-center">
                              <button
                                type="button"
                                onClick={() => handleStartEditCustomField(field)}
                                className="p-1.5 text-slate-500 hover:text-slate-350 transition cursor-pointer"
                                title="수정"
                              >
                                <Edit2 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteCustomField(field.id)}
                                className="p-1.5 text-red-500 hover:text-red-400 transition cursor-pointer"
                                title="삭제"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
            
          </div>
        )}

        {/* 탭 4: 데이터 및 전산 초기화 */}
        {activeTab === 'database' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* 데모 데이터 관리 카드 */}
            <div className="p-6 rounded-2xl border border-slate-900 bg-slate-950/20 backdrop-blur-md space-y-6 flex flex-col justify-between">
              <div className="space-y-3">
                <div className="flex items-center gap-2 pb-3 border-b border-slate-900/60">
                  <Database className="h-5 w-5 text-amber-500" />
                  <h3 className="text-sm font-bold text-slate-200">🧹 시연용 데모 자료 관리 (Demo Database)</h3>
                </div>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  임직원 시연 및 기능 프리뷰를 위해 기본 탑재된 가상 시드 자료(김하늘 서리집사, 이빛나 성도 등 4인의 교인 정보 및 기본 헌금 대장과 복식 전표)를 원래 상태로 깨끗하게 복구합니다.
                </p>
                <div className="p-4 rounded-xl border border-amber-500/10 bg-amber-500/[0.01] text-[10.5px] text-amber-500/80 leading-relaxed space-y-1">
                  <span>💡 <strong>데모 자료 복구 대상:</strong></span>
                  <ul className="list-disc pl-4 space-y-0.5">
                    <li>성도 교적부 (초기 4인 복구)</li>
                    <li>헌금 수납 대장 (초기 4건 복구)</li>
                    <li>재정 복식 회계 전표 및 분개 라인 아이템 복구</li>
                  </ul>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-900 flex justify-end">
                <button
                  onClick={() => handleResetDb('demo')}
                  disabled={isResetting || !isSuperAdmin}
                  className="px-5 py-2.5 rounded-lg bg-slate-900 border border-slate-800 hover:border-slate-700 disabled:opacity-40 text-amber-500 hover:text-amber-400 font-bold text-xs flex items-center gap-1.5 transition cursor-pointer"
                >
                  <RefreshIcon className={`h-3.5 w-3.5 ${isResetting ? 'animate-spin' : ''}`} />
                  {isResetting ? '초기화 작업 중...' : '시연용 데모 자료 초기화 및 복구'}
                </button>
              </div>
            </div>

            {/* 실제 데이터 초기화 카드 */}
            <div className="p-6 rounded-2xl border border-red-950/40 bg-red-950/[0.01] backdrop-blur-md space-y-6 flex flex-col justify-between">
              <div className="space-y-3">
                <div className="flex items-center gap-2 pb-3 border-b border-red-950/40">
                  <AlertTriangle className="h-5 w-5 text-red-500 animate-pulse" />
                  <h3 className="text-sm font-bold text-red-450">⚠️ 실제 사역 및 재정 자료 전면 초기화 (Real Database Reset)</h3>
                </div>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  교회 개척 또는 새로운 연도 회기 구성을 위해 실제 사역/재정 데이터를 0(Clean Slate)으로 리셋합니다. 실제 성도 명부, 수납 헌금 대장 및 복식 회계 전표가 전면 삭제됩니다.
                </p>
                <div className="p-4 rounded-xl border border-red-500/20 bg-red-500/5 text-[10.5px] text-red-400 leading-relaxed space-y-1">
                  <strong>⚠️ 중대한 경고 및 안전장치 안내:</strong>
                  <ul className="list-disc pl-4 space-y-0.5">
                    <li>이 작업은 데이터를 영구 삭제하며 절대 복구할 수 없습니다.</li>
                    <li>최고관리자(Super Admin) 권한 등급을 가진 사역자만 실행할 수 있습니다.</li>
                    <li>실행 시 오작동을 막기 위해 입력창에 <span className="font-bold text-slate-200">"초기화 승인"</span>이라고 명확하게 직접 한글로 타이핑해 입력해야 최종 삭제가 승인됩니다.</li>
                  </ul>
                </div>
              </div>

              <div className="pt-4 border-t border-red-950/40 flex justify-end">
                <button
                  onClick={() => handleResetDb('real')}
                  disabled={isResetting || !isSuperAdmin}
                  className="px-5 py-2.5 rounded-lg bg-red-950/20 border border-red-900/30 hover:bg-red-900/30 text-red-400 hover:text-red-300 disabled:opacity-40 font-bold text-xs flex items-center gap-1.5 transition cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {isResetting ? '전산 초기화 중...' : '실제 사역/재정 자료 전면 초기화'}
                </button>
              </div>
            </div>

            {/* 사역 회기 및 기간별 데이터 일괄 삭제 카드 */}
            <div className="lg:col-span-2 p-6 rounded-2xl border border-amber-950/40 bg-amber-950/[0.01] backdrop-blur-md space-y-6">
              <div className="flex items-center gap-2 pb-3 border-b border-amber-950/40">
                <Database className="h-5 w-5 text-amber-500" />
                <h3 className="text-sm font-bold text-slate-200">📅 사역 회기 및 기간별 데이터 일괄 삭제 (Bulk Delete by Year / Date Range)</h3>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-start">
                <div className="md:col-span-2 space-y-3">
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    특정 회기 연도 또는 지정한 상세 날짜 범위의 헌금 수납 대장 및 회계 지출 전표 데이터를 일괄 삭제합니다. Excel 대량 업로드 중 누락이나 중복 기입 등 오류가 발생했을 때 전체 전산을 포맷하지 않고 특정 기간의 자료만 공백으로 깨끗하게 청소한 후 올바른 자료로 다시 기입할 수 있습니다.
                  </p>
                  <div className="p-4 rounded-xl border border-amber-500/10 bg-amber-500/[0.02] text-[10.5px] text-amber-400/90 leading-relaxed space-y-1">
                    <strong>⚠️ 회기/기간 삭제 범위 및 안전장치:</strong>
                    <ul className="list-disc pl-4 space-y-0.5 text-slate-350">
                      <li>선택 연도 또는 지정 날짜 범위 내에 포함된 모든 <span className="text-amber-400 font-semibold">헌금 내역(offerings)</span>이 삭제됩니다.</li>
                      <li>해당 날짜 범위 내에 포함된 모든 <span className="text-amber-400 font-semibold">지출/전표(finance_transactions)</span> 및 이에 연계된 <span className="text-amber-400 font-semibold">분개 라인(finance_line_items)</span>이 연쇄 삭제됩니다.</li>
                      <li><span className="text-emerald-400 font-semibold">교적부(members)</span>, <span className="text-emerald-400 font-semibold">행정 계정(system_users)</span>, <span className="text-emerald-400 font-semibold">계정과목 구성(accounts)</span> 등은 **삭제되지 않고 안전하게 유지**됩니다.</li>
                      <li>실행 권한은 <span className="font-semibold text-slate-200">최고관리자(Super Admin)</span>에게만 부여되며, 안전 승인 확인용 타이핑 검증을 요구합니다.</li>
                    </ul>
                  </div>
                </div>

                <div className="p-5 rounded-xl border border-slate-900 bg-slate-950/40 space-y-4">
                  {/* 삭제 방식 토글 */}
                  <div className="flex rounded-lg bg-slate-900 p-0.5 border border-slate-850">
                    <button
                      type="button"
                      onClick={() => setDeleteModeType('year')}
                      className={`flex-1 py-1.5 text-[10px] font-bold rounded-md transition cursor-pointer ${
                        deleteModeType === 'year'
                          ? 'bg-slate-800 text-amber-500 border border-slate-700/60 shadow-sm'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      회기별 삭제
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteModeType('range')}
                      className={`flex-1 py-1.5 text-[10px] font-bold rounded-md transition cursor-pointer ${
                        deleteModeType === 'range'
                          ? 'bg-slate-800 text-amber-500 border border-slate-700/60 shadow-sm'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      기간별 삭제
                    </button>
                  </div>

                  {deleteModeType === 'year' ? (
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-slate-400 block uppercase tracking-wider">대상 회기 연도 선택</label>
                      <select
                        value={selectedDeleteYear}
                        onChange={(e) => setSelectedDeleteYear(e.target.value)}
                        disabled={isDeletingYear || !isSuperAdmin}
                        className="w-full bg-slate-900 border border-slate-800 focus:border-slate-700 text-slate-200 rounded-lg py-2 px-3 text-xs outline-none transition cursor-pointer"
                      >
                        {Array.from({ length: 11 }, (_, i) => String(2021 + i)).map((yr) => (
                          <option key={yr} value={yr}>{yr}년도 사역 회기</option>
                        ))}
                      </select>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-slate-400 block uppercase tracking-wider">시작 날짜</label>
                        <input
                          type="date"
                          value={deleteStartDate}
                          onChange={(e) => setDeleteStartDate(e.target.value)}
                          disabled={isDeletingYear || !isSuperAdmin}
                          className="w-full bg-slate-900 border border-slate-800 focus:border-slate-700 text-slate-200 rounded-lg py-1.5 px-3 text-xs outline-none transition cursor-pointer"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-slate-400 block uppercase tracking-wider">종료 날짜</label>
                        <input
                          type="date"
                          value={deleteEndDate}
                          onChange={(e) => setDeleteEndDate(e.target.value)}
                          disabled={isDeletingYear || !isSuperAdmin}
                          className="w-full bg-slate-900 border border-slate-800 focus:border-slate-700 text-slate-200 rounded-lg py-1.5 px-3 text-xs outline-none transition cursor-pointer"
                        />
                      </div>
                    </div>
                  )}

                  <div className="pt-2">
                    <button
                      onClick={handleDeleteYearData}
                      disabled={isDeletingYear || !isSuperAdmin}
                      className="w-full py-2.5 rounded-lg bg-amber-950/20 border border-amber-900/30 hover:bg-amber-900/30 text-amber-400 hover:text-amber-300 disabled:opacity-40 font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
                    >
                      {isDeletingYear ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          <span>데이터 일괄 삭제 중...</span>
                        </>
                      ) : (
                        <>
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>
                            {deleteModeType === 'year' 
                              ? `${selectedDeleteYear}년도 데이터 일괄 삭제`
                              : '지정 기간 데이터 일괄 삭제'}
                          </span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}


      </main>

      {/* 행정 사용자 추가 모달 오버레이 */}
      {isAddUserOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div 
            onClick={() => setIsAddUserOpen(false)}
            className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm" 
          />
          
          <div className="relative w-full max-w-lg rounded-2xl border border-slate-850 bg-slate-950 p-6 md:p-8 shadow-2xl space-y-6">
            <div className="flex justify-between items-center border-b border-slate-900 pb-4">
              <div>
                <h3 className="text-base md:text-lg font-bold text-slate-100 flex items-center gap-2">
                  <span>⛪</span> 행정 접근 사용자 추가
                </h3>
                <span className="text-[10px] text-slate-400 block tracking-wider mt-0.5">
                  신규 사역자 또는 제직 성도에게 행정 전산망 접근 등급을 발급합니다.
                </span>
              </div>
              <button
                onClick={() => setIsAddUserOpen(false)}
                className="h-7 w-7 rounded-lg border border-slate-850 hover:border-slate-700 text-slate-500 hover:text-slate-300 transition flex items-center justify-center cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {userFormError && (
              <div className="p-3.5 rounded-xl border border-red-500/20 bg-red-500/5 text-xs text-red-400 font-semibold">
                ⚠️ {userFormError}
              </div>
            )}

            <form onSubmit={handleUserSubmit(onUserAddSubmit)} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                
                {/* 이름 */}
                <div>
                  <label htmlFor="name" className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                    사역자 이름 <span className="text-amber-500">*</span>
                  </label>
                  <input
                    id="name"
                    type="text"
                    className={`w-full px-4 py-2.5 rounded-lg bg-slate-900 border ${
                      userErrors.name ? 'border-red-500 focus:ring-red-500' : 'border-slate-800 focus:ring-amber-500'
                    } text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 transition text-sm`}
                    placeholder="홍길동"
                    {...registerUser('name')}
                  />
                  {userErrors.name && <p className="mt-1 text-xs text-red-500">{userErrors.name.message}</p>}
                </div>

                {/* 이메일 */}
                <div>
                  <label htmlFor="email" className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                    이메일 주소 <span className="text-amber-500">*</span>
                  </label>
                  <input
                    id="email"
                    type="email"
                    className={`w-full px-4 py-2.5 rounded-lg bg-slate-900 border ${
                      userErrors.email ? 'border-red-500 focus:ring-red-500' : 'border-slate-800 focus:ring-amber-500'
                    } text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 transition text-sm`}
                    placeholder="user@skylight.org"
                    {...registerUser('email')}
                  />
                  {userErrors.email && <p className="mt-1 text-xs text-red-500">{userErrors.email.message}</p>}
                </div>

                {/* 담당부서 */}
                <div>
                  <label htmlFor="department" className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                    담당 부서 <span className="text-amber-500">*</span>
                  </label>
                  <input
                    id="department"
                    type="text"
                    className={`w-full px-4 py-2.5 rounded-lg bg-slate-900 border ${
                      userErrors.department ? 'border-red-500 focus:ring-red-500' : 'border-slate-800 focus:ring-amber-500'
                    } text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 transition text-sm`}
                    placeholder="예: 교육부, 재정부, 사무처"
                    {...registerUser('department')}
                  />
                  {userErrors.department && <p className="mt-1 text-xs text-red-500">{userErrors.department.message}</p>}
                </div>

                {/* 권한 등급 */}
                <div>
                  <label htmlFor="role" className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                    행정 권한 등급 <span className="text-amber-500">*</span>
                  </label>
                  <select
                    id="role"
                    className="w-full px-4 py-2.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-500 text-sm cursor-pointer"
                    {...registerUser('role')}
                  >
                    <option value="super_admin">최고관리자 (Super Admin)</option>
                    <option value="finance_admin">재정부장 (Finance Admin)</option>
                    <option value="crm_admin">교적담당자 (CRM Admin)</option>
                    <option value="staff">일반사역자 (Staff)</option>
                  </select>
                  {userErrors.role && <p className="mt-1 text-xs text-red-500">{userErrors.role.message}</p>}
                </div>

              </div>

              {/* 액션 버튼 */}
              <div className="flex justify-end gap-3 pt-4 border-t border-slate-900">
                <button
                  type="button"
                  onClick={() => setIsAddUserOpen(false)}
                  className="px-5 py-2.5 rounded-lg border border-slate-800 text-slate-400 hover:text-slate-200 hover:bg-slate-900 focus:outline-none transition-all duration-200 font-medium text-sm cursor-pointer"
                >
                  취소
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-lg bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-bold focus:outline-none transition text-sm shadow-lg shadow-amber-500/10 cursor-pointer"
                >
                  권한 등급 등록
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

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
