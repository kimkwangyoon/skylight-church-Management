import React from 'react';

/**
 * macOS Chromium/Electron 환경에서 한글 입력 중(IME Composition) 
 * 스페이스바를 누를 때 띄어쓰기(공백 문자)가 입력되지 않고 
 * 글자 조합만 완료(commit)되는 현상을 보정하는 헬퍼 함수입니다.
 */
export const handleKoreanSpacebar = (
  e: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>
) => {
  if (e.key === ' ' && e.nativeEvent.isComposing) {
    const target = e.currentTarget;
    const start = target.selectionStart ?? target.value.length;
    const lenBefore = target.value.length;

    setTimeout(() => {
      const lenAfter = target.value.length;
      // 스페이스를 눌렀음에도 글자수가 늘어나지 않았다면(스페이스 입력이 씹혔다면)
      if (lenAfter === lenBefore) {
        const val = target.value;
        const newValue = val.slice(0, start) + ' ' + val.slice(start);
        target.value = newValue;
        target.setSelectionRange(start + 1, start + 1);

        // React 상태 및 React Hook Form에 값 동기화를 위해 input 이벤트 강제 트리거
        const event = new Event('input', { bubbles: true });
        target.dispatchEvent(event);
      }
    }, 10);
  }
};
