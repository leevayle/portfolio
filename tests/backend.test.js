import { describe, expect, it } from 'vitest';
import { authenticate, configProblem, passwordMatches } from '../functions/_lib/auth.js';
import { sameOrigin } from '../functions/_lib/http.js';
import { secure } from '../functions/_lib/security.js';
import { clip, esc, plain } from '../functions/_lib/seo.js';
import { canAccessAdminPath, contentSectionsForRole } from '../functions/_lib/roles.js';
import { onRequestPost as addTeamUser } from '../functions/api/admin/team.js';
import { onRequestGet as getAdminContent, onRequestPut as saveAdminContent } from '../functions/api/admin/content.js';
import { defaultContent } from '../src/data/defaultContent.js';

const req = (url, headers = {}) => new Request(url, { headers });

describe('configuration', () => {
  it('refuses to run with a missing or weak setup', () => {
    expect(configProblem({})).toMatch(/ADMIN_PASSWORD/);
    expect(configProblem({ ADMIN_PASSWORD: 'short' })).toMatch(/too short/);
    expect(configProblem({ ADMIN_PASSWORD: 'a-long-enough-password' })).toMatch(/AUTH_SECRET/);
    expect(configProblem({ ADMIN_PASSWORD: 'a-long-enough-password', AUTH_SECRET: 'tiny' })).toMatch(/too short/);
    expect(configProblem({ ADMIN_PASSWORD: 'a-long-enough-password', AUTH_SECRET: 'x'.repeat(30) })).toBe('');
  });
});

describe('team login and roles', () => {
  function mockEnv() {
    const values = new Map();
    return {
      ADMIN_PASSWORD: 'owner-password-is-long',
      AUTH_SECRET: 'a'.repeat(32),
      PORTFOLIO: {
        async get(key, type) {
          const value = values.get(key);
          if (value === undefined) return null;
          return type === 'json' ? JSON.parse(value) : value;
        },
        async put(key, value) {
          values.set(key, value);
        },
      },
    };
  }

  it('checks the owner password directly and team passwords through their KV hashes', async () => {
    const env = mockEnv();
    expect(passwordMatches(env, 'owner-password-is-long')).toBe(true);
    expect(passwordMatches(env, 'wrong-password')).toBe(false);
    await expect(authenticate(env, '', 'owner-password-is-long')).resolves.toMatchObject({
      ok: true,
      user: { id: 'owner', role: 'owner' },
    });
  });

  it('creates a member with the chosen role and authenticates case-insensitive email', async () => {
    const env = mockEnv();
    const response = await addTeamUser({
      env,
      request: new Request('https://site.test/api/admin/team', {
        method: 'POST',
        body: JSON.stringify({ email: 'Writer@Example.com', name: 'Writer', password: 'a-team-password', role: 'journal' }),
      }),
    });
    expect(response.status).toBe(200);
    expect((await response.json()).user.role).toBe('journal');
    await expect(authenticate(env, ' WRITER@example.com ', 'a-team-password')).resolves.toMatchObject({
      ok: true,
      user: { role: 'journal', email: 'writer@example.com' },
    });
    await expect(authenticate(env, 'writer@example.com', 'wrong-password')).resolves.toEqual({ ok: false });
  });

  it('rejects unknown roles and limits each role to its allowed admin APIs', async () => {
    const env = mockEnv();
    const response = await addTeamUser({
      env,
      request: new Request('https://site.test/api/admin/team', {
        method: 'POST',
        body: JSON.stringify({ email: 'writer@example.com', password: 'a-team-password', role: 'everything' }),
      }),
    });
    expect(response.status).toBe(400);
    expect(canAccessAdminPath('journal', '/api/admin/content', 'PUT')).toBe(true);
    expect(canAccessAdminPath('journal', '/api/admin/messages')).toBe(false);
    expect(canAccessAdminPath('journal', '/api/admin/media', 'DELETE')).toBe(false);
    expect(canAccessAdminPath('journal', '/api/admin/media', 'POST')).toBe(true);
    expect(canAccessAdminPath('content', '/api/admin/cv', 'POST')).toBe(true);
    expect(canAccessAdminPath('messages', '/api/admin/messages/123/reply', 'POST')).toBe(true);
    expect(canAccessAdminPath('admin', '/api/admin/team', 'POST')).toBe(false);
    expect(canAccessAdminPath('superadmin', '/api/admin/team', 'POST')).toBe(true);
    expect(contentSectionsForRole('journal')).toEqual(['posts']);
  });
});

describe('scoped content access', () => {
  it('returns only permitted content and merges journal edits without changing other sections', async () => {
    const env = {
      PORTFOLIO: {
        value: structuredClone(defaultContent),
        async get() { return this.value; },
        async put(key, value) { if (key === 'content') this.value = JSON.parse(value); },
      },
    };
    const data = { session: { role: 'journal' } };
    const response = await getAdminContent({ env, data });
    expect((await response.json()).content).toEqual({ rev: 0, posts: [] });

    const submitted = { ...structuredClone(defaultContent), rev: 0, site: { ...defaultContent.site, name: 'Changed by journal editor' } };
    submitted.posts = [{ id: 'editor-post', title: 'Post', date: '2026-12-10', cover: '', excerpt: '', body: '<p>Post</p>', status: 'published' }];
    const saved = await saveAdminContent({
      env,
      data,
      request: new Request('https://site.test/api/admin/content', {
        method: 'PUT',
        body: JSON.stringify({ content: submitted }),
      }),
    });
    expect(saved.status).toBe(200);
    expect(env.PORTFOLIO.value.site.name).toBe(defaultContent.site.name);
    expect(env.PORTFOLIO.value.posts).toEqual(submitted.posts);
  });
});

describe('origin check', () => {
  it('requires a matching Origin header', () => {
    expect(sameOrigin(req('https://site.test/api/x', { Origin: 'https://site.test' }))).toBe(true);
    expect(sameOrigin(req('https://site.test/api/x', { Origin: 'https://evil.test' }))).toBe(false);
    expect(sameOrigin(req('https://site.test/api/x'))).toBe(false);
  });
});

describe('security headers', () => {
  it('adds a content policy to pages and no-store to the admin', () => {
    const page = secure(new Response('<p>hi</p>', { headers: { 'Content-Type': 'text/html' } }), req('https://site.test/'));
    expect(page.headers.get('Content-Security-Policy')).toMatch(/default-src 'self'/);
    expect(page.headers.get('Content-Security-Policy')).toMatch(/frame-ancestors 'self'/);
    expect(page.headers.get('Strict-Transport-Security')).toBeTruthy();
    expect(page.headers.get('X-Content-Type-Options')).toBe('nosniff');
    const admin = secure(new Response('{}', { headers: { 'Content-Type': 'application/json' } }), req('https://site.test/api/admin/content'));
    expect(admin.headers.get('Cache-Control')).toBe('no-store');
  });
});

describe('text helpers', () => {
  it('escapes markup and strips scripts', () => {
    expect(esc('<a href="x">&</a>')).toBe('&lt;a href=&quot;x&quot;&gt;&amp;&lt;/a&gt;');
    expect(plain('<p>Hi</p><script>evil()</script><b>there</b>')).toBe('Hi there');
    expect(clip('word '.repeat(100), 50).length).toBeLessThanOrEqual(50);
  });
});
