import { createHmac, timingSafeEqual } from 'crypto';
import { cookies } from 'next/headers';
const COOKIE = 'lq_admin_session';
function signature(value: string) {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error('SESSION_SECRET must be at least 32 characters');
  return createHmac('sha256', secret).update(value).digest('hex');
}
export function makeSession() {
  const payload = `${Date.now() + 8 * 60 * 60 * 1000}`;
  return `${payload}.${signature(payload)}`;
}
export async function isAdmin() {
  const store = await cookies();
  const token = store.get(COOKIE)?.value;
  if (!token) return false;
  const [payload, sig] = token.split('.');
  if (!payload || !sig || !/^\d+$/.test(payload) || Number(payload) < Date.now()) return false;
  const expected = signature(payload);
  try { return timingSafeEqual(Buffer.from(sig, 'hex'), Buffer.from(expected, 'hex')); }
  catch { return false; }
}
export const sessionCookieName = COOKIE;
