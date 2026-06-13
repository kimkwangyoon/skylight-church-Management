import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { createMockClient } from './mock-db';

export const createClient = async () => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  // Supabase URL/Key가 준비되지 않았거나 로컬 기본 54321 포트인 경우 Mock DB로 폴백
  if (!url || !key || url.includes('localhost') || url.includes('127.0.0.1')) {
    console.warn("⚠️ Supabase Credentials missing or localhost default detected. Running in ERP Offline JSON Mock DB Mode.");
    return createMockClient() as any;
  }

  const cookieStore = await cookies();

  try {
    return createServerClient(
      url,
      key,
      {
        cookies: {
          getAll() {
            return cookieStore.getAll();
          },
          setAll(cookiesToSet) {
            try {
              cookiesToSet.forEach(({ name, value, options }) =>
                cookieStore.set(name, value, options)
              );
            } catch {
              // Ignored when called from Server Components during rendering.
            }
          },
        },
      }
    );
  } catch (e) {
    console.error("Failed to create Supabase server client. Falling back to Mock DB.", e);
    return createMockClient() as any;
  }
};
