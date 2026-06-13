import * as z from 'zod';

export const offeringFormSchema = z.object({
  member_id: z
    .string()
    .uuid({ message: '올바른 교인 고유번호여야 합니다.' })
    .nullable()
    .or(z.literal(''))
    .transform((val) => (val === '' ? null : val)),
  offering_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, { message: '날짜 포맷은 YYYY-MM-DD 여야 합니다.' }),
  account_id: z
    .string()
    .uuid({ message: '계정과목(헌금 구분)을 선택해 주세요.' }),
  amount: z
    .number({ message: '금액은 숫자여야 합니다.' })
    .positive({ message: '헌금 금액은 0보다 커야 합니다.' })
    .min(1000, { message: '최소 헌금액 단위는 1,000원입니다.' }),
  is_anonymous: z.boolean(),
  memo: z
    .string()
    .max(200, { message: '비고는 200자 이하로 기입해 주세요.' })
    .nullable()
    .or(z.literal(''))
    .transform((val) => (val === '' ? null : val)),
}).refine(
  (data) => {
    // 기명 헌금(is_anonymous가 false)일 경우 member_id 입력 강제 제약
    if (!data.is_anonymous && !data.member_id) {
      return false;
    }
    return true;
  },
  {
    message: '무명이 아닐 경우 반드시 헌금 봉헌 성도명을 선택해야 합니다.',
    path: ['member_id'],
  }
);

export type OfferingFormValues = z.infer<typeof offeringFormSchema>;
