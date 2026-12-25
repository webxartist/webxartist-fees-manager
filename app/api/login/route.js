import { NextResponse } from 'next/server';
import { checkCredentials, sessionToken, COOKIE_NAME } from '../../../lib/auth';

export const dynamic = 'force-dynamic';

const hits = global._loginHits || (global._loginHits = new Map());
function rateLimited(ip) {
  const now = Date.now(); const windowMs = 10 * 60 * 1000;
  const list = (hits.get(ip) || []).filter((t) => now - t < windowMs);
  if (list.length >= 20) { hits.set(ip, list); return true; }
  list.push(now); hits.set(ip, list);
  return false;
}

export async function POST(req) {
  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || req.headers.get('x-real-ip') || 'unknown';
  if (rateLimited(ip)) {
    return NextResponse.json({ ok: false, error: 'Too many login attempts. Please wait a few minutes.' }, { status: 429 });
  }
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
