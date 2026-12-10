import { describe, expect, it } from 'vitest';
import { validateContent } from '../functions/_lib/validate.js';
import { defaultContent } from '../src/data/defaultContent.js';

const fresh = () => structuredClone(defaultContent);

describe('validateContent', () => {
  it('accepts the starter content', () => {
    expect(validateContent(fresh())).toBe('');
  });

  it('rejects unknown top-level sections', () => {
    const doc = { ...fresh(), backdoor: true };
    expect(validateContent(doc)).toMatch(/Unknown section/);
  });

  it('rejects script and plain-http image addresses', () => {
    const doc = fresh();
    doc.projects[0].image = 'javascript:alert(1)';
    expect(validateContent(doc)).not.toBe('');
    doc.projects[0].image = 'http://example.com/a.jpg';
    expect(validateContent(doc)).not.toBe('');
    doc.projects[0].image = '//evil.example/a.jpg';
    expect(validateContent(doc)).not.toBe('');
    doc.projects[0].image = '/api/media/abc123';
    expect(validateContent(doc)).toBe('');
  });

  it('rejects bad links, ids and statuses', () => {
    let doc = fresh();
    doc.projects[0].link = 'javascript:alert(1)';
    expect(validateContent(doc)).not.toBe('');
    doc = fresh();
    doc.projects[0].id = '../etc';
    expect(validateContent(doc)).not.toBe('');
    doc = fresh();
    doc.services[0].status = 'hidden';
    expect(validateContent(doc)).not.toBe('');
  });

  it('rejects oversized text and missing sections', () => {
    const doc = fresh();
    doc.about.bio = 'x'.repeat(20001);
    expect(validateContent(doc)).not.toBe('');
    expect(validateContent({ ...fresh(), projects: 'nope' })).not.toBe('');
    expect(validateContent(null)).not.toBe('');
  });

  it('accepts a post with unpublished changes', () => {
    const doc = fresh();
    const base = { title: 'Hello', date: '2026-12-09', cover: '', excerpt: '', body: '<p>Hi</p>', seoDescription: '' };
    doc.posts = [{ id: 'hello-abcd', status: 'published', ...base, pending: { ...base, title: 'Hello again' } }];
    expect(validateContent(doc)).toBe('');
  });

  it('requires a real site address', () => {
    const doc = fresh();
    doc.site.seo.url = 'https://leevayle.com/blog';
    expect(validateContent(doc)).not.toBe('');
    doc.site.seo.url = 'https://leevayle.com';
    expect(validateContent(doc)).toBe('');
  });
});
