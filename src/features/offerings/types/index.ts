export interface Offering {
  id: string;
  member_id: string | null; // 무명 헌금은 NULL 허용
  offering_date: string;
  account_id: string; // finance_accounts 계정과목 ID (예: 십일조, 주일헌금 등)
  amount: number;
  transaction_id: string | null; // 복식부기 연동 전표 ID
  is_anonymous: boolean;
  memo: string | null;
  created_at: string;
  updated_at: string;
}

export interface OfferingWithDetails extends Offering {
  member_name?: string;     // 조인 필드: 성도 실명
  member_position?: string; // 조인 필드: 성도 직분
  account_name?: string;    // 조인 필드: 헌금 종류명 (주일헌금, 십일조 등)
  account_code?: string;    // 조인 필드: 계정과목 코드
}

export type OfferingInsert = Omit<Offering, 'id' | 'transaction_id' | 'created_at' | 'updated_at'>;
export type OfferingUpdate = Partial<OfferingInsert>;
