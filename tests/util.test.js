import { describe, expect, it } from 'vitest';
import { move, paragraphs, safeHref, slugify, withDefaults } from '../src/lib/util.js';
import { defaultContent } from '../src/data/defaultContent.js';
import { toEmbedUrl } from '../src/admin/editor/extensions.js';

describe('util', () => {
  it('makes readable slugs with a short suffix', () => {
    expect(slugify('Why Branding Matters!')).toMatch(/^why-branding-matters-[a-z0-9]{4}$/);
    expect(slugify('')).toMatch(/^item-/);
  });

  it('only allows safe links', () => {
    expect(safeHref('https://example.com')).toBe('https://example.com');
    expect(safeHref('mailto:a@b.co')).toBe('mailto:a@b.co');
    expect(safeHref('javascript:alert(1)')).toBe('');
    expect(safeHref('data:text/html,hi')).toBe('');
    expect(safeHref('example.com')).toBe('https://example.com');
  });

  it('splits paragraphs and reorders lists', () => {
    expect(paragraphs('a\n\nb\n\n\nc')).toEqual(['a', 'b', 'c']);
    expect(move([1, 2, 3], 0, 1)).toEqual([2, 1, 3]);
    expect(move([1, 2, 3], 0, -1)).toEqual([1, 2, 3]);
  });

  it('fills gaps in older saved content', () => {
    const merged = withDefaults({ site: { name: 'X' }, projects: [] }, defaultContent);
    expect(merged.site.name).toBe('X');
    expect(merged.site.seo).toBeDefined();
    expect(merged.cvs.length).toBeGreaterThan(0);
  });
});

describe('video embeds', () => {
  it('accepts YouTube and Vimeo links', () => {
    expect(toEmbedUrl('https://youtu.be/dQw4w9WgXcQ')).toBe('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ');
    expect(toEmbedUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBe('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ');
    expect(toEmbedUrl('https://vimeo.com/123456789')).toBe('https://player.vimeo.com/video/123456789');
  });

  it('refuses everything else', () => {
    expect(toEmbedUrl('https://evil.example/watch?v=dQw4w9WgXcQ')).toBeNull();
    expect(toEmbedUrl('javascript:alert(1)')).toBeNull();
    expect(toEmbedUrl('not a link')).toBeNull();
  });
});
