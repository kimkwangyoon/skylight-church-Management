export interface Visitation {
  id: string;
  member_id: string;
  visit_date: string;
  visit_type: '정기심방' | '병환심방' | '위로심방' | '개업심방' | '감사심방' | '기타심방';
  visitors: string;
  bible_verse?: string | null;
  prayer_requests?: string | null;
  visit_summary: string;
  created_at: string;
  updated_at: string;
  
  // 성도 조인 정보
  member_name?: string;
  member_position?: string;
}
