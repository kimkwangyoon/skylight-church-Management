import * as z from 'zod';

export const attendanceItemSchema = z.object({
  id: z.string().uuid().optional(),
  member_id: z.string().uuid({ message: '올바른 교인 고유번호여야 합니다.' }),
  event_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, { message: '날짜 포맷은 YYYY-MM-DD 여야 합니다.' }),
  event_type: z.string().min(1, { message: '예배/부서 구분은 필수입니다.' }),
  status: z.enum(['ATTEND', 'ABSENT', 'LATE']),
  memo: z
    .string()
    .max(200, { message: '비고는 200자 이하로 기입해 주세요.' })
    .nullable()
    .optional()
    .transform((val) => (val === '' ? null : val)),
});

export const bulkAttendanceSchema = z.object({
  records: z.array(attendanceItemSchema),
});

export type AttendanceItemInput = z.infer<typeof attendanceItemSchema>;
export type BulkAttendanceInput = z.infer<typeof bulkAttendanceSchema>;
