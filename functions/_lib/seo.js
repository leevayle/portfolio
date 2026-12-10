// Search-engine helpers. The site is a single-page app, so crawlers and link previews that do not
// run JavaScript would see an empty page. Pages Functions fill in the right tags on the server.

export const DEFAULTS = {
  name: 'Leevayle',
  intro:
    "I'm Leevayle. I help people and brands get noticed through digital marketing, graphic design, video editing, software development and photography.",
};

export const esc = (s) =>
  String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function plain(html) {
  return String(html || '')
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

export function clip(text, max = 155) {
  const t = plain(text);
  if (t.length <= max) return t;
  return t.slice(0, max - 1).replace(/\s+\S*$/, '') + '…';
}

// Reads the content document. Public pages share a 30 second edge cache so a busy (or attacked)
// site does not spend a KV read on every request. Admin endpoints read KV directly.
export async function loadDoc({ env, request, waitUntil }) {
  if (!env.PORTFOLIO) return null;
  const key = request ? new Request(new URL('/__content-doc', request.url).href) : null;
  try {
    if (key && typeof caches !== 'undefined') {
      const hit = await caches.default.match(key);
      if (hit) return await hit.json();
    }
    const doc = await env.PORTFOLIO.get('content', 'json');
    if (key && typeof caches !== 'undefined') {
      const put = caches.default.put(key, new Response(JSON.stringify(doc ?? null), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=30' } }));
      if (waitUntil) waitUntil(put);
      else await put;
    }
    return doc;
  } catch {
    return null;
  }
}

// The address the site should be known by. Set it in Admin, Settings, Search and sharing.
export function baseUrl(env, request, doc) {
  const configured = (doc?.site?.seo?.url || env.SITE_URL || '').trim().replace(/\/+$/, '');
  if (/^https?:\/\/[^\s/]+$/i.test(configured)) return configured;
  return new URL(request.url).origin;
}

export const absolute = (base, url) => (!url ? '' : /^https?:\/\//i.test(url) ? url : base + (url.startsWith('/') ? url : `/${url}`));
export const isLive = (item) => item && item.status !== 'draft';
export const jsonLd = (obj) => JSON.stringify(obj).replace(/</g, '\\u003c');
