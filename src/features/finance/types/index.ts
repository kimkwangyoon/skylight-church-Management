export interface FinanceAccount {
  id: string;
  code: string; // 계정코드 (예: 1000, 1001, 5001)
  name: string;
  type: 'Asset' | 'Liability' | 'Equity' | 'Revenue' | 'Expense';
  parent_id: string | null;
  is_group: boolean; // 그룹 계정은 직접 전표 기입이 불가하고 합산만 처리
  budget_amount: number; // 연간 목표 예산액
  created_at: string;
  updated_at: string;
}

export interface FinanceTransaction {
  id: string;
  transaction_date: string;
  description: string;
  is_closed: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface FinanceTransactionItem {
  id: string;
  transaction_id: string;
  account_id: string;
  entry_type: 'DEBIT' | 'CREDIT'; // DEBIT(차변 - 자산증가/비용발생), CREDIT(대변 - 부채증가/수입발생)
  amount: number;
  department: string | null; // 예배부, 교육부 등 귀속 부서
  memo: string | null;
  created_at: string;
}

export interface TransactionWithItems extends FinanceTransaction {
  items: (FinanceTransactionItem & {
    account_name: string;
    account_code: string;
    account_type: string;
  })[];
}

export interface TrialBalanceRow {
  account_id: string;
  code: string;
  name: string;
  type: string;
  is_group: boolean;
  parent_id: string | null;
  debit_total: number;  // 차변 누적 총액 (자산/비용 차변에 잔액 누적)
  credit_total: number; // 대변 누적 총액 (부채/자본/수입 대변에 잔액 누적)
  debit_balance: number; // 차변 잔액 (자산/비용 차변 잔액 계상)
  credit_balance: number; // 대변 잔액 (부채/자본/수입 대변 잔액 계상)
}

export interface BudgetVSActualRow {
  account_id: string;
  code: string;
  name: string;
  budget_amount: number;
  actual_amount: number;
  execution_rate: number; // 집행률 (%)
}
