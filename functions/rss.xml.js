import { baseUrl, clip, esc, isLive, loadDoc } from './_lib/seo.js';

export async function onRequestGet(ctx) {
  const { request, env } = ctx;
  const doc = await loadDoc(ctx);
  const base = baseUrl(env, request, doc);
  const name = doc?.site?.name || 'Leevayle';
  const posts = (doc?.posts || []).filter(isLive).sort((a, b) => (b.date || '').localeCompare(a.date || '')).slice(0, 30);

  const items = posts
    .map((p) => {
      const link = `${base}/journal/${p.id}`;
      const date = p.date ? new Date(p.date).toUTCString() : '';
      return `  <item>\n    <title>${esc(p.title)}</title>\n    <link>${esc(link)}</link>\n    <guid isPermaLink="true">${esc(link)}</guid>\n${date ? `    <pubDate>${date}</pubDate>\n` : ''}    <description>${esc(clip(p.seoDescription || p.excerpt || p.body, 300))}</description>\n  </item>`;
    })
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0">\n<channel>\n  <title>${esc(name)} Journal</title>\n  <link>${esc(base)}/journal</link>\n  <description>Notes by ${esc(name)}.</description>\n${items}\n</channel>\n</rss>\n`;
  return new Response(xml, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8', 'Cache-Control': 'public, max-age=300' } });
}
