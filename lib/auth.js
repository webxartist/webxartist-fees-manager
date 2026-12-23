import crypto from 'crypto';
import { cookies } from 'next/headers';

// Login protection. Only the SHA-256 hash of the password is stored here,
// never the plain password. Override via env: ADMIN_USERNAME,
// ADMIN_PASSWORD_SHA256, AUTH_SECRET.
export const ADMIN_USERNAME = process.env.ADMIN_USERNAME || 'WebXArtist';
const PASSWORD_SHA256 = process.env.ADMIN_PASSWORD_SHA256 || 'faee68fe051c95c15f4be343fdc5b3e9b9cadf03b8902421adf82aefe2d8c6c8';
const SECRET = process.env.AUTH_SECRET || PASSWORD_SHA256;
export const COOKIE_NAME = 'wxa_session';

const sha256 = (s) => crypto.createHash('sha256').update(String(s)).digest('hex');
const safeEq = (a, b) => {
  const ba = Buffer.from(String(a)); const bb = Buffer.from(String(b));
  return ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
};
export const sessionToken = () => sha256(ADMIN_USERNAME + ':' + PASSWORD_SHA256 + ':' + SECRET);
export function checkCredentials(username, password) {
  return safeEq(username, ADMIN_USERNAME) && safeEq(sha256(password || ''), PASSWORD_SHA256);
}
export function isAuthed() {
  try { return safeEq(cookies().get(COOKIE_NAME)?.value || '', sessionToken()); }
  catch (e) { return false; }
}
