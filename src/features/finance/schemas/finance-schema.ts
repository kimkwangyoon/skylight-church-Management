import * as z from 'zod';

export const transactionItemSchema = z.object({
  id: z.string().uuid().optional(),
  account_id: z.string().uuid({ message: '계정과목을 선택해 주세요.' }),
  entry_type: z.enum(['DEBIT', 'CREDIT']),
  amount: z
    .number()
    .positive({ message: '금액은 0원보다 커야 합니다.' })
    .min(1, { message: '최소 1원 이상이어야 합니다.' }),
  department: z
    .string()
    .nullable()
    .optional(),
  memo: z
    .string()
    .max(200, { message: '메모는 200자 이하로 기입해 주세요.' })
    .nullable()
    .optional(),
});

export const transactionFormSchema = z
  .object({
    transaction_date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, { message: '날짜 포맷은 YYYY-MM-DD 여야 합니다.' }),
    description: z
      .string()
      .min(2, { message: '적요(거래 내용 요약)를 2글자 이상 기입해 주세요.' })
      .max(100, { message: '적요가 너무 깁니다.' }),
    items: z
      .array(transactionItemSchema)
      .min(2, { message: '복식 전표 기입을 위해 최소 2개 이상의 분개 항목이 필요합니다.' }),
  })
  .refine(
    (data) => {
      // 1. 차변(DEBIT) 금액 합산
      const debitSum = data.items
        .filter((item) => item.entry_type === 'DEBIT')
        .reduce((sum, item) => sum + item.amount, 0);

      // 2. 대변(CREDIT) 금액 합산
      const creditSum = data.items
        .filter((item) => item.entry_type === 'CREDIT')
        .reduce((sum, item) => sum + item.amount, 0);

      // 부동 소수점 오차 보정을 적용하여 차대변이 완벽히 균형(차변합 = 대변합)을 이루는지 검증
      return Math.abs(debitSum - creditSum) < 0.01;
    },
    {
      message: '차변 합계 금액과 대변 합계 금액이 일치하지 않습니다. 복식부기 균형을 맞춘 뒤 다시 저장해 주세요.',
      path: ['items'], // 에러 위치 바인딩
    }
  );

export type TransactionFormValues = z.infer<typeof transactionFormSchema>;
export type TransactionItemInput = z.infer<typeof transactionItemSchema>;
