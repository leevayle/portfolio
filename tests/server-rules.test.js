import { describe, expect, it } from 'vitest';
import { hashPassword, hashPasswordSalted, passwordOk } from '../functions/_lib/auth.js';
import { summarizeContentChange, unchanged } from '../functions/_lib/audit.js';
import { BOT_UA, DAILY_WRITE_BUDGET, KNOWN_PATH, budgetLeft, emptyStore } from '../functions/_lib/analytics.js';
import { embed, publicContent, publicPost } from '../functions/_lib/public.js';
import { onRequestPost as track } from '../functions/api/track.js';
import { defaultContent } from '../src/data/defaultContent.js';

const env = { AUTH_SECRET: 'x'.repeat(32) };
const post = (id, status, extra = {}) => ({ id, title: id, date: '2026-01-01', cover: '', excerpt: '', body: '<p>text</p>', seoDescription: '', status, ...extra });

// A tiny in-memory stand-in for Cloudflare KV that counts writes.
function kv(initial = {}) {
  const store = new Map(Object.entries(initial).map(([k, v]) => [k, JSON.stringify(v)]));
  const api = {
    writes: 0,
    reads: 0,
    async get(key) { api.reads++; return store.has(key) ? JSON.parse(store.get(key)) : null; },
    async put(key, value) { api.writes++; store.set(key, value); },
  };
  return api;
}
const beacon = (events, { ua = 'Mozilla/5.0 Chrome/120', origin = 'https://site.test' } = {}) =>
  new Request('https://site.test/api/track', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'User-Agent': ua, ...(origin ? { Origin: origin } : {}), 'CF-Connecting-IP': '203.0.113.9' },
    body: JSON.stringify({ events, deviceId: 'dev1' }),
  });

describe('team passwords', () => {
  it('uses a different salt every time and still verifies', async () => {
    const a = await hashPasswordSalted(env, 'correct horse battery');
    const b = await hashPasswordSalted(env, 'correct horse battery');
    expect(a).not.toBe(b);
    expect(await passwordOk(env, a, 'correct horse battery')).toBe(true);
    expect(await passwordOk(env, a, 'wrong password here')).toBe(false);
  });
  it('still accepts the older unsalted format', async () => {
    const legacy = await hashPassword(env, 'old-password-123');
    expect(await passwordOk(env, legacy, 'old-password-123')).toBe(true);
    expect(await passwordOk(env, legacy, 'nope')).toBe(false);
  });
});

describe('audit log summaries', () => {
  const base = { ...structuredClone(defaultContent), rev: 1 };
  it('ignores autosaves, drafts and unpublished edits', () => {
    const prev = { ...base, posts: [post('a', 'draft'), post('b', 'published')] };
    const next = structuredClone(prev);
    next.posts[0].body = '<p>more words in a draft</p>';
    next.posts[1].pending = { ...post('b', 'published'), title: 'edited but not live' };
    expect(summarizeContentChange(prev, next)).toEqual([]);
  });
  it('records publishing, unpublishing and deleting', () => {
    const prev = { ...base, posts: [post('a', 'draft'), post('b', 'published'), post('c', 'published')] };
    const next = { ...prev, posts: [post('a', 'published'), post('b', 'draft')] };
    const text = summarizeContentChange(prev, next).map((e) => e.detail).join(' | ');
    expect(text).toMatch(/Published post “a”/);
    expect(text).toMatch(/Unpublished post “b”/);
    expect(text).toMatch(/Deleted post “c”/);
  });
  it('records settings changes, and spots identical saves', () => {
    const next = structuredClone(base);
    next.site.name = 'New name';
    expect(summarizeContentChange(base, next)[0].action).toBe('settings.update');
    expect(unchanged(base, { ...structuredClone(base), rev: 9, updatedAt: 'later' })).toBe(true);
    expect(unchanged(base, next)).toBe(false);
  });
});

describe('what visitors may see', () => {
  const doc = { ...structuredClone(defaultContent), posts: [post('live', 'published', { pending: { title: 'secret edit' } }), post('hidden', 'draft')] };
  it('hides drafts, unpublished edits and long bodies from the list', () => {
    const out = publicContent(doc);
    expect(out.posts.map((p) => p.id)).toEqual(['live']);
    expect(JSON.stringify(out)).not.toMatch(/secret edit|<p>text<\/p>/);
  });
  it('serves only published posts, without pending edits', () => {
    expect(publicPost(doc, 'hidden')).toBeNull();
    expect(publicPost(doc, 'live').pending).toBeUndefined();
    expect(publicPost(doc, 'live').body).toBe('<p>text</p>');
  });
  it('escapes data placed in a page', () => {
    expect(embed({ x: '</script><script>alert(1)</script>' })).not.toContain('<');
  });
});

describe('visitor tracking protects the free plan', () => {
  it('only accepts real pages and ignores crawlers', () => {
    for (const ok of ['/', '/about', '/portfolio', '/portfolio/my-project', '/journal/a-post']) expect(KNOWN_PATH.test(ok)).toBe(true);
    for (const bad of ['/admin', '/api/x', '/anything/else', '/portfolio/a/b', '/x'.repeat(40)]) expect(KNOWN_PATH.test(bad)).toBe(false);
    expect(BOT_UA.test('Googlebot/2.1')).toBe(true);
    expect(BOT_UA.test('Mozilla/5.0 (iPhone) Safari')).toBe(false);
  });

  it('records a whole visit with one write', async () => {
    const PORTFOLIO = kv();
    const res = await track({ request: beacon([{ type: 'view', path: '/' }, { type: 'view', path: '/about' }, { type: 'project', path: '/portfolio/x', projectId: 'x' }]), env: { PORTFOLIO } });
    expect((await res.json()).ok).toBe(true);
    expect(PORTFOLIO.writes).toBe(1);
  });

  it('writes nothing for bots, forged origins, unknown pages or repeat views', async () => {
    const PORTFOLIO = kv();
    await track({ request: beacon([{ type: 'view', path: '/' }], { ua: 'Googlebot/2.1' }), env: { PORTFOLIO } });
    const forged = await track({ request: beacon([{ type: 'view', path: '/' }], { origin: 'https://evil.test' }), env: { PORTFOLIO } });
    const missing = await track({ request: beacon([{ type: 'view', path: '/' }], { origin: '' }), env: { PORTFOLIO } });
    await track({ request: beacon([{ type: 'view', path: '/admin/secret' }]), env: { PORTFOLIO } });
    expect(forged.status).toBe(403);
    expect(missing.status).toBe(403);
    expect(PORTFOLIO.writes).toBe(0);
    await track({ request: beacon([{ type: 'view', path: '/' }]), env: { PORTFOLIO } });
    await track({ request: beacon([{ type: 'view', path: '/' }]), env: { PORTFOLIO } }); // same person, same page
    expect(PORTFOLIO.writes).toBe(1);
  });

  it('stops writing once the daily allowance is used', async () => {
    const today = new Date().toISOString().slice(0, 10);
    const full = { ...emptyStore(), budget: { day: today, writes: DAILY_WRITE_BUDGET } };
    const PORTFOLIO = kv({ 'analytics:v1': full });
    const res = await track({ request: beacon([{ type: 'view', path: '/about' }]), env: { PORTFOLIO } });
    expect((await res.json()).limited).toBe(true);
    expect(PORTFOLIO.writes).toBe(0);
    expect(budgetLeft(full, today)).toBe(0);
    expect(budgetLeft(full, '2000-01-01')).toBe(DAILY_WRITE_BUDGET);
  });
});
