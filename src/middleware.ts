import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';

export async function middleware(request: NextRequest) {
  const url = request.nextUrl.clone();
  
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const isOffline = !supabaseUrl || !supabaseKey || supabaseUrl.includes('localhost') || supabaseUrl.includes('127.0.0.1');

  let isAuthenticated = false;

  if (isOffline) {
    // 오프라인 Mock 세션 쿠키 검증
    const mockSession = request.cookies.get('mock-session')?.value;
    isAuthenticated = mockSession === 'true';
  } else {
    // 온라인 Supabase 세션 검증
    let response = NextResponse.next({
      request: {
        headers: request.headers,
      },
    });

    try {
      const supabase = createServerClient(
        supabaseUrl!,
        supabaseKey!,
        {
          cookies: {
            getAll() {
              return request.cookies.getAll();
            },
            setAll(cookiesToSet) {
              cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
              response = NextResponse.next({
                request,
              });
              cookiesToSet.forEach(({ name, value, options }) =>
                response.cookies.set(name, value, options)
              );
            },
          },
        }
      );

      const { data: { user } } = await supabase.auth.getUser();
      isAuthenticated = !!user;
    } catch (e) {
      console.error("Middleware Supabase Session check failed:", e);
      isAuthenticated = false;
    }

    const isLoginPath = url.pathname === '/login';
    const isAuthCallback = url.pathname.startsWith('/auth/');
    const isStaticAsset = url.pathname.includes('.') || url.pathname.startsWith('/_next/');

    if (!isAuthenticated && !isLoginPath && !isAuthCallback && !isStaticAsset) {
      const redirectUrl = request.nextUrl.clone();
      redirectUrl.pathname = '/login';
      redirectUrl.searchParams.set('next', request.nextUrl.pathname);
      return NextResponse.redirect(redirectUrl);
    }

    if (isAuthenticated && isLoginPath) {
      const redirectUrl = request.nextUrl.clone();
      redirectUrl.pathname = '/';
      return NextResponse.redirect(redirectUrl);
    }

    return response;
  }

  // 오프라인 모드에서의 로그인 보호 및 리다이렉션
  const isLoginPath = url.pathname === '/login';
  const isAuthCallback = url.pathname.startsWith('/auth/');
  const isStaticAsset = url.pathname.includes('.') || url.pathname.startsWith('/_next/');

  if (!isAuthenticated && !isLoginPath && !isAuthCallback && !isStaticAsset) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = '/login';
    redirectUrl.searchParams.set('next', request.nextUrl.pathname);
    return NextResponse.redirect(redirectUrl);
  }

  if (isAuthenticated && isLoginPath) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = '/';
    return NextResponse.redirect(redirectUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * 아래 경로들을외한 모든 요청 경로 매칭:
     * - _next/static (정적 빌드 파일)
     * - _next/image (Next.js 이미지 최적화 파일)
     * - favicon.ico (파비콘 파일)
     * - 확장자가 있는 파일들 (svg, png, jpg 등)
     */
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
