import { normalizeRole } from './roles.js';

// Password login. Each sign-in creates a session record in KV, so every session can be
// listed and revoked. The cookie holds a signed pointer to that record.

const enc = new TextEncoder();
const COOKIE = 'lv_session';
const WEEK = 7 * 24 * 60 * 60;
const TOUCH_EVERY_MS = 30 * 60 * 1000; // keep "last active" fresh without a KV write on every request

const b64url = (buf) =>
  btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

async function hmac(secret, data) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64url(await crypto.subtle.sign('HMAC', key, enc.encode(data)));
}

function same(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

// The admin refuses to run with a weak or missing setup, instead of quietly falling back.
export function configProblem(env) {
  if (!env.ADMIN_PASSWORD) return 'ADMIN_PASSWORD is not set for this project. See README step 4.';
  if (env.ADMIN_PASSWORD.length < 12) return 'ADMIN_PASSWORD is too short. Use at least 12 characters.';
  if (!env.AUTH_SECRET) return 'AUTH_SECRET is not set for this project. See README step 4.';
  if (env.AUTH_SECRET.length < 24) return 'AUTH_SECRET is too short. Use at least 24 random characters.';
  return '';
}
export const isConfigured = (env) => !configProblem(env);

export async function passwordMatches(env, attempt) {
  // Compare HMAC digests so length and timing reveal nothing about the password.
  const [a, b] = await Promise.all([hmac('pw-check', String(attempt)), hmac('pw-check', env.ADMIN_PASSWORD)]);
  return same(a, b);
}

const TEAM_KEY = 'team:users';

export async function hashPassword(env, password) {
  return hmac(env.AUTH_SECRET, `team-pw:${password}`);
}

export async function loadTeamUsers(env) {
  const raw = await env.PORTFOLIO.get(TEAM_KEY, 'json');
  return Array.isArray(raw) ? raw : [];
}

export async function saveTeamUsers(env, users) {
  await env.PORTFOLIO.put(TEAM_KEY, JSON.stringify(users));
}

/** Authenticate owner (Cloudflare secrets) or a team member. Returns { ok, user } or { ok: false }. */
export async function authenticate(env, email, password) {
  const em = String(email || '').trim().toLowerCase();
  const pw = String(password || '');
  const ownerEmail = String(env.ADMIN_EMAIL || '').trim().toLowerCase();

  // Owner: password matches ADMIN_PASSWORD, and email is empty, matches ADMIN_EMAIL, or ADMIN_EMAIL unset
  if (await passwordMatches(env, pw)) {
    if (!ownerEmail || !em || em === ownerEmail) {
      return { ok: true, user: { id: 'owner', email: ownerEmail || em || 'owner', name: 'Owner', role: 'owner' } };
    }
  }

  // Team members
  if (em && pw) {
    const users = await loadTeamUsers(env);
    const found = users.find((u) => String(u.email || '').trim().toLowerCase() === em);
    if (found) {
      const attempt = await hashPassword(env, pw);
      if (found.passwordHash && same(attempt, found.passwordHash)) {
        return { ok: true, user: { id: found.id, email: em, name: found.name || em, role: normalizeRole(found.role) } };
      }
    }
  }
  return { ok: false };
}

const secureFlag = (request) => (new URL(request.url).hostname === 'localhost' ? '' : '; Secure');

export async function createSession(env, request, user = null) {
  const id = b64url(crypto.getRandomValues(new Uint8Array(16)));
  const exp = Math.floor(Date.now() / 1000) + WEEK;
  const now = new Date().toISOString();
  const cf = request.cf || {};
  const record = {
    id,
    createdAt: now,
    lastSeen: now,
    ip: request.headers.get('CF-Connecting-IP') || '',
    ua: (request.headers.get('User-Agent') || '').slice(0, 300),
    city: cf.city || '',
    region: cf.region || '',
    country: cf.country || '',
    userId: user?.id || 'owner',
    email: user?.email || '',
    name: user?.name || 'Owner',
    role: user?.role || 'owner',
  };
  // The record is also stored as key metadata so the whole list can be read in one call.
  await env.PORTFOLIO.put(`sess:${id}`, JSON.stringify(record), { expirationTtl: WEEK, metadata: record });
  const sig = await hmac(env.AUTH_SECRET, `${id}.${exp}`);
  return `${COOKIE}=${id}.${exp}.${sig}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${WEEK}${secureFlag(request)}`;
}

export function clearCookie() {
  return `${COOKIE}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0`;
}

function readCookie(request) {
  const cookie = request.headers.get('Cookie') || '';
  const match = cookie.split(/;\s*/).find((c) => c.startsWith(COOKIE + '='));
  if (!match) return null;
  const [id, exp, sig] = match.slice(COOKIE.length + 1).split('.');
  return id && exp && sig ? { id, exp, sig } : null;
}

// Returns the session record when the cookie is genuine and the session has not been revoked.
export async function getSession(env, request) {
  if (!isConfigured(env) || !env.PORTFOLIO) return null;
  const c = readCookie(request);
  if (!c || Number(c.exp) < Date.now() / 1000) return null;
  if (!same(c.sig, await hmac(env.AUTH_SECRET, `${c.id}.${c.exp}`))) return null;

  const record = await env.PORTFOLIO.get(`sess:${c.id}`, 'json');
  if (!record) return null;

  if (Date.now() - new Date(record.lastSeen).getTime() > TOUCH_EVERY_MS) {
    record.lastSeen = new Date().toISOString();
    const ttl = Math.max(60, Number(c.exp) - Math.floor(Date.now() / 1000));
    await env.PORTFOLIO.put(`sess:${c.id}`, JSON.stringify(record), { expirationTtl: ttl, metadata: record });
  }
  return record;
}

export async function endSession(env, request) {
  const c = readCookie(request);
  if (c && env.PORTFOLIO) await env.PORTFOLIO.delete(`sess:${c.id}`);
}
