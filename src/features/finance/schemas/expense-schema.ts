import { z } from 'zod';

export const expenseSchema = z.object({
  description: z
    .string()
    .min(1, { message: '지출 적요(내용)를 입력해 주세요.' })
    .max(100, { message: '지출 적요는 100자 이하로 기입해 주세요.' }),
  account_id: z.string().min(1, { message: '지출 항목(계정과목)을 선택해 주세요.' }), // 비용 계정 (5xx)
  asset_account_id: z.string().min(1, { message: '결제 수단(자산 계정)을 선택해 주세요.' }), // 자산 계정 (101, 103 등)
  amount: z
    .number({ message: '올바른 숫자를 입력해 주세요.' })
    .min(1, { message: '지출 금액은 0원보다 커야 합니다.' }),
  transaction_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, { message: '날짜 포맷은 YYYY-MM-DD 여야 합니다.' }),
  spender: z
    .string()
    .max(50, { message: '지출 부서/지출자는 50자 이하로 기입해 주세요.' })
    .optional()
    .nullable()
    .or(z.literal(''))
});

export type ExpenseFormValues = z.infer<typeof expenseSchema>;

export interface Expense {
  id: string;
  description: string;
  transaction_date: string;
  account_id: string;
  account_name: string;
  amount: number;
  asset_account_id: string;
  asset_account_name: string;
  spender?: string | null;
  created_at: string;
  updated_at: string;
}
