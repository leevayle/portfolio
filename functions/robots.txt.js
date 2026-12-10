import { baseUrl, loadDoc } from './_lib/seo.js';

export async function onRequestGet(ctx) {
  const { request, env } = ctx;
  const doc = await loadDoc(ctx);
  const base = baseUrl(env, request, doc);
  const hidden = doc?.site?.seo?.noindex;
  // /api stays open on purpose: search engines need it to see your posts, projects and images.
  const body = hidden
    ? 'User-agent: *\nDisallow: /\n'
    : `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /preview/\n\nSitemap: ${base}/sitemap.xml\n`;
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=300' } });
}
