import { baseUrl, esc, isLive, loadDoc } from './_lib/seo.js';

export async function onRequestGet(ctx) {
  const { request, env } = ctx;
  const doc = await loadDoc(ctx);
  const base = baseUrl(env, request, doc);
  const posts = (doc?.posts || []).filter(isLive);
  const projects = (doc?.projects || []).filter(isLive);
  const updated = (doc?.updatedAt || '').slice(0, 10);

  const urls = [
    ['/', updated, '1.0'],
    ['/about', updated, '0.7'],
    ['/portfolio', updated, '0.8'],
    ...(posts.length ? [['/journal', posts[0]?.date, '0.8']] : []),
    ['/contact', '', '0.5'],
    ...projects.map((p) => [`/portfolio/${p.id}`, updated, '0.6']),
    ...posts.map((p) => [`/journal/${p.id}`, p.date, '0.7']),
  ];
  const xml =
    '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    urls
      .map(([path, last, prio]) => `  <url><loc>${esc(base + path)}</loc>${last ? `<lastmod>${esc(last)}</lastmod>` : ''}<priority>${prio}</priority></url>`)
      .join('\n') +
    '\n</urlset>\n';
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=300' } });
}
