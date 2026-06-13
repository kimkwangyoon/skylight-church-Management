import fs from 'fs';
import path from 'path';
import { randomUUID } from 'crypto';

// 가상 DB JSON 파일 경로
const MOCK_DB_PATH = path.join(process.cwd(), 'src/lib/supabase/mock-data-store.json');

// 교회 복식부기 전용 표준 계정과목 트리 시드 데이터
const DEFAULT_ACCOUNTS = [
  { id: 'a0000000-0000-0000-0000-000000000001', code: '1000', name: '자산 (Assets)', type: 'Asset', parent_id: null, is_group: true, budget_amount: 0 },
  { id: 'a0000000-0000-0000-0000-000000000002', code: '2000', name: '부채 (Liabilities)', type: 'Liability', parent_id: null, is_group: true, budget_amount: 0 },
  { id: 'a0000000-0000-0000-0000-000000000003', code: '3000', name: '자본 (Equity)', type: 'Equity', parent_id: null, is_group: true, budget_amount: 0 },
  { id: 'a0000000-0000-0000-0000-000000000004', code: '4000', name: '수입 (Revenue)', type: 'Revenue', parent_id: null, is_group: true, budget_amount: 0 },
  { id: 'a0000000-0000-0000-0000-000000000005', code: '5000', name: '지출 (Expense)', type: 'Expense', parent_id: null, is_group: true, budget_amount: 0 },
  
  // 자산 하위 계정과목
  { id: 'a0000000-0000-0000-0000-000000000006', code: '1001', name: '현금 (Cash)', type: 'Asset', parent_id: 'a0000000-0000-0000-0000-000000000001', is_group: false, budget_amount: 0 },
  { id: 'a0000000-0000-0000-0000-000000000007', code: '1002', name: '보통예금 (Bank Deposit)', type: 'Asset', parent_id: 'a0000000-0000-0000-0000-000000000001', is_group: false, budget_amount: 0 },
  
  // 수입 하위 계정과목 (헌금)
  { id: 'a0000000-0000-0000-0000-000000000008', code: '4001', name: '십일조 헌금 (Tithing)', type: 'Revenue', parent_id: 'a0000000-0000-0000-0000-000000000004', is_group: false, budget_amount: 0 },
  { id: 'a0000000-0000-0000-0000-000000000009', code: '4002', name: '주일 감사 헌금 (Sunday Offering)', type: 'Revenue', parent_id: 'a0000000-0000-0000-0000-000000000004', is_group: false, budget_amount: 0 },
  { id: 'a0000000-0000-0000-0000-000000000010', code: '4003', name: '절기 감사 헌금 (Thanksgiving)', type: 'Revenue', parent_id: 'a0000000-0000-0000-0000-000000000004', is_group: false, budget_amount: 0 },
  { id: 'a0000000-0000-0000-0000-000000000011', code: '4004', name: '목적 및 특별 헌금 (Special)', type: 'Revenue', parent_id: 'a0000000-0000-0000-0000-000000000004', is_group: false, budget_amount: 0 },
  
  // 지출 하위 계정과목 (부서 예산) - 예산 집행률 분석 대응용
  { id: 'a0000000-0000-0000-0000-000000000012', code: '5001', name: '예배 선교비 (Worship & Mission)', type: 'Expense', parent_id: 'a0000000-0000-0000-0000-000000000005', is_group: false, budget_amount: 50000000 },
  { id: 'a0000000-0000-0000-0000-000000000013', code: '5002', name: '교육부 활동비 (Education)', type: 'Expense', parent_id: 'a0000000-0000-0000-0000-000000000005', is_group: false, budget_amount: 30000000 },
  { id: 'a0000000-0000-0000-0000-000000000014', code: '5003', name: '교회 관리 운영비 (Administration)', type: 'Expense', parent_id: 'a0000000-0000-0000-0000-000000000005', is_group: false, budget_amount: 40000000 },
  { id: 'a0000000-0000-0000-0000-000000000015', code: '5004', name: '사회 복지 구제비 (Social Welfare)', type: 'Expense', parent_id: 'a0000000-0000-0000-0000-000000000005', is_group: false, budget_amount: 20000000 },
  { id: 'a0000000-0000-0000-0000-000000000016', code: '5005', name: '기타 잡지출 (Others)', type: 'Expense', parent_id: 'a0000000-0000-0000-0000-000000000005', is_group: false, budget_amount: 5000000 }
];

// 가족 그룹 결속을 위한 UUID
const FAMILY_KIM = 'f1000000-0000-0000-0000-000000000001';

// 초기 디폴트 성도 시드 데이터 (세례구분, 소속구역, 봉사부서, 가족관계 확장 필드 완벽 반영)
const DEFAULT_MEMBERS = [
  { id: 'm1111111-1111-1111-1111-111111111111', name: '김하늘', birthdate: '1985-05-15', phone: '010-1234-5678', address: '서울시 마포구 독막로 12', position: '서리집사', role: '부서리더', donation_receipt_no: 'HB-2026-0001', status: '활동', registered_at: '2026-01-10T00:00:00.000Z', created_at: '2026-01-10T00:00:00.000Z', updated_at: '2026-01-10T00:00:00.000Z', deleted_at: null, baptism_status: '세례', baptism_date: '2010-04-05', district: '마포 3구역', ministry_dept: '구제봉사부', family_id: FAMILY_KIM, family_relation: '부' },
  { id: 'm2222222-2222-2222-2222-222222222222', name: '이빛나', birthdate: '1990-09-20', phone: '010-9876-5432', address: '서울시 서대문구 연세로 50', position: '성도', role: '일반교인', donation_receipt_no: 'HB-2026-0002', status: '활동', registered_at: '2026-02-15T00:00:00.000Z', created_at: '2026-02-15T00:00:00.000Z', updated_at: '2026-02-15T00:00:00.000Z', deleted_at: null, baptism_status: '세례', baptism_date: '2015-12-25', district: '신촌 1구역', ministry_dept: '할렐루야 찬양대', family_id: FAMILY_KIM, family_relation: '배우자' },
  { id: 'm3333333-3333-3333-3333-333333333333', name: '박사랑', birthdate: '1970-01-01', phone: '010-5555-5555', address: '서울시 은평구 은평로 100', position: '권사', role: '재정부', donation_receipt_no: 'HB-2026-0003', status: '활동', registered_at: '2025-12-01T00:00:00.000Z', created_at: '2025-12-01T00:00:00.000Z', updated_at: '2025-12-01T00:00:00.000Z', deleted_at: null, baptism_status: '입교', baptism_date: '1992-05-03', district: '은평 2구역', ministry_dept: '재정부', family_id: null, family_relation: null },
  { id: 'm4444444-4444-4444-4444-444444444444', name: '최믿음', birthdate: '1965-12-25', phone: '010-7777-7777', address: '서울시 용산구 이태원로 20', position: '장로', role: '최고관리자', donation_receipt_no: 'HB-2026-0004', status: '활동', registered_at: '2025-05-20T00:00:00.000Z', created_at: '2025-05-20T00:00:00.000Z', updated_at: '2025-05-20T00:00:00.000Z', deleted_at: null, baptism_status: '세례', baptism_date: '1988-10-15', district: '용산 1구역', ministry_dept: '당회', family_id: null, family_relation: null }
];

// 초기 디폴트 심방 기록 시드 데이터 (상담분야 태그 완벽 연동)
const DEFAULT_VISITATIONS = [
  { id: 'v1111111-1111-1111-1111-111111111111', member_id: 'm1111111-1111-1111-1111-111111111111', visit_date: '2026-05-10', visit_type: '정기심방', visitors: '최믿음 장로, 박사랑 권사', bible_verse: '시편 23편 1-6절', prayer_requests: '자녀들의 학업과 직장 생활의 안정, 가족 건강', visit_summary: '가정에 평안이 넘치고 있으며 집사님 부부 모두 신앙적으로 건강하게 성장하고 있습니다. 구제부 사역에도 적극적으로 헌신하여 격려하고 기도했습니다.', created_at: '2026-05-10T10:00:00.000Z', updated_at: '2026-05-10T10:00:00.000Z', consultation_tags: '가족,신앙,봉사' }
];

// 초기 디폴트 심방 예약 스케줄 시드 데이터 (visitation_schedules 신설 및 초기 시드 연동)
const DEFAULT_VISITATION_SCHEDULES = [
  { id: 'vs111111-1111-1111-1111-111111111111', member_id: 'm2222222-2222-2222-2222-222222222222', scheduled_date: '2026-06-05T14:00:00.000Z', visit_type: '정기심방', visitors: '최믿음 장로, 김하늘 집사', location: '가정', status: '대기', memo: '새로운 찬양대 봉사 격려 및 신앙 대화', created_at: '2026-05-29T00:00:00.000Z', updated_at: '2026-05-29T00:00:00.000Z' }
];

// 초기 디폴트 헌금 시드 데이터
const DEFAULT_OFFERINGS = [
  { id: 'o1111111-1111-1111-1111-111111111111', member_id: 'm1111111-1111-1111-1111-111111111111', offering_date: '2026-05-24', account_id: 'a0000000-0000-0000-0000-000000000008', amount: 300000, is_anonymous: false, memo: '5월 십일조', transaction_id: 't1111111-1111-1111-1111-111111111111', created_at: '2026-05-24T12:00:00.000Z', updated_at: '2026-05-24T12:00:00.000Z' },
  { id: 'o2222222-2222-2222-2222-222222222222', member_id: 'm2222222-2222-2222-2222-222222222222', offering_date: '2026-05-24', account_id: 'a0000000-0000-0000-0000-000000000009', amount: 50000, is_anonymous: false, memo: '주일 감사', transaction_id: 't2222222-2222-2222-2222-222222222222', created_at: '2026-05-24T12:00:00.000Z', updated_at: '2026-05-24T12:00:00.000Z' }
];

// 초기 디폴트 복식부기 전표 시드 데이터
const DEFAULT_FINANCE_TRANSACTIONS = [
  { id: 't1111111-1111-1111-1111-111111111111', transaction_date: '2026-05-24', description: '[헌금 수납] 김하늘 (십일조 헌금)', is_closed: false, created_at: '2026-05-24T12:00:00.000Z', updated_at: '2026-05-24T12:00:00.000Z' },
  { id: 't2222222-2222-2222-2222-222222222222', transaction_date: '2026-05-24', description: '[헌금 수납] 이빛나 (주일 감사 헌금)', is_closed: false, created_at: '2026-05-24T12:00:00.000Z', updated_at: '2026-05-24T12:00:00.000Z' }
];

// 초기 디폴트 분개 상세내역 시드 데이터 (payment_method 완벽 연동)
const DEFAULT_FINANCE_TRANSACTION_ITEMS = [
  // 김하늘 십일조 30만원 (차변: 현금, 대변: 십일조)
  { id: 'i1111111-1111-1111-1111-111111111111', transaction_id: 't1111111-1111-1111-1111-111111111111', account_id: 'a0000000-0000-0000-0000-000000000006', entry_type: 'DEBIT', amount: 300000, memo: '헌금 수납 차변 계상', created_at: '2026-05-24T12:00:00.000Z', payment_method: '현금' },
  { id: 'i2222222-2222-2222-2222-222222222222', transaction_id: 't1111111-1111-1111-1111-111111111111', account_id: 'a0000000-0000-0000-0000-000000000008', entry_type: 'CREDIT', amount: 300000, memo: '헌금 수납 대변 계상', created_at: '2026-05-24T12:00:00.000Z', payment_method: '현금' },
  
  // 이빛나 주일 감사 5만원 (차변: 현금, 대변: 주일감사)
  { id: 'i3333333-3333-3333-3333-333333333333', transaction_id: 't2222222-2222-2222-2222-222222222222', account_id: 'a0000000-0000-0000-0000-000000000006', entry_type: 'DEBIT', amount: 50000, memo: '헌금 수납 차변 계상', created_at: '2026-05-24T12:00:00.000Z', payment_method: '현금' },
  { id: 'i4444444-4444-4444-4444-444444444444', transaction_id: 't2222222-2222-2222-2222-222222222222', account_id: 'a0000000-0000-0000-0000-000000000009', entry_type: 'CREDIT', amount: 50000, memo: '헌금 수납 대변 계상', created_at: '2026-05-24T12:00:00.000Z', payment_method: '현금' }
];

// 초기 디폴트 예배 출석 시드 데이터
const DEFAULT_ATTENDANCE = [
  { id: 'at111111-1111-1111-1111-111111111111', member_id: 'm1111111-1111-1111-1111-111111111111', event_date: '2026-05-24', event_type: '주일예배', status: 'ATTEND', recorder_id: 'm4444444-4444-4444-4444-444444444444', memo: '정상 참석', created_at: '2026-05-24T09:00:00.000Z', updated_at: '2026-05-24T09:00:00.000Z' },
  { id: 'at222222-2222-2222-2222-222222222222', member_id: 'm2222222-2222-2222-2222-222222222222', event_date: '2026-05-24', event_type: '주일예배', status: 'ATTEND', recorder_id: 'm4444444-4444-4444-4444-444444444444', memo: '정상 참석', created_at: '2026-05-24T09:00:00.000Z', updated_at: '2026-05-24T09:00:00.000Z' },
  { id: 'at333333-3333-3333-3333-333333333333', member_id: 'm3333333-3333-3333-3333-333333333333', event_date: '2026-05-24', event_type: '주일예배', status: 'ATTEND', recorder_id: 'm4444444-4444-4444-4444-444444444444', memo: '정상 참석', created_at: '2026-05-24T09:00:00.000Z', updated_at: '2026-05-24T09:00:00.000Z' }
];

export function readDb() {
  if (!fs.existsSync(MOCK_DB_PATH)) {
    const initialDb = {
      members: DEFAULT_MEMBERS,
      finance_accounts: DEFAULT_ACCOUNTS,
      visitations: DEFAULT_VISITATIONS,
      visitation_schedules: DEFAULT_VISITATION_SCHEDULES,
      offerings: DEFAULT_OFFERINGS,
      finance_transactions: DEFAULT_FINANCE_TRANSACTIONS,
      finance_transaction_items: DEFAULT_FINANCE_TRANSACTION_ITEMS,
      attendance: DEFAULT_ATTENDANCE
    };
    fs.mkdirSync(path.dirname(MOCK_DB_PATH), { recursive: true });
    fs.writeFileSync(MOCK_DB_PATH, JSON.stringify(initialDb, null, 2), 'utf-8');
    return initialDb;
  }
  try {
    const content = fs.readFileSync(MOCK_DB_PATH, 'utf-8');
    return JSON.parse(content);
  } catch (e) {
    console.error("⚠️ Failed to read mock data-store json. Returning default seed.", e);
    return {
      members: DEFAULT_MEMBERS,
      finance_accounts: DEFAULT_ACCOUNTS,
      visitations: DEFAULT_VISITATIONS,
      visitation_schedules: DEFAULT_VISITATION_SCHEDULES,
      offerings: DEFAULT_OFFERINGS,
      finance_transactions: DEFAULT_FINANCE_TRANSACTIONS,
      finance_transaction_items: DEFAULT_FINANCE_TRANSACTION_ITEMS,
      attendance: DEFAULT_ATTENDANCE
    };
  }
}

export function writeDb(data: any) {
  try {
    fs.writeFileSync(MOCK_DB_PATH, JSON.stringify(data, null, 2), 'utf-8');
  } catch (e) {
    console.error("⚠️ Failed to write mock db json to disk.", e);
  }
}

export class MockSupabaseBuilder {
  private tableName: string;
  private op: 'select' | 'insert' | 'update' | 'delete' = 'select';
  private filters: Array<{ field: string; op: string; value: any }> = [];
  private orderField: string = '';
  private orderAsc: boolean = true;
  private rangeStart: number = 0;
  private rangeEnd: number = -1;
  private payload: any = null;
  private isSingle: boolean = false;
  private isMaybeSingle: boolean = false;

  constructor(tableName: string) {
    this.tableName = tableName;
  }

  select(columns: string = '*', options?: { count?: string }) {
    this.op = 'select';
    return this;
  }

  insert(values: any | any[]) {
    this.op = 'insert';
    this.payload = values;
    return this;
  }

  update(values: any) {
    this.op = 'update';
    this.payload = values;
    return this;
  }

  delete() {
    this.op = 'delete';
    return this;
  }

  eq(field: string, value: any) {
    this.filters.push({ field, op: 'eq', value });
    return this;
  }

  neq(field: string, value: any) {
    this.filters.push({ field, op: 'neq', value });
    return this;
  }

  ilike(field: string, value: string) {
    this.filters.push({ field, op: 'ilike', value });
    return this;
  }

  is(field: string, value: any) {
    this.filters.push({ field, op: 'is', value });
    return this;
  }

  in(field: string, values: any[]) {
    this.filters.push({ field, op: 'in', value: values });
    return this;
  }

  gte(field: string, value: any) {
    this.filters.push({ field, op: 'gte', value });
    return this;
  }

  lte(field: string, value: any) {
    this.filters.push({ field, op: 'lte', value });
    return this;
  }

  order(field: string, options?: { ascending?: boolean }) {
    this.orderField = field;
    this.orderAsc = options?.ascending !== false;
    return this;
  }

  range(from: number, to: number) {
    this.rangeStart = from;
    this.rangeEnd = to;
    return this;
  }

  single() {
    this.isSingle = true;
    return this;
  }

  maybeSingle() {
    this.isMaybeSingle = true;
    return this;
  }

  // await 처리를 위한 then 메서드 (PromiseLike 구현)
  async then(resolve: any, reject?: any) {
    try {
      const res = await this.execute();
      return resolve(res);
    } catch (err) {
      if (reject) return reject(err);
      throw err;
    }
  }

  private async execute() {
    const db = readDb() as any;
    let dataList = db[this.tableName] || [];

    if (this.op === 'select') {
      // 필터 적용
      for (const filter of this.filters) {
        dataList = dataList.filter((item: any) => {
          const val = item[filter.field];
          
          if (filter.op === 'eq') {
            return val === filter.value;
          }
          if (filter.op === 'neq') {
            return val !== filter.value;
          }
          if (filter.op === 'is') {
            return val === filter.value;
          }
          if (filter.op === 'in') {
            return Array.isArray(filter.value) && filter.value.includes(val);
          }
          if (filter.op === 'gte') {
            return val >= filter.value;
          }
          if (filter.op === 'lte') {
            return val <= filter.value;
          }
          if (filter.op === 'ilike') {
            if (typeof val !== 'string') return false;
            const searchPattern = filter.value.replace(/%/g, '').toLowerCase();
            return val.toLowerCase().includes(searchPattern);
          }
          return true;
        });
      }

      // 정렬 적용
      if (this.orderField) {
        dataList.sort((a: any, b: any) => {
          const valA = a[this.orderField];
          const valB = b[this.orderField];
          if (valA === null || valA === undefined) return 1;
          if (valB === null || valB === undefined) return -1;
          if (valA < valB) return this.orderAsc ? -1 : 1;
          if (valA > valB) return this.orderAsc ? 1 : -1;
          return 0;
        });
      }

      const totalCount = dataList.length;

      // 범위(range) 적용
      if (this.rangeEnd !== -1) {
        dataList = dataList.slice(this.rangeStart, this.rangeEnd + 1);
      }

      // =====================================================================
      // [조인 에뮬레이터 - Next.js/Supabase SSR Multi-table Join 지원]
      // =====================================================================
      if (this.tableName === 'visitations') {
        dataList = dataList.map((v: any) => {
          const member = db.members.find((m: any) => m.id === v.member_id);
          return {
            ...v,
            member: member ? { name: member.name, position: member.position } : null
          };
        });
      }

      if (this.tableName === 'visitation_schedules') {
        dataList = dataList.map((vs: any) => {
          const member = db.members.find((m: any) => m.id === vs.member_id);
          return {
            ...vs,
            member: member ? { name: member.name, position: member.position } : null
          };
        });
      }

      if (this.tableName === 'offerings') {
        dataList = dataList.map((o: any) => {
          const member = db.members.find((m: any) => m.id === o.member_id);
          const account = db.finance_accounts.find((a: any) => a.id === o.account_id);
          return {
            ...o,
            member: member ? { name: member.name, position: member.position } : null,
            account: account ? { name: account.name, code: account.code } : null
          };
        });
      }

      if (this.tableName === 'finance_transactions') {
        dataList = dataList.map((tx: any) => {
          const items = (db.finance_transaction_items || [])
            .filter((item: any) => item.transaction_id === tx.id)
            .map((item: any) => {
              const account = db.finance_accounts.find((a: any) => a.id === item.account_id);
              return {
                ...item,
                account: account ? { name: account.name, code: account.code, type: account.type } : null
              };
            });
          return {
            ...tx,
            items
          };
        });
      }
      // =====================================================================

      if (this.isSingle) {
        if (dataList.length === 0) {
          return { data: null, error: { message: 'JSON DB: Row not found', code: 'PGRST116' }, count: totalCount };
        }
        return { data: dataList[0], error: null, count: totalCount };
      }
      
      if (this.isMaybeSingle) {
        return { data: dataList[0] || null, error: null, count: totalCount };
      }

      return { data: dataList, error: null, count: totalCount };
    }

    if (this.op === 'insert') {
      const isArray = Array.isArray(this.payload);
      const toInsert = isArray ? this.payload : [this.payload];
      
      const newRecords = toInsert.map((item: any) => {
        // =====================================================================
        // [예산 초과 집행 경고 감지 - 재정 예산 고도화 규칙]
        // =====================================================================
        if (this.tableName === 'finance_transaction_items') {
          const account = db.finance_accounts.find((a: any) => a.id === item.account_id);
          if (account && account.type === 'Expense' && Number(account.budget_amount) > 0) {
            const currentExpenses = (db.finance_transaction_items || [])
              .filter((i: any) => i.account_id === account.id && i.entry_type === 'DEBIT')
              .reduce((sum: number, i: any) => sum + Number(i.amount), 0);
            
            const nextTotal = currentExpenses + Number(item.amount);
            if (nextTotal > Number(account.budget_amount)) {
              console.warn(`🚨 [예산 초과 경고] 계정 [${account.name}(${account.code})]의 집행 금액(₩${nextTotal.toLocaleString()})이 연간 예산(₩${Number(account.budget_amount).toLocaleString()})을 초과했습니다!`);
            }
          }
        }
        // =====================================================================

        const record = {
          id: item.id || randomUUID(),
          ...item,
          created_at: item.created_at || new Date().toISOString(),
          updated_at: item.updated_at || new Date().toISOString()
        };

        // 헌금 삽입 시 복식부기 전표 자동 생성 트리거 (PostgreSQL DB Trigger 모사)
        if (this.tableName === 'offerings') {
          const cashAccount = db.finance_accounts.find((a: any) => a.code === '1001'); // 현금
          if (cashAccount) {
            let donorName = '무명헌금자';
            if (!record.is_anonymous && record.member_id) {
              const member = db.members.find((m: any) => m.id === record.member_id);
              if (member) donorName = member.name;
            }
            
            const offeringAccount = db.finance_accounts.find((a: any) => a.id === record.account_id);
            const accountName = offeringAccount ? offeringAccount.name : '헌금';

            const txId = randomUUID();
            
            // 1. 마스터 전표 레코드 자동 추가
            const txRecord = {
              id: txId,
              transaction_date: record.offering_date,
              description: `[헌금 수납] ${donorName} (${accountName})`,
              is_closed: false,
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString()
            };
            db.finance_transactions.push(txRecord);

            // 2. 차변(DEBIT) 기입: 자산(현금)의 증가
            const debitItem = {
              id: randomUUID(),
              transaction_id: txId,
              account_id: cashAccount.id,
              entry_type: 'DEBIT',
              amount: Number(record.amount),
              memo: '헌금 수납 차변 계상',
              created_at: new Date().toISOString(),
              payment_method: '현금'
            };
            db.finance_transaction_items.push(debitItem);

            // 3. 대변(CREDIT) 기입: 수입(해당 헌금 과목)의 발생
            const creditItem = {
              id: randomUUID(),
              transaction_id: txId,
              account_id: record.account_id,
              entry_type: 'CREDIT',
              amount: Number(record.amount),
              memo: '헌금 수납 대변 계상',
              created_at: new Date().toISOString(),
              payment_method: '현금'
            };
            db.finance_transaction_items.push(creditItem);

            // 4. 헌금 원장에 전표 ID 맵핑
            record.transaction_id = txId;
          }
        }

        return record;
      });

      db[this.tableName] = [...db[this.tableName], ...newRecords];
      writeDb(db);

      const responseData = isArray ? newRecords : newRecords[0];
      return { data: responseData, error: null };
    }

    if (this.op === 'update') {
      let updatedCount = 0;
      let singleUpdated: any = null;

      // =====================================================================
      // [전표 마감 차단 제약조건 에뮬레이팅 - 재정 고도화 규칙]
      // =====================================================================
      if (this.tableName === 'finance_transaction_items') {
        const itemIdsToUpdate = db[this.tableName]
          .filter((item: any) => {
            let matches = true;
            for (const filter of this.filters) {
              const val = item[filter.field];
              if (filter.op === 'eq' && val !== filter.value) matches = false;
            }
            return matches;
          })
          .map((i: any) => i.id);

        for (const itemId of itemIdsToUpdate) {
          const item = db.finance_transaction_items.find((i: any) => i.id === itemId);
          if (item) {
            const tx = db.finance_transactions.find((t: any) => t.id === item.transaction_id);
            if (tx && tx.is_closed) {
              return { data: null, error: { message: '🔒 [재정 통제] 마감 완료된 회계 전표는 수정하거나 분개 항목을 삭제할 수 없습니다.' } };
            }
          }
        }
      }

      if (this.tableName === 'finance_transactions') {
        const txIdsToUpdate = db[this.tableName]
          .filter((tx: any) => {
            let matches = true;
            for (const filter of this.filters) {
              const val = tx[filter.field];
              if (filter.op === 'eq' && val !== filter.value) matches = false;
            }
            return matches;
          })
          .map((t: any) => t.id);

        for (const txId of txIdsToUpdate) {
          const tx = db.finance_transactions.find((t: any) => t.id === txId);
          // is_closed를 제외한 다른 값을 수정하려고 할 때만 체크
          if (tx && tx.is_closed && this.payload.is_closed !== false) {
            return { data: null, error: { message: '🔒 [재정 통제] 마감 완료된 회계 전표는 수정하거나 분개 항목을 삭제할 수 없습니다.' } };
          }
        }
      }
      // =====================================================================

      db[this.tableName] = db[this.tableName].map((item: any) => {
        let matches = true;
        for (const filter of this.filters) {
          const val = item[filter.field];
          if (filter.op === 'eq' && val !== filter.value) matches = false;
          if (filter.op === 'neq' && val === filter.value) matches = false;
          if (filter.op === 'is' && val !== filter.value) matches = false;
        }

        if (matches) {
          const updatedItem = {
            ...item,
            ...this.payload,
            updated_at: new Date().toISOString()
          };
          updatedCount++;
          singleUpdated = updatedItem;
          return updatedItem;
        }
        return item;
      });

      writeDb(db);
      return { data: this.isSingle || this.isMaybeSingle ? singleUpdated : null, error: null, count: updatedCount };
    }

    if (this.op === 'delete') {
      const beforeCount = db[this.tableName].length;
      let targetIdsToDelete: string[] = [];

      // 매칭되는 레코드 아이디 수집
      const filteredRecords = db[this.tableName].filter((item: any) => {
        let matches = true;
        for (const filter of this.filters) {
          const val = item[filter.field];
          if (filter.op === 'eq' && val !== filter.value) matches = false;
          if (filter.op === 'neq' && val === filter.value) matches = false;
          if (filter.op === 'is' && val !== filter.value) matches = false;
        }
        return matches;
      });

      targetIdsToDelete = filteredRecords.map((r: any) => r.id);

      // =====================================================================
      // [전표 마감 차단 제약조건 에뮬레이팅 (삭제차단) - 재정 고도화 규칙]
      // =====================================================================
      if (this.tableName === 'finance_transaction_items') {
        for (const itemId of targetIdsToDelete) {
          const item = db.finance_transaction_items.find((i: any) => i.id === itemId);
          if (item) {
            const tx = db.finance_transactions.find((t: any) => t.id === item.transaction_id);
            if (tx && tx.is_closed) {
              return { data: null, error: { message: '🔒 [재정 통제] 마감 완료된 회계 전표는 수정하거나 분개 항목을 삭제할 수 없습니다.' } };
            }
          }
        }
      }

      if (this.tableName === 'finance_transactions') {
        for (const txId of targetIdsToDelete) {
          const tx = db.finance_transactions.find((t: any) => t.id === txId);
          if (tx && tx.is_closed) {
            return { data: null, error: { message: '🔒 [재정 통제] 마감 완료된 회계 전표는 수정하거나 분개 항목을 삭제할 수 없습니다.' } };
          }
        }
      }
      // =====================================================================

      // 레코드 실삭제
      db[this.tableName] = db[this.tableName].filter((item: any) => !targetIdsToDelete.includes(item.id));

      // =====================================================================
      // [Foreign Key Cascade 연쇄 삭제 구현 - 가상 DB 인프라 고도화]
      // =====================================================================
      if (this.tableName === 'members') {
        for (const memberId of targetIdsToDelete) {
          // 1. 심방 기록 연쇄 삭제
          db.visitations = (db.visitations || []).filter((v: any) => v.member_id !== memberId);
          // 2. 심방 스케줄 예약 연쇄 삭제
          db.visitation_schedules = (db.visitation_schedules || []).filter((vs: any) => vs.member_id !== memberId);
          // 3. 헌금 기록 연쇄 삭제
          db.offerings = (db.offerings || []).filter((o: any) => o.member_id !== memberId);
          // 4. 출석 기록 연쇄 삭제
          db.attendance = (db.attendance || []).filter((at: any) => at.member_id !== memberId);
        }
      }

      if (this.tableName === 'finance_transactions') {
        for (const txId of targetIdsToDelete) {
          // 전표 마스터 삭제 시 전표 분개 항목 연쇄 삭제
          db.finance_transaction_items = (db.finance_transaction_items || []).filter((i: any) => i.transaction_id !== txId);
        }
      }
      // =====================================================================

      const deletedCount = beforeCount - db[this.tableName].length;
      writeDb(db);
      return { data: null, error: null, count: deletedCount };
    }
    
    return { data: null, error: { message: 'Invalid DB operation' } };
  }
}

export const createMockClient = () => {
  return {
    from: (tableName: string) => {
      return new MockSupabaseBuilder(tableName);
    }
  };
};
