import { z } from 'zod';

/**
 * 계정과목 유형 구분
 * - asset: 자산 (현금, 보통예금 등)
 * - liability: 부채 (차입금 등)
 * - equity: 자본
 * - revenue: 수익 (주일헌금, 십일조, 감사헌금 등)
 * - expense: 비용 (예배선교비, 교육부활동비, 운영비 등)
 */
export const AccountTypeEnum = z.enum(['asset', 'liability', 'equity', 'revenue', 'expense']);
export type AccountType = z.infer<typeof AccountTypeEnum>;

/**
 * 계정과목 스키마
 */
export const accountSchema = z.object({
  id: z.string().min(1, '계정 코드는 필수입니다.'),
  name: z.string().min(1, '계정 과목명은 필수입니다.'),
  type: AccountTypeEnum,
  category: z.string().optional().nullable(),
});
export type Account = z.infer<typeof accountSchema>;

/**
 * 분개 라인 아이템 스키마 (차대 항목 단건)
 */
export const lineItemSchema = z.object({
  account_id: z.string().min(1, '계정과목 선택은 필수입니다.'),
  direction: z.enum(['debit', 'credit'], {
    message: '차변/대변 방향 지정은 필수입니다.',
  }),
  amount: z.number({
    message: '분개 금액은 필수이며 숫자여야 합니다.',
  }).int('금액은 정수여야 합니다.').positive('금액은 1원 이상이어야 합니다.'),
});
export type LineItem = z.infer<typeof lineItemSchema>;

/**
 * 전표 헤더 및 복식 분개 통합 등록 스키마
 */
export const journalEntrySchema = z.object({
  id: z.string().uuid().optional(),
  description: z.string().min(2, '적요/설명은 최소 2글자 이상 입력해 주세요.'),
  transaction_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, '날짜 형식은 YYYY-MM-DD여야 합니다.'),
  status: z.enum(['draft', 'posted']),
  line_items: z.array(lineItemSchema).min(2, '복식부기 분개를 위해 최소 2개 이상의 차/대 분개 라인이 필요합니다.'),
});
export type JournalEntryFormValues = z.infer<typeof journalEntrySchema>;

/**
 * 원장 조회용 상세 조인 타입
 */
export interface JournalEntryWithLines {
  id: string;
  description: string;
  transaction_date: string;
  status: 'draft' | 'posted';
  created_at: string;
  updated_at: string;
  line_items: Array<LineItem & { id: string; account_name: string }>;
}
