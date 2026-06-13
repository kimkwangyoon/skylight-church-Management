import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import Providers from "@/components/providers";
import Sidebar from "@/components/sidebar";
import MobileNav from "@/components/mobile-nav";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

import { getChurchInfo } from "@/features/settings/actions/settings-actions";

export async function generateMetadata(): Promise<Metadata> {
  let churchName = "하늘빛교회";
  try {
    const info = await getChurchInfo();
    churchName = info.church_name;
  } catch (e) {
    console.error("Failed to load church info for metadata", e);
  }
  return {
    title: `${churchName} ERP 통합 관리 시스템`,
    description: "교인 교적 관리 및 대규모 복식 회계 재정부 ERP 플랫폼",
  };
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="ko"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        <link rel="manifest" href="/manifest.webmanifest" />
        <meta name="theme-color" content="#07090e" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <link rel="apple-touch-icon" href="/icon-192.png" />
      </head>
      <body className="min-h-full bg-[#07090e] text-slate-100 selection:bg-amber-500/30 selection:text-amber-200">
        <Providers>
          <div className="flex h-screen overflow-hidden print:block print:h-auto print:overflow-visible">
            <Sidebar />
            <div className="flex-1 h-screen overflow-y-auto bg-[#07090e] flex flex-col justify-between pb-16 md:pb-0 print:block print:h-auto print:overflow-visible">
              {children}
            </div>
            <MobileNav />
          </div>
        </Providers>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              // 원격 디버그 로그 전송 함수
              function sendDebug(type, msg, stack) {
                fetch('/api/debug-log', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    type: type,
                    message: msg,
                    stack: stack || '',
                    userAgent: navigator.userAgent,
                    url: window.location.href
                  })
                }).catch(function(e) {});
              }

              // 전역 에러 핸들링
              window.addEventListener('error', function(event) {
                sendDebug('error', event.message + ' at ' + event.filename + ':' + event.lineno + ':' + event.colno, event.error ? event.error.stack : '');
              });

              window.addEventListener('unhandledrejection', function(event) {
                sendDebug('unhandledrejection', event.reason ? (event.reason.message || String(event.reason)) : 'Promise rejected', event.reason ? event.reason.stack : '');
              });

              // 콘솔 후킹 (모바일 전용)
              var originalLog = console.log;
              console.log = function() {
                originalLog.apply(console, arguments);
                var argsStr = Array.prototype.slice.call(arguments).map(function(arg) {
                  return typeof arg === 'object' ? JSON.stringify(arg) : String(arg);
                }).join(' ');
                if (window.location.pathname.indexOf('/mobile') !== -1) {
                  sendDebug('log', argsStr);
                }
              };

              var originalError = console.error;
              console.error = function() {
                originalError.apply(console, arguments);
                var argsStr = Array.prototype.slice.call(arguments).map(function(arg) {
                  return typeof arg === 'object' ? JSON.stringify(arg) : String(arg);
                }).join(' ');
                sendDebug('error-console', argsStr);
              };

              // 서비스 워커 등록 (PWA 앱 설치 가능성 활성화)
              if ('serviceWorker' in navigator) {
                window.addEventListener('load', function() {
                  navigator.serviceWorker.register('/sw.js').then(function(registration) {
                    console.log('[Service Worker] Registered successfully with scope: ', registration.scope);
                  }, function(err) {
                    console.log('[Service Worker] Registration failed: ', err);
                  });
                });
              }
            `,
          }}
        />
      </body>
    </html>
  );
}
