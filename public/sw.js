self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

// PWA 설치 규격 충족을 위한 기본 패치 캐시 인터셉터
self.addEventListener('fetch', (event) => {
  // 향후 오프라인 지원 확장용 플레이스홀더
});
