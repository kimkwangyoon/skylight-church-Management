import * as z from 'zod';

export const memberImportSchema = z.object({
  name: z
    .string()
    .min(2, { message: '이름은 최소 2글자 이상이어야 합니다.' })
    .max(50, { message: '이름은 50글자를 초과할 수 없습니다.' }),
  birthdate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, { message: '생년월일 포맷은 YYYY-MM-DD 여야 합니다.' })
    .nullable()
    .optional()
    .or(z.literal('')),
  phone: z
    .string()
    .regex(/^01[016789]-\d{3,4}-\d{4}$/, { message: '연락처 포맷은 010-0000-0000 이여야 합니다.' })
    .nullable()
    .optional()
    .or(z.literal('')),
  address: z
    .string()
    .max(300, { message: '주소는 300자 이하여야 합니다.' })
    .nullable()
    .optional()
    .or(z.literal('')),
  position: z.enum(
    ['담임목사', '목사', '강도사', '전도사', '장로', '권사', '안수집사', '서리집사', '성도'],
    { message: '올바른 직분을 입력해 주세요. (예: 장로, 권사, 집사, 성도 등)' }
  ).default('성도'),
  role: z.enum(
    ['최고관리자', '담임목사', '교역자', '재정부', '부서리더', '일반교인'],
    { message: '올바른 역할군을 선택해 주세요. (예: 일반교인, 재정부 등)' }
  ).default('일반교인'),
  donation_receipt_no: z
    .string()
    .max(100)
    .nullable()
    .optional()
    .or(z.literal('')),
  status: z.enum(
    ['활동', '휴면', '이명'],
    { message: '교적상태는 활동, 휴면, 이명 중 하나여야 합니다.' }
  ).default('활동'),
  registered_at: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, { message: '등록일자 포맷은 YYYY-MM-DD 여야 합니다.' })
    .default(() => new Date().toISOString().substring(0, 10)),
});

export const offeringImportSchema = z.object({
  offering_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, { message: '날짜 포맷은 YYYY-MM-DD 여야 합니다.' }),
  offering_type: z
    .string()
    .min(1, { message: '헌금 종류구분(예: 십일조, 감사헌금)을 입력해 주세요.' }),
  amount: z
    .number({ message: '금액은 숫자여야 합니다.' })
    .positive({ message: '금액은 0보다 커야 합니다.' })
    .min(1000, { message: '최소 헌금 단위는 1,000원입니다.' }),
  is_anonymous: z
    .boolean()
    .default(false),
  member_name: z
    .string()
    .nullable()
    .optional()
    .or(z.literal('')),
  donation_receipt_no: z
    .string()
    .nullable()
    .optional()
    .or(z.literal('')),
  memo: z
    .string()
    .max(200, { message: '비고/적요는 200자 이하로 기입해 주세요.' })
    .nullable()
    .optional()
    .or(z.literal('')),
});

export type MemberImportRow = z.infer<typeof memberImportSchema>;
export type OfferingImportRow = z.infer<typeof offeringImportSchema>;
