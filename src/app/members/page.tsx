'use client';

import React, { useState } from 'react';
import MemberTable from '@/features/members/components/member-table';
import MemberForm from '@/features/members/components/member-form';
import { Member } from '@/features/members/types';
import { createMember, updateMember } from '@/features/members/actions/member-actions';
import { useQueryClient } from '@tanstack/react-query';

export default function MembersPage() {
  const queryClient = useQueryClient();
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<Member | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleEditClick = (member: Member) => {
    setEditingMember(member);
    setIsFormOpen(true);
  };

  const handleAddNewClick = () => {
    setEditingMember(null);
    setIsFormOpen(true);
  };

  const handleFormSubmit = async (values: any) => {
    setIsSubmitting(true);
    try {
      let result;
      if (editingMember) {
        result = await updateMember(editingMember.id, values);
      } else {
        result = await createMember(values);
      }

      if (result.success) {
        // Query 캐시 무효화 및 데이터 동적 리로딩 트리거
        queryClient.invalidateQueries({ queryKey: ['members'] });
        setIsFormOpen(false);
        setEditingMember(null);
        alert(editingMember ? '교인 정보가 수정되었습니다.' : '새 신자 교적이 성공적으로 등록되었습니다.');
        return { success: true };
      } else {
        alert(result.error || '저장 중 오류가 발생했습니다.');
        return { success: false, error: result.error };
      }
    } catch (err: any) {
      alert('서버 처리 오류가 발생했습니다: ' + err.message);
      return { success: false, error: err.message };
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex-1 w-full max-w-7xl mx-auto p-4 md:p-8 space-y-8">
      {/* 1. 네비게이션 헤더 */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-900 pb-6">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-500 uppercase tracking-wider mb-2">
            <span>🏛️</span> 하늘빛교회 ERP <span>&gt;</span> 교적본부
          </div>
          <h1 className="text-3xl font-extrabold text-slate-100 tracking-tight flex items-center gap-2">
            교인 명부 및 교적 관리
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            등록된 성도들의 직분, 상태 및 기부금 발급 고유번호를 조회하고 교적 상태를 실시간 편집합니다.
          </p>
        </div>
      </div>

      {/* 2. 교인 정보 테이블 격자 */}
      <MemberTable onEdit={handleEditClick} onAddNew={handleAddNewClick} />

      {/* 3. 모달 레이어 다이얼로그 (새 신자 등록 / 교인 수정) */}
      {isFormOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          {/* 어두운 배경 오버레이 */}
          <div 
            className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm cursor-pointer" 
            onClick={() => setIsFormOpen(false)}
          />
          
          {/* 모달 윈도우 */}
          <div className="relative w-full max-w-2xl rounded-2xl border border-slate-800 bg-slate-950 p-6 md:p-8 shadow-2xl shadow-slate-950/50 max-h-[90vh] overflow-y-auto">
            {/* 모달 헤더 */}
            <div className="flex items-center justify-between border-b border-slate-900 pb-4 mb-6">
              <h2 className="text-xl font-bold text-slate-100 flex items-center gap-2">
                <span>{editingMember ? '✏️' : '👤'}</span>
                {editingMember ? `${editingMember.name} 성도 교적 정보 수정` : '신규 새 신자 교적 등록'}
              </h2>
              <button 
                onClick={() => setIsFormOpen(false)}
                className="text-slate-500 hover:text-slate-300 focus:outline-none transition-colors"
              >
                ✕
              </button>
            </div>

            {/* 교인 입력 폼 */}
            <MemberForm 
              initialData={editingMember} 
              onSubmit={handleFormSubmit} 
              onCancel={() => setIsFormOpen(false)}
              isLoading={isSubmitting}
            />
          </div>
        </div>
      )}
    </div>
  );
}
