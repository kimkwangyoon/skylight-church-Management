import * as z from 'zod';

export const visitationFormSchema = z.object({
  member_id: z.string().uuid({ message: '심방 대상 성도를 반드시 선택해 주세요.' }),
  visit_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, { message: '날짜 포맷은 YYYY-MM-DD 여야 합니다.' }),
  visit_type: z.enum([
    '정기심방',
    '병환심방',
    '위로심방',
    '개업심방',
    '감사심방',
    '기타심방',
  ]),
  visitors: z
    .string()
    .min(2, { message: '심방 대원 및 교역자 성함을 2글자 이상 입력해 주세요.' })
    .max(200, { message: '입력 가능한 명단이 너무 깁니다.' }),
  bible_verse: z
    .string()
    .max(200, { message: '성경 구절은 200자 이하로 기입해 주세요.' })
    .optional()
    .nullable(),
  prayer_requests: z
    .string()
    .max(1000, { message: '기도 제목은 1,000자 이하로 기입해 주세요.' })
    .optional()
    .nullable(),
  visit_summary: z
    .string()
    .min(10, { message: '상담 심방 요약 내용을 최소 10글자 이상 상세히 기록해 주세요.' })
    .max(5000, { message: '심방 내용이 입력 한도를 초과했습니다.' }),
});

export type VisitationFormValues = z.infer<typeof visitationFormSchema>;
