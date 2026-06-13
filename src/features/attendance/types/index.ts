export interface AttendanceRecord {
  id: string;
  member_id: string;
  event_date: string;
  event_type: string; // 주일예배, 주일학교, 청년회, 수요예배 등
  status: 'ATTEND' | 'ABSENT' | 'LATE';
  recorder_id: string | null;
  memo: string | null;
  created_at: string;
  updated_at: string;
}

export interface MemberAttendanceState {
  memberId: string;
  memberName: string;
  position: string;
  status: 'ATTEND' | 'ABSENT' | 'LATE';
  memo: string;
  recordId?: string; // 기존 레코드가 있는 경우 매핑
}

export interface AttendanceBulkSaveItem {
  id?: string;
  member_id: string;
  event_date: string;
  event_type: string;
  status: 'ATTEND' | 'ABSENT' | 'LATE';
  memo?: string | null;
}
