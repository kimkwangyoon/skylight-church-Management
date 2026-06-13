'use server';

import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';

export async function login(formData: FormData) {
  const email = formData.get('email') as string;
  const password = formData.get('password') as string;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const isOffline = !url || !key || url.includes('localhost') || url.includes('127.0.0.1');

  if (isOffline) {
    // Offline Mock Login Mode
    if (email === 'admin@church.kr' && password === 'admin123') {
      const cookieStore = await cookies();
      cookieStore.set('mock-session', 'true', {
        path: '/',
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        maxAge: 60 * 60 * 24 * 7, // 1 week
      });
      revalidatePath('/', 'layout');
      redirect('/');
    } else {
      throw new Error('이메일 또는 비밀번호가 올바르지 않습니다. (오프라인 테스트 계정: admin@church.kr / admin123)');
    }
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    throw new Error(error.message);
  }

  revalidatePath('/', 'layout');
  redirect('/');
}

export async function logout() {
  const cookieStore = await cookies();
  cookieStore.set('mock-session', '', { maxAge: -1, path: '/' });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const isOffline = !url || !key || url.includes('localhost') || url.includes('127.0.0.1');

  if (!isOffline) {
    const supabase = await createClient();
    if (supabase.auth) {
      await supabase.auth.signOut();
    }
  }

  revalidatePath('/', 'layout');
  redirect('/login');
}
