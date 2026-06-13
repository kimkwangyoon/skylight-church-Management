-- =====================================================================
--  하늘빛교회 ERP 및 행정 원장 데이터베이스 통합 초기화 스크립트
--  복사해서 Supabase Dashboard ➔ SQL Editor에 붙여넣고 실행(Run)하세요.
-- =====================================================================

-- [주의] 기존 테이블이 존재한다면 전체 삭제하여 새로 세팅합니다.
DROP TABLE IF EXISTS public.attendance CASCADE;
DROP TABLE IF EXISTS public.offerings CASCADE;
DROP TABLE IF EXISTS public.finance_transaction_items CASCADE;
DROP TABLE IF EXISTS public.finance_transactions CASCADE;
DROP TABLE IF EXISTS public.finance_accounts CASCADE;
DROP TABLE IF EXISTS public.visitation_schedules CASCADE;
DROP TABLE IF EXISTS public.visitations CASCADE;
DROP TABLE IF EXISTS public.members CASCADE;
DROP TABLE IF EXISTS public.audit_logs CASCADE;
DROP TABLE IF EXISTS public.church_info CASCADE;
DROP TABLE IF EXISTS public.system_users CASCADE;

-- 1. UUID 확장 모듈 로드
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. 핵심 테이블 구조 정의

-- 2.1. 성도 교적 테이블
CREATE TABLE public.members (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL,
    birthdate DATE,
    phone VARCHAR(30),
    address TEXT,
    position VARCHAR(50) NOT NULL DEFAULT '성도',
    role VARCHAR(50) NOT NULL DEFAULT '일반교인',
    donation_receipt_no VARCHAR(100) UNIQUE,
    status VARCHAR(30) NOT NULL DEFAULT '활동',
    baptism_status VARCHAR(50) DEFAULT '원입' CHECK (baptism_status IN ('원입', '학습', '세례', '입교', '유아세례')),
    baptism_date DATE,
    district VARCHAR(100),
    ministry_dept VARCHAR(100),
    family_id UUID,
    family_relation VARCHAR(50),
    registered_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    deleted_at TIMESTAMP WITH TIME ZONE
);

-- 2.2. 복식부기 계정과목 트리
CREATE TABLE public.finance_accounts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code VARCHAR(30) UNIQUE NOT NULL,
    name VARCHAR(100) NOT NULL,
    type VARCHAR(50) NOT NULL,
    parent_id UUID REFERENCES public.finance_accounts(id) ON DELETE SET NULL,
    is_group BOOLEAN NOT NULL DEFAULT FALSE,
    budget_amount NUMERIC(15, 2) DEFAULT 0.00 NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- 2.3. 복식부기 전표 마스터
CREATE TABLE public.finance_transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    transaction_date DATE NOT NULL,
    description TEXT NOT NULL,
    is_closed BOOLEAN NOT NULL DEFAULT FALSE,
    created_by UUID,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- 2.4. 복식부기 분개 상세 라인
CREATE TABLE public.finance_transaction_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    transaction_id UUID REFERENCES public.finance_transactions(id) ON DELETE CASCADE NOT NULL,
    account_id UUID REFERENCES public.finance_accounts(id) ON DELETE RESTRICT NOT NULL,
    entry_type VARCHAR(10) NOT NULL CHECK (entry_type IN ('DEBIT', 'CREDIT')),
    amount NUMERIC(15, 2) NOT NULL CHECK (amount > 0),
    department VARCHAR(100),
    memo TEXT,
    payment_method VARCHAR(50) DEFAULT '현금' CHECK (payment_method IN ('계좌이체', '현금', '신용카드', '기타')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- 2.5. 헌금 대장
CREATE TABLE public.offerings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    member_id UUID REFERENCES public.members(id) ON DELETE SET NULL,
    offering_date DATE NOT NULL,
    account_id UUID REFERENCES public.finance_accounts(id) ON DELETE RESTRICT NOT NULL,
    amount NUMERIC(15, 2) NOT NULL CHECK (amount > 0),
    transaction_id UUID REFERENCES public.finance_transactions(id) ON DELETE SET NULL,
    is_anonymous BOOLEAN NOT NULL DEFAULT FALSE,
    memo TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- 2.6. 예배 출석 대장
CREATE TABLE public.attendance (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    member_id UUID REFERENCES public.members(id) ON DELETE CASCADE NOT NULL,
    event_date DATE NOT NULL,
    event_type VARCHAR(50) NOT NULL,
    status VARCHAR(20) NOT NULL CHECK (status IN ('ATTEND', 'ABSENT', 'LATE')),
    recorder_id UUID,
    memo TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- 2.7. 심방 및 목양 기록
CREATE TABLE public.visitations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    member_id UUID REFERENCES public.members(id) ON DELETE CASCADE NOT NULL,
    visit_date DATE NOT NULL,
    visit_type VARCHAR(50) NOT NULL,
    visitors VARCHAR(200) NOT NULL,
    bible_verse VARCHAR(200),
    prayer_requests TEXT,
    visit_summary TEXT NOT NULL,
    consultation_tags VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- 2.8. 심방 예약 스케줄
CREATE TABLE public.visitation_schedules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    member_id UUID REFERENCES public.members(id) ON DELETE CASCADE NOT NULL,
    scheduled_date TIMESTAMP WITH TIME ZONE NOT NULL,
    visit_type VARCHAR(50) NOT NULL,
    visitors VARCHAR(200) NOT NULL,
    location VARCHAR(100) DEFAULT '가정' CHECK (location IN ('가정', '사업장', '병원', '교회', '기타')),
    status VARCHAR(30) DEFAULT '대기' CHECK (status IN ('대기', '완료', '취소')),
    memo TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- 2.9. 전사적 감사로그
CREATE TABLE public.audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID,
    action VARCHAR(50) NOT NULL,
    table_name VARCHAR(100) NOT NULL,
    record_id UUID NOT NULL,
    old_values JSONB,
    new_values JSONB,
    ip_address VARCHAR(45),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- 2.10. 교회 정보 프로필
CREATE TABLE public.church_info (
    id INT PRIMARY KEY DEFAULT 1,
    church_name VARCHAR(100) NOT NULL,
    business_number VARCHAR(50),
    representative_name VARCHAR(50),
    address TEXT,
    phone VARCHAR(30),
    seal_image_url TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- 2.11. 행정 시스템 사용자 목록
CREATE TABLE public.system_users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(100) UNIQUE NOT NULL,
    name VARCHAR(50) NOT NULL,
    role VARCHAR(30) NOT NULL DEFAULT '일반사역자',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- 3. 검색 쿼리 최적화용 인덱스 설정
CREATE INDEX idx_members_search ON public.members (name, status) WHERE deleted_at IS NULL;
CREATE INDEX idx_offerings_query ON public.offerings (member_id, offering_date, account_id);
CREATE INDEX idx_transaction_items ON public.finance_transaction_items (transaction_id, account_id, entry_type);
CREATE INDEX idx_finance_accounts_tree ON public.finance_accounts (code, parent_id);
CREATE INDEX idx_attendance_query ON public.attendance (member_id, event_date, status);
CREATE INDEX idx_audit_logs_record ON public.audit_logs (table_name, record_id);
CREATE INDEX idx_visitations_query ON public.visitations (member_id, visit_date, visit_type);
CREATE INDEX idx_visitation_schedules_query ON public.visitation_schedules (member_id, scheduled_date, status);


-- 4. 제약조건 트리거 및 자동 생성 함수 설정

-- 4.1. 복식부기 차대변 균형 강제 검증 및 마감 검사 함수
CREATE OR REPLACE FUNCTION public.check_transaction_balance()
RETURNS TRIGGER AS $$
DECLARE
    v_debit_sum NUMERIC(15, 2) := 0;
    v_credit_sum NUMERIC(15, 2) := 0;
    v_tx_id UUID;
    v_is_closed BOOLEAN;
BEGIN
    IF TG_OP = 'DELETE' THEN
        v_tx_id := OLD.transaction_id;
    ELSE
        v_tx_id := NEW.transaction_id;
    END IF;

    -- 해당 전표의 마감 여부 조회
    SELECT is_closed INTO v_is_closed FROM public.finance_transactions WHERE id = v_tx_id;
    
    IF v_is_closed = TRUE THEN
        RAISE EXCEPTION '🔒 [재정 통제] 마감 완료된 회계 전표는 수정하거나 분개 항목을 삭제할 수 없습니다.';
    END IF;

    -- 차변/대변 금액 합산 검산
    SELECT COALESCE(SUM(amount), 0) INTO v_debit_sum FROM public.finance_transaction_items WHERE transaction_id = v_tx_id AND entry_type = 'DEBIT';
    SELECT COALESCE(SUM(amount), 0) INTO v_credit_sum FROM public.finance_transaction_items WHERE transaction_id = v_tx_id AND entry_type = 'CREDIT';

    IF (v_debit_sum > 0 OR v_credit_sum > 0) AND (v_debit_sum <> v_credit_sum) THEN
        RAISE EXCEPTION '차대변 합계 불일치 오류: 차변(%)과 대변(%)의 합계 금액은 반드시 동일해야 저장할 수 있습니다.', v_debit_sum, v_credit_sum;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE CONSTRAINT TRIGGER trg_verify_double_entry
AFTER INSERT OR UPDATE OR DELETE ON public.finance_transaction_items
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION public.check_transaction_balance();

-- 4.2. 헌금 입력 시 자동 복식부기 전표 연쇄 생성 함수
CREATE OR REPLACE FUNCTION public.auto_generate_transaction_for_offering()
RETURNS TRIGGER AS $$
DECLARE
    v_tx_id UUID;
    v_cash_account_id UUID;
    v_donor_name VARCHAR(100);
    v_acct_name VARCHAR(100);
BEGIN
    SELECT id INTO v_cash_account_id FROM public.finance_accounts WHERE code = '1001' LIMIT 1;
    IF v_cash_account_id IS NULL THEN
        RAISE EXCEPTION '헌금 자동 전표 연동을 위한 현금 계정(1001)이 존재하지 않습니다. 먼저 계정과목을 추가해 주세요.';
    END IF;

    IF NEW.is_anonymous OR NEW.member_id IS NULL THEN
        v_donor_name := '무명헌금자';
    ELSE
        SELECT name INTO v_donor_name FROM public.members WHERE id = NEW.member_id LIMIT 1;
    END IF;

    SELECT name INTO v_acct_name FROM public.finance_accounts WHERE id = NEW.account_id LIMIT 1;

    INSERT INTO public.finance_transactions (transaction_date, description, is_closed)
    VALUES (NEW.offering_date, '[헌금 수납] ' || v_donor_name || ' (' || COALESCE(v_acct_name, '헌금') || ')', FALSE)
    RETURNING id INTO v_tx_id;

    INSERT INTO public.finance_transaction_items (transaction_id, account_id, entry_type, amount, memo)
    VALUES (v_tx_id, v_cash_account_id, 'DEBIT', NEW.amount, '헌금 수납 차변 계상');

    INSERT INTO public.finance_transaction_items (transaction_id, account_id, entry_type, amount, memo)
    VALUES (v_tx_id, NEW.account_id, 'CREDIT', NEW.amount, '헌금 수납 대변 계상');

    NEW.transaction_id := v_tx_id;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_auto_offering_transaction
BEFORE INSERT ON public.offerings
FOR EACH ROW
EXECUTE FUNCTION public.auto_generate_transaction_for_offering();

-- 4.3. 전산망 실시간 감사로그 함수
CREATE OR REPLACE FUNCTION public.process_audit_logging()
RETURNS TRIGGER AS $$
DECLARE
    v_user_id UUID := NULL;
    v_old_data JSONB := NULL;
    v_new_data JSONB := NULL;
    v_rec_id UUID;
BEGIN
    -- 현재 활성화된 세션의 사용자 UUID 획득
    BEGIN
        v_user_id := auth.uid();
    EXCEPTION WHEN OTHERS THEN
        v_user_id := NULL;
    END;

    IF (TG_OP = 'DELETE') THEN
        v_rec_id := OLD.id;
        v_old_data := to_jsonb(OLD);
    ELSIF (TG_OP = 'UPDATE') THEN
        v_rec_id := NEW.id;
        v_old_data := to_jsonb(OLD);
        v_new_data := to_jsonb(NEW);
    ELSE
        v_rec_id := NEW.id;
        v_new_data := to_jsonb(NEW);
    END IF;

    INSERT INTO public.audit_logs (user_id, action, table_name, record_id, old_values, new_values)
    VALUES (v_user_id, TG_OP, TG_TABLE_NAME, v_rec_id, v_old_data, v_new_data);

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 5. ROW LEVEL SECURITY (RLS) 및 인증 계정 정책 활성화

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

-- 로그인한 사용자(authenticated)라면 누구나 읽기/쓰기가 가능하도록 허용
CREATE POLICY "Allow all actions for authenticated users on church_info" ON church_info FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Allow all actions for authenticated users on system_users" ON system_users FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Allow all actions for authenticated users on members" ON members FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Allow all actions for authenticated users on visitations" ON visitations FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Allow all actions for authenticated users on visitation_schedules" ON visitation_schedules FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Allow all actions for authenticated users on offerings" ON offerings FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Allow all actions for authenticated users on finance_accounts" ON finance_accounts FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Allow all actions for authenticated users on finance_transactions" ON finance_transactions FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Allow all actions for authenticated users on finance_transaction_items" ON finance_transaction_items FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Allow all actions for authenticated users on attendance" ON attendance FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- 6. 초기 표준 복식부기 계정과목 시드 데이터 입력

INSERT INTO public.finance_accounts (id, code, name, type, parent_id, is_group) VALUES 
('a0000000-0000-0000-0000-000000000001', '1000', '자산 (Assets)', 'Asset', NULL, TRUE),
('a0000000-0000-0000-0000-000000000002', '2000', '부채 (Liabilities)', 'Liability', NULL, TRUE),
('a0000000-0000-0000-0000-000000000003', '3000', '자본 (Equity)', 'Equity', NULL, TRUE),
('a0000000-0000-0000-0000-000000000004', '4000', '수입 (Revenue)', 'Revenue', NULL, TRUE),
('a0000000-0000-0000-0000-000000000005', '5000', '지출 (Expense)', 'Expense', NULL, TRUE);

INSERT INTO public.finance_accounts (code, name, type, parent_id, is_group) VALUES 
('1001', '현금 (Cash)', 'Asset', 'a0000000-0000-0000-0000-000000000001', FALSE),
('1002', '보통예금 (Bank Deposit)', 'Asset', 'a0000000-0000-0000-0000-000000000001', FALSE);

INSERT INTO public.finance_accounts (code, name, type, parent_id, is_group) VALUES 
('4001', '십일조 헌금 (Tithing)', 'Revenue', 'a0000000-0000-0000-0000-000000000004', FALSE),
('4002', '주일 감사 헌금 (Sunday Offering)', 'Revenue', 'a0000000-0000-0000-0000-000000000004', FALSE),
('4003', '절기 감사 헌금 (Thanksgiving)', 'Revenue', 'a0000000-0000-0000-0000-000000000004', FALSE),
('4004', '목적 및 특별 헌금 (Special)', 'Revenue', 'a0000000-0000-0000-0000-000000000004', FALSE);

INSERT INTO public.finance_accounts (code, name, type, parent_id, is_group, budget_amount) VALUES 
('5001', '예배 선교비 (Worship & Mission)', 'Expense', 'a0000000-0000-0000-0000-000000000005', FALSE, 50000000.00),
('5002', '교육부 활동비 (Education)', 'Expense', 'a0000000-0000-0000-0000-000000000005', FALSE, 30000000.00),
('5003', '교회 관리 운영비 (Administration)', 'Expense', 'a0000000-0000-0000-0000-000000000005', FALSE, 40000000.00),
('5004', '사회 복지 구제비 (Social Welfare)', 'Expense', 'a0000000-0000-0000-0000-000000000005', FALSE, 20000000.00),
('5005', '기타 잡지출 (Others)', 'Expense', 'a0000000-0000-0000-0000-000000000005', FALSE, 5000000.00);
