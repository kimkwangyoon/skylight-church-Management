-- ==========================================================================
-- 20260529000002_schema_enhancement.sql
-- DB 스키마 종합 고도화 (교적, 재정/결제수단, 심방예약 스케줄 테이블 신설)
-- ==========================================================================

-- 1. 성도 교적 관리 고도화 필드 추가
ALTER TABLE public.members 
ADD COLUMN IF NOT EXISTS baptism_status VARCHAR(50) DEFAULT '원입' CHECK (baptism_status IN ('원입', '학습', '세례', '입교', '유아세례')),
ADD COLUMN IF NOT EXISTS baptism_date DATE,
ADD COLUMN IF NOT EXISTS district VARCHAR(100),       -- 소속 구역 / 목장 / 교구
ADD COLUMN IF NOT EXISTS ministry_dept VARCHAR(100),   -- 봉사 부서 (예: 찬양대, 주일학교 교사)
ADD COLUMN IF NOT EXISTS family_id UUID,              -- 가족을 묶는 고유 그룹 ID
ADD COLUMN IF NOT EXISTS family_relation VARCHAR(50); -- 가족 관계 (예: 부, 모, 자녀, 배우자)

-- 2. 재정 및 예산 스키마 고도화
-- 2.1. 결제 수단 필드 추가
ALTER TABLE public.finance_transaction_items 
ADD COLUMN IF NOT EXISTS payment_method VARCHAR(50) DEFAULT '현금' CHECK (payment_method IN ('계좌이체', '현금', '신용카드', '기타'));

-- 2.2. 전표 마감(is_closed = TRUE) 시 수정/삭제 방지 정책 강화 트리거 함수 개정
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

-- 3. 심방 및 목양 스키마 고도화
-- 3.1. visitations 테이블에 상담 분야 태그 추가
ALTER TABLE public.visitations 
ADD COLUMN IF NOT EXISTS consultation_tags VARCHAR(255); -- (예: "신앙,건강,가족")

-- 3.2. 심방 예약 스케줄 테이블 신설 (visitation_schedules)
CREATE TABLE IF NOT EXISTS public.visitation_schedules (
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

-- 스케줄 고속 검색용 인덱스 생성
CREATE INDEX IF NOT EXISTS idx_visitation_schedules_query 
ON public.visitation_schedules (member_id, scheduled_date, status);

-- 3.3. Row Level Security(RLS) 활성화
ALTER TABLE public.visitation_schedules ENABLE ROW LEVEL SECURITY;

-- 3.4. RLS 접근 정책 선언 (교역자 및 최고관리자 전체 권한 허용)
CREATE POLICY "교역자 및 관리자 심방 일정 전체 권한 허용" 
ON public.visitation_schedules
FOR ALL
TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.members 
        WHERE public.members.id = auth.uid() 
        AND public.members.role IN ('최고관리자', '담임목사', '교역자')
    )
);

-- 3.5. 전사 감사로그(Audit Logs) 추적 트리거 바인딩
CREATE TRIGGER audit_visitation_schedules AFTER INSERT OR UPDATE OR DELETE ON public.visitation_schedules FOR EACH ROW EXECUTE FUNCTION public.process_audit_logging();
