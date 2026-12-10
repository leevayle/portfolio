import { describe, expect, it } from 'vitest';
import { configProblem } from '../functions/_lib/auth.js';
import { sameOrigin } from '../functions/_lib/http.js';
import { secure } from '../functions/_lib/security.js';
import { clip, esc, plain } from '../functions/_lib/seo.js';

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
