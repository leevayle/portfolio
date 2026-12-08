// Password login with a signed, HttpOnly session cookie. No third-party services.

const enc = new TextEncoder();
const COOKIE = 'lv_session';
const WEEK = 7 * 24 * 60 * 60;

const b64url = (buf) =>
  btoa(String.fromCharCode(...new Uint8Array(buf)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

async function hmac(secret, data) {
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  return b64url(await crypto.subtle.sign('HMAC', key, enc.encode(data)));
}

function same(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

const secretOf = (env) => env.AUTH_SECRET || env.ADMIN_PASSWORD;

export const isConfigured = (env) => Boolean(env.ADMIN_PASSWORD);

export async function passwordMatches(env, attempt) {
  // Compare HMAC digests so length and timing reveal nothing about the password.
  const [a, b] = await Promise.all([
    hmac('pw-check', String(attempt)),
    hmac('pw-check', env.ADMIN_PASSWORD),
  ]);
  return same(a, b);
}

export async function sessionCookie(env, request) {
  const exp = String(Math.floor(Date.now() / 1000) + WEEK);
  const sig = await hmac(secretOf(env), exp);
  const secure = new URL(request.url).hostname === 'localhost' ? '' : '; Secure';
  return `${COOKIE}=${exp}.${sig}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${WEEK}${secure}`;
}

export function clearCookie() {
  return `${COOKIE}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0`;
}

export async function isSignedIn(env, request) {
  if (!isConfigured(env)) return false;
  const cookie = request.headers.get('Cookie') || '';
  const match = cookie.split(/;\s*/).find((c) => c.startsWith(COOKIE + '='));
  if (!match) return false;
  const [exp, sig] = match.slice(COOKIE.length + 1).split('.');
  if (!exp || !sig || Number(exp) < Date.now() / 1000) return false;
  return same(sig, await hmac(secretOf(env), exp));
}
