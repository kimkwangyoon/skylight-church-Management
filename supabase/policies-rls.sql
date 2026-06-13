-- =====================================================================
--  하늘빛교회 ERP 및 행정 원장 데이터베이스 Row Level Security (RLS) 보안 정책
--  이 스크립트는 Supabase SQL Editor에서 실행할 수 있습니다.
-- =====================================================================

-- 1. 모든 테이블 RLS 활성화
ALTER TABLE church_info ENABLE ROW LEVEL SECURITY;
ALTER TABLE system_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE members ENABLE ROW LEVEL SECURITY;
ALTER TABLE visitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE visitation_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE offerings ENABLE ROW LEVEL SECURITY;
ALTER TABLE finance_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE finance_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE finance_transaction_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendance ENABLE ROW LEVEL SECURITY;

-- 2. 로그인된 사용자(authenticated)에 한하여 전체 읽기/쓰기 권한 허용 정책 정의

-- church_info 테이블 정책
CREATE POLICY "Allow all actions for authenticated users on church_info" ON church_info
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- system_users 테이블 정책
CREATE POLICY "Allow all actions for authenticated users on system_users" ON system_users
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- members 테이블 정책
CREATE POLICY "Allow all actions for authenticated users on members" ON members
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- visitations 테이블 정책
CREATE POLICY "Allow all actions for authenticated users on visitations" ON visitations
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- visitation_schedules 테이블 정책
CREATE POLICY "Allow all actions for authenticated users on visitation_schedules" ON visitation_schedules
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- offerings 테이블 정책
CREATE POLICY "Allow all actions for authenticated users on offerings" ON offerings
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- finance_accounts 테이블 정책
CREATE POLICY "Allow all actions for authenticated users on finance_accounts" ON finance_accounts
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- finance_transactions 테이블 정책
CREATE POLICY "Allow all actions for authenticated users on finance_transactions" ON finance_transactions
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- finance_transaction_items 테이블 정책
CREATE POLICY "Allow all actions for authenticated users on finance_transaction_items" ON finance_transaction_items
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- attendance 테이블 정책
CREATE POLICY "Allow all actions for authenticated users on attendance" ON attendance
  FOR ALL TO authenticated USING (true) WITH CHECK (true);
