import { NextResponse, type NextRequest } from 'next/server';
import type { EmailOtpType } from '@supabase/supabase-js';
import { db } from '@/lib/supabase';
import { safeNext } from '@/lib/model';
import { authMailEnabled } from '@/lib/database-config';

export async function GET(request: NextRequest) {
  const origin = new URL(process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000');
  if (!authMailEnabled()) return NextResponse.redirect(new URL('/login', origin));
  const query = request.nextUrl.searchParams;
  const code = query.get('code');
  const token = query.get('token_hash');
  const type = query.get('type');
  const next = safeNext(query.get('next') ?? '');
  const client = await db();
  if (client && (code || (token && type && ['signup', 'email', 'recovery'].includes(type)))) {
    const result = code ? await client.auth.exchangeCodeForSession(code) : await client.auth.verifyOtp({ token_hash: token!, type: type as EmailOtpType });
    if (!result.error) return NextResponse.redirect(new URL(type === 'recovery' ? '/reset-password' : next, origin));
  }
  return NextResponse.redirect(new URL('/login?notice=expired', origin));
}
