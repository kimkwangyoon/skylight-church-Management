-- ==========================================================================
-- 20260529000000_init_schema.sql
-- Church ERP Database Initial Schema, Triggers, RLS, Indexes and Seed Data
-- ==========================================================================

-- 1. UUID & EXTENSIONS
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. CREATE SCHEMAS & TABLES

-- 교인 테이블 (members)
CREATE TABLE public.members (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL,
    birthdate DATE,
    phone VARCHAR(30),
    address TEXT,
    position VARCHAR(50) NOT NULL DEFAULT '성도',          -- 목사, 장로, 권사, 안수집사, 서리집사, 성도 등
    role VARCHAR(50) NOT NULL DEFAULT '일반교인',            -- 최고관리자, 담임목사, 교역자, 재정부, 부서리더, 일반교인
    donation_receipt_no VARCHAR(100) UNIQUE,               -- 기부금영수증 고유번호
    status VARCHAR(30) NOT NULL DEFAULT '활동',             -- 활동, 휴면, 이명
    registered_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    deleted_at TIMESTAMP WITH TIME ZONE
);

-- 계정과목 트리 테이블 (finance_accounts)
CREATE TABLE public.finance_accounts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code VARCHAR(30) UNIQUE NOT NULL,                      -- 계정코드 (예: 1000, 1100, 4000 등)
    name VARCHAR(100) NOT NULL,                            -- 계정과목명 (예: 주일헌금, 예배비)
    type VARCHAR(50) NOT NULL,                             -- Asset, Liability, Equity, Revenue, Expense
    parent_id UUID REFERENCES public.finance_accounts(id) ON DELETE SET NULL,
    is_group BOOLEAN NOT NULL DEFAULT FALSE,               -- 그룹 계정 여부 (전표 직접 입력 불가)
    budget_amount NUMERIC(15, 2) DEFAULT 0.00 NOT NULL,     -- 연간 예산액
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- 복식부기 전표 마스터 (finance_transactions)
CREATE TABLE public.finance_transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    transaction_date DATE NOT NULL,
    description TEXT NOT NULL,                             -- 적요 (거래 요약)
    is_closed BOOLEAN NOT NULL DEFAULT FALSE,              -- 마감 여부 (마감 시 전표 수정 불가)
    created_by UUID,                                       -- 작성자 (auth.users)
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- 복식부기 전표 분개 상세 내역 (finance_transaction_items)
CREATE TABLE public.finance_transaction_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    transaction_id UUID REFERENCES public.finance_transactions(id) ON DELETE CASCADE NOT NULL,
    account_id UUID REFERENCES public.finance_accounts(id) ON DELETE RESTRICT NOT NULL,
    entry_type VARCHAR(10) NOT NULL CHECK (entry_type IN ('DEBIT', 'CREDIT')), -- DEBIT(차변), CREDIT(대변)
    amount NUMERIC(15, 2) NOT NULL CHECK (amount > 0),
    department VARCHAR(100),                               -- 귀속 부서 (예배부, 교육부 등)
    memo TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- 헌금 테이블 (offerings)
CREATE TABLE public.offerings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    member_id UUID REFERENCES public.members(id) ON DELETE SET NULL, -- 비등록/무명 헌금은 NULL 허용
    offering_date DATE NOT NULL,
    account_id UUID REFERENCES public.finance_accounts(id) ON DELETE RESTRICT NOT NULL, -- 십일조, 감사 등 계정과목 링크
    amount NUMERIC(15, 2) NOT NULL CHECK (amount > 0),
    transaction_id UUID REFERENCES public.finance_transactions(id) ON DELETE SET NULL, -- 자동 분개 생성 전표 연동
    is_anonymous BOOLEAN NOT NULL DEFAULT FALSE,           -- 무명 헌금 여부
    memo TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- 출석 현황 테이블 (attendance)
CREATE TABLE public.attendance (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    member_id UUID REFERENCES public.members(id) ON DELETE CASCADE NOT NULL,
    event_date DATE NOT NULL,
    event_type VARCHAR(50) NOT NULL,                       -- 주일예배, 수요예배 등
    status VARCHAR(20) NOT NULL CHECK (status IN ('ATTEND', 'ABSENT', 'LATE')), -- 출석, 결석, 지각
    recorder_id UUID,
    memo TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- 전사적 감사로그 테이블 (audit_logs)
CREATE TABLE public.audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID,
    action VARCHAR(50) NOT NULL,                           -- CREATE, UPDATE, DELETE
    table_name VARCHAR(100) NOT NULL,
    record_id UUID NOT NULL,
    old_values JSONB,
    new_values JSONB,
    ip_address VARCHAR(45),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- ==========================================================================
-- 3. INDEXING (쿼리 성능 고속 최적화)

CREATE INDEX idx_members_search ON public.members (name, status) WHERE deleted_at IS NULL;
CREATE INDEX idx_offerings_query ON public.offerings (member_id, offering_date, account_id);
CREATE INDEX idx_transaction_items ON public.finance_transaction_items (transaction_id, account_id, entry_type);
CREATE INDEX idx_finance_accounts_tree ON public.finance_accounts (code, parent_id);
CREATE INDEX idx_attendance_query ON public.attendance (member_id, event_date, status);
CREATE INDEX idx_audit_logs_record ON public.audit_logs (table_name, record_id);

-- ==========================================================================
-- 4. TRIGGERS & FUNCTIONS (데이터 무결성 및 자동화 로직)

-- 4.1. 복식부기 차대변 균형 강제 검증 트리거 함수
CREATE OR REPLACE FUNCTION public.check_transaction_balance()
RETURNS TRIGGER AS $$
DECLARE
    v_debit_sum NUMERIC(15, 2) := 0;
    v_credit_sum NUMERIC(15, 2) := 0;
    v_tx_id UUID;
BEGIN
    IF TG_OP = 'DELETE' THEN
        v_tx_id := OLD.transaction_id;
    ELSE
        v_tx_id := NEW.transaction_id;
    END IF;

    -- 이미 마감된 전표는 변경 불가 제약
    IF EXISTS (SELECT 1 FROM public.finance_transactions WHERE id = v_tx_id AND is_closed = TRUE) THEN
        RAISE EXCEPTION '마감 완료된 회계 전표는 삭제하거나 수정할 수 없습니다.';
    END IF;

    -- 차변/대변 금액 합산 비교
    SELECT COALESCE(SUM(amount), 0) INTO v_debit_sum 
    FROM public.finance_transaction_items 
    WHERE transaction_id = v_tx_id AND entry_type = 'DEBIT';

    SELECT COALESCE(SUM(amount), 0) INTO v_credit_sum 
    FROM public.finance_transaction_items 
    WHERE transaction_id = v_tx_id AND entry_type = 'CREDIT';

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


-- 4.2. 헌금 입력 시 자동 복식부기 전표 분개 생성 트리거 (현금 차변 / 헌금 수입 대변)
CREATE OR REPLACE FUNCTION public.auto_generate_transaction_for_offering()
RETURNS TRIGGER AS $$
DECLARE
    v_tx_id UUID;
    v_cash_account_id UUID;
    v_donor_name VARCHAR(100);
    v_acct_name VARCHAR(100);
BEGIN
    -- '현금(1000)' 고유 계정과목 식별
    SELECT id INTO v_cash_account_id FROM public.finance_accounts WHERE code = '1000' LIMIT 1;
    IF v_cash_account_id IS NULL THEN
        RAISE EXCEPTION '헌금 전표 생성을 위한 현금 계정과목(코드 1000)이 존재하지 않습니다.';
    END IF;

    -- 성도 실명 또는 무명 획득
    IF NEW.is_anonymous OR NEW.member_id IS NULL THEN
        v_donor_name := '무명헌금자';
    ELSE
        SELECT name INTO v_donor_name FROM public.members WHERE id = NEW.member_id LIMIT 1;
    END IF;

    SELECT name INTO v_acct_name FROM public.finance_accounts WHERE id = NEW.account_id LIMIT 1;

    -- 1. 마스터 전표 레코드 생성
    INSERT INTO public.finance_transactions (transaction_date, description, is_closed)
    VALUES (NEW.offering_date, '[헌금 수납] ' || v_donor_name || ' (' || COALESCE(v_acct_name, '헌금') || ')', FALSE)
    RETURNING id INTO v_tx_id;

    -- 2. 차변 기입: 자산(현금) 증가
    INSERT INTO public.finance_transaction_items (transaction_id, account_id, entry_type, amount, memo)
    VALUES (v_tx_id, v_cash_account_id, 'DEBIT', NEW.amount, '헌금 수납 차변 계상');

    -- 3. 대변 기입: 수입(해당 헌금 과목) 발생
    INSERT INTO public.finance_transaction_items (transaction_id, account_id, entry_type, amount, memo)
    VALUES (v_tx_id, NEW.account_id, 'CREDIT', NEW.amount, '헌금 수납 대변 계상');

    -- 4. 헌금 원장에 자동 연동된 전표 ID 매핑 업데이트
    NEW.transaction_id := v_tx_id;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_auto_offering_transaction
BEFORE INSERT ON public.offerings
FOR EACH ROW
EXECUTE FUNCTION public.auto_generate_transaction_for_offering();


-- 4.3. 전사 감사로그(Audit Logs) 추적 트리거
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

-- 주요 테이블에 감사로그 자동 바인딩
CREATE TRIGGER audit_members AFTER INSERT OR UPDATE OR DELETE ON public.members FOR EACH ROW EXECUTE FUNCTION public.process_audit_logging();
CREATE TRIGGER audit_offerings AFTER INSERT OR UPDATE OR DELETE ON public.offerings FOR EACH ROW EXECUTE FUNCTION public.process_audit_logging();
CREATE TRIGGER audit_finance_transactions AFTER INSERT OR UPDATE OR DELETE ON public.finance_transactions FOR EACH ROW EXECUTE FUNCTION public.process_audit_logging();

-- ==========================================================================
-- 5. ROW LEVEL SECURITY (RLS) 및 보안 정책

ALTER TABLE public.members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.finance_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.finance_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.finance_transaction_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.offerings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- 5.1. 읽기 전용 접근 허용 (인증된 구성원 공용 조회 권한)
CREATE POLICY "인증된 사용자의 계정과목 조회 허용" ON public.finance_accounts FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "인증된 사용자의 교인 기본 조회 허용" ON public.members FOR SELECT TO authenticated USING (deleted_at IS NULL);

-- 5.2. 재정 전용 RLS 보안 (최고관리자 및 재정부 역할만 허용)
CREATE POLICY "재정부 및 최고관리자의 회계 쓰기 허용" ON public.finance_transactions
    FOR ALL TO authenticated USING (
        EXISTS (SELECT 1 FROM public.members WHERE id = auth.uid() AND role IN ('최고관리자', '재정부'))
    );

CREATE POLICY "재정부 및 최고관리자의 전표세부 쓰기 허용" ON public.finance_transaction_items
    FOR ALL TO authenticated USING (
        EXISTS (SELECT 1 FROM public.members WHERE id = auth.uid() AND role IN ('최고관리자', '재정부'))
    );

CREATE POLICY "재정부 및 최고관리자의 헌금 쓰기 허용" ON public.offerings
    FOR ALL TO authenticated USING (
        EXISTS (SELECT 1 FROM public.members WHERE id = auth.uid() AND role IN ('최고관리자', '재정부'))
    );

-- 5.3. 출석부 RLS (부서 리더, 교역자, 최고관리자만 변경 가능)
CREATE POLICY "출석부 쓰기 허용 정책" ON public.attendance
    FOR ALL TO authenticated USING (
        EXISTS (SELECT 1 FROM public.members WHERE id = auth.uid() AND role IN ('최고관리자', '교역자', '부서리더'))
    );

-- ==========================================================================
-- 6. SEED DATA (교회 복식부기 전용 표준 계정과목 트리 주입)

-- 6.1. 최상위 자산/부채/자본/수입/지출 대분류 그룹 (is_group = TRUE)
INSERT INTO public.finance_accounts (id, code, name, type, parent_id, is_group) VALUES 
('a0000000-0000-0000-0000-000000000001', '1000', '자산 (Assets)', 'Asset', NULL, TRUE),
('a0000000-0000-0000-0000-000000000002', '2000', '부채 (Liabilities)', 'Liability', NULL, TRUE),
('a0000000-0000-0000-0000-000000000003', '3000', '자본 (Equity)', 'Equity', NULL, TRUE),
('a0000000-0000-0000-0000-000000000004', '4000', '수입 (Revenue)', 'Revenue', NULL, TRUE),
('a0000000-0000-0000-0000-000000000005', '5000', '지출 (Expense)', 'Expense', NULL, TRUE);

-- 6.2. 자산 하위 posting 계정과목 주입 (is_group = FALSE)
INSERT INTO public.finance_accounts (code, name, type, parent_id, is_group) VALUES 
('1001', '현금 (Cash)', 'Asset', 'a0000000-0000-0000-0000-000000000001', FALSE),
('1002', '보통예금 (Bank Deposit)', 'Asset', 'a0000000-0000-0000-0000-000000000001', FALSE);

-- 6.3. 수입(헌금종류별) posting 계정과목 주입 (is_group = FALSE)
INSERT INTO public.finance_accounts (code, name, type, parent_id, is_group) VALUES 
('4001', '십일조 헌금 (Tithing)', 'Revenue', 'a0000000-0000-0000-0000-000000000004', FALSE),
('4002', '주일 감사 헌금 (Sunday Offering)', 'Revenue', 'a0000000-0000-0000-0000-000000000004', FALSE),
('4003', '절기 감사 헌금 (Thanksgiving)', 'Revenue', 'a0000000-0000-0000-0000-000000000004', FALSE),
('4004', '목적 및 특별 헌금 (Special)', 'Revenue', 'a0000000-0000-0000-0000-000000000004', FALSE);

-- 6.4. 지출(부서예산별) posting 계정과목 주입 (is_group = FALSE)
INSERT INTO public.finance_accounts (code, name, type, parent_id, is_group, budget_amount) VALUES 
('5001', '예배 선교비 (Worship & Mission)', 'Expense', 'a0000000-0000-0000-0000-000000000005', FALSE, 50000000.00),
('5002', '교육부 활동비 (Education)', 'Expense', 'a0000000-0000-0000-0000-000000000005', FALSE, 30000000.00),
('5003', '교회 관리 운영비 (Administration)', 'Expense', 'a0000000-0000-0000-0000-000000000005', FALSE, 40000000.00),
('5004', '사회 복지 구제비 (Social Welfare)', 'Expense', 'a0000000-0000-0000-0000-000000000005', FALSE, 20000000.00),
('5005', '기타 잡지출 (Others)', 'Expense', 'a0000000-0000-0000-0000-000000000005', FALSE, 5000000.00);
