import { NextResponse } from 'next/server';
import { checkCredentials, sessionToken, COOKIE_NAME } from '../../../lib/auth';

export const dynamic = 'force-dynamic';

export async function POST(req) {
  const body = await req.json().catch(() => null);
  if (!body || !checkCredentials(body.username || '', body.password || '')) {
    return NextResponse.json({ ok: false, error: 'Wrong username or password.' }, { status: 401 });
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set(COOKIE_NAME, sessionToken(), {
    httpOnly: true,
    sameSite: 'lax',
    secure: (req.headers.get('x-forwarded-proto') || '').includes('https'),
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
  });
  return res;
}
