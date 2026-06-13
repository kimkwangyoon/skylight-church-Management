export interface Member {
  id: string;
  name: string;
  birthdate: string | null;
  phone: string | null;
  address: string | null;
  position: string; // 목사, 장로, 권사, 안수집사, 집사, 서리집사, 성도 등
  role: string;     // 최고관리자, 담임목사, 교역자, 재정부, 부서리더, 일반교인
  donation_receipt_no: string | null; // 기부금영수증 고유 영수 번호
  status: string;   // 활동, 휴면, 이명
  registered_at: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export type MemberInsert = Omit<Member, 'id' | 'created_at' | 'updated_at' | 'deleted_at'>;
export type MemberUpdate = Partial<MemberInsert>;
