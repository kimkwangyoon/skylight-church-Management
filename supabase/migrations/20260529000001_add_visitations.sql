-- 1. 심방 기록 테이블 (visitations) 생성
CREATE TABLE IF NOT EXISTS public.visitations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    member_id UUID REFERENCES public.members(id) ON DELETE CASCADE NOT NULL, -- 대상 성도 고유 ID
    visit_date DATE NOT NULL,                                                 -- 심방 일자
    visit_type VARCHAR(50) NOT NULL,                                          -- 심방 구분 (정기심방, 병환심방, 위로심방, 개업심방, 감사심방, 기타심방)
    visitors VARCHAR(200) NOT NULL,                                           -- 심방 대원 / 방문 교역자 명단
    bible_verse VARCHAR(200),                                                 -- 나눈 성경 구절
    prayer_requests TEXT,                                                     -- 성도 기도 제목
    visit_summary TEXT NOT NULL,                                              -- 심방 상담 내용 요약
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- 2. 검색 및 조회 성능 최적화용 인덱스 설정
CREATE INDEX IF NOT EXISTS idx_visitations_query ON public.visitations (member_id, visit_date, visit_type);

-- 3. Row Level Security(RLS) 강제 활성화
ALTER TABLE public.visitations ENABLE ROW LEVEL SECURITY;

-- 4. RLS 접근 제어 정책 수립 (최고관리자, 담임목사, 교역자 권한만 허용)
CREATE POLICY "교역자 및 관리자 심방 전체 권한 허용" 
ON public.visitations
FOR ALL
TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.members 
        WHERE public.members.id = auth.uid() 
        AND public.members.role IN ('최고관리자', '담임목사', '교역자')
    )
);
