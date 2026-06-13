'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React, { useState } from 'react';

export default function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            refetchOnWindowFocus: false,
            staleTime: 5 * 60 * 1000, // 5 minutes stale time
          },
        },
      })
  );

  React.useEffect(() => {
    if ('serviceWorker' in navigator && window !== undefined) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js').then(
          (reg) => console.log('PWA ServiceWorker registered with scope: ', reg.scope),
          (err) => console.error('PWA ServiceWorker registration failed: ', err)
        );
      });
    }

    // === macOS 한글 입력 스페이스바 씹힘 보정 엔진 ===
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === ' ' && e.isComposing && e.target) {
        const target = e.target as HTMLElement;
        if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') {
          const inputEl = target as HTMLInputElement | HTMLTextAreaElement;
          const start = inputEl.selectionStart ?? inputEl.value.length;
          const lenBefore = inputEl.value.length;
          
          setTimeout(() => {
            const lenAfter = inputEl.value.length;
            if (lenAfter === lenBefore) {
              const val = inputEl.value;
              const newValue = val.slice(0, start) + ' ' + val.slice(start);
              inputEl.value = newValue;
              inputEl.setSelectionRange(start + 1, start + 1);
              
              // React 상태 및 React Hook Form에 값 동기화를 위해 input 이벤트 강제 트리거
              const event = new Event('input', { bubbles: true });
              inputEl.dispatchEvent(event);
            }
          }, 10);
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      {children}
    </QueryClientProvider>
  );
}
