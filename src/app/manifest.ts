import { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: '하늘빛교회 통합 ERP 시스템',
    short_name: '하늘빛교회 ERP',
    description: '교인 관리, 출석부, 헌금 수납, 복식부기 회계 및 심방 목양 통합 플랫폼',
    start_url: '/',
    display: 'standalone',
    background_color: '#020617', // slate-950
    theme_color: '#f59e0b', // amber-500
    icons: [
      {
        src: '/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'maskable',
      },
      {
        src: '/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
    ],
  };
}
