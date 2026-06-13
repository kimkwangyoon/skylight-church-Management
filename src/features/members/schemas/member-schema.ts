import * as z from 'zod';

export const memberFormSchema = z.object({
  name: z
    .string()
    .min(2, { message: '성함은 최소 2글자 이상이어야 합니다.' })
    .max(50, { message: '성함은 50글자를 초과할 수 없습니다.' }),
  birthdate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, { message: '생년월일은 YYYY-MM-DD 형식이어야 합니다.' })
    .nullable()
    .or(z.literal(''))
    .transform((val) => (val === '' ? null : val)),
  phone: z
    .string()
    .regex(/^01[016789]-\d{3,4}-\d{4}$/, { message: '연락처는 010-0000-0000 형식이어야 합니다.' })
    .nullable()
    .or(z.literal(''))
    .transform((val) => (val === '' ? null : val)),
  address: z
    .string()
    .max(300, { message: '주소는 300글자를 초과할 수 없습니다.' })
    .nullable()
    .or(z.literal(''))
    .transform((val) => (val === '' ? null : val)),
  position: z.enum(['담임목사', '목사', '강도사', '전도사', '장로', '권사', '안수집사', '서리집사', '성도']),
  role: z.enum(['최고관리자', '담임목사', '교역자', '재정부', '부서리더', '일반교인']),
  donation_receipt_no: z
    .string()
    .max(100, { message: '기부금 고유번호가 너무 깁니다.' })
    .nullable()
    .or(z.literal(''))
    .transform((val) => (val === '' ? null : val)),
  status: z.enum(['활동', '휴면', '이명']),
  registered_at: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}:\d{2}(\.\d{3})?Z)?$/, { message: '등록일자 포맷이 맞지 않습니다.' }),
});

export type MemberFormValues = z.infer<typeof memberFormSchema>;
