import { z } from 'zod';

export const offeringFormSchema = z.object({
  member_id: z
    .string()
    .or(z.literal(''))
    .nullable()
    .optional(),
  offering_type: z.string().min(1, { message: '올바른 헌금 종류를 선택해 주세요.' }),
  account_id: z.string().min(1, '계정과목 선택은 필수입니다.'),
  amount: z
    .number({
      message: '헌금 금액은 필수이며 숫자여야 합니다.',
    })
    .int('금액은 정수여야 합니다.')
    .positive('헌금 금액은 1원 이상이어야 합니다.'),
  offering_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, { message: '날짜 포맷은 YYYY-MM-DD 여야 합니다.' }),
  note: z
    .string()
    .max(200, { message: '기도제목 및 비고는 200자 이하로 기입해 주세요.' })
    .or(z.literal(''))
    .nullable()
    .optional(),
});

export type OfferingFormValues = z.infer<typeof offeringFormSchema>;

export interface Offering {
  id: string;
  member_id: string | null;
  member_name?: string; // 조인 결과 필드
  offering_type: string;
  account_id: string;
  amount: number;
  offering_date: string;
  note: string | null;
  created_at: string;
  updated_at: string;
}

export type OfferingRow = Offering;
