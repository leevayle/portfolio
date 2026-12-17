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

export function passwordMatches(env, attempt) {
  // The owner password is a Cloudflare secret, so compare the plain values directly.
  // Encode both values and loop over the maximum length without short-circuiting.
  const a = enc.encode(String(attempt));
  const b = enc.encode(String(env.ADMIN_PASSWORD || ''));
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    diff |= (a[i] || 0) ^ (b[i] || 0);
  }
  return diff === 0;
}

const TEAM_KEY = 'team:users';
export const MIN_TEAM_PASSWORD = 12;

const randomHex = (bytes) => [...crypto.getRandomValues(new Uint8Array(bytes))].map((b) => b.toString(16).padStart(2, '0')).join('');

// Legacy format (no salt). Still accepted, and upgraded the first time that member signs in.
export async function hashPassword(env, password) {
  return hmac(env.AUTH_SECRET, `team-pw:${password}`);
}

// Current format: a random salt per member plus the server secret as a pepper.
export async function hashPasswordSalted(env, password) {
  const salt = randomHex(16);
  return `v2$${salt}$${await hmac(env.AUTH_SECRET, `team-pw:${salt}:${password}`)}`;
}

export async function passwordOk(env, stored, attempt) {
  if (!stored) return false;
  if (stored.startsWith('v2$')) {
    const [, salt, hash] = stored.split('$');
    return same(await hmac(env.AUTH_SECRET, `team-pw:${salt}:${attempt}`), hash || '');
  }
  return same(await hashPassword(env, attempt), stored);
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
    if (found && !found.disabled && (await passwordOk(env, found.passwordHash, pw))) {
      if (!found.passwordHash.startsWith('v2$')) {
        // Upgrade an old hash to the salted format (one write, once per member).
        try {
          found.passwordHash = await hashPasswordSalted(env, pw);
          await saveTeamUsers(env, users);
        } catch { /* signing in matters more than upgrading */ }
      }
      return { ok: true, user: { id: found.id, email: em, name: found.name || em, role: normalizeRole(found.role) } };
    }
  }
  return { ok: false };
}

// Signs a person out everywhere (or everywhere except one session). Used when their role or password
// changes, or they are removed, so a removed member cannot stay signed in.
export async function revokeUserSessions(env, userId, exceptId = '') {
  let cursor;
  let count = 0;
  do {
    const page = await env.PORTFOLIO.list({ prefix: 'sess:', cursor, limit: 1000 });
    for (const k of page.keys) {
      if (k.metadata?.userId === userId && k.metadata.id !== exceptId) {
        await env.PORTFOLIO.delete(k.name);
        count++;
      }
    }
    cursor = page.list_complete ? undefined : page.cursor;
  } while (cursor);
  return count;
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
