import { json, requireKV } from '../_lib/http.js';
import { loadDoc } from '../_lib/seo.js';
import { publicContent } from '../_lib/public.js';

// Public endpoint: the live site content with drafts removed. Pages already carry this data inside
// the HTML, so this is only used for the admin preview and as a fallback.
export async function onRequestGet(ctx) {
  const bad = requireKV(ctx.env);
  if (bad) return json({ content: null });
  const doc = await loadDoc(ctx);
  return json({ content: publicContent(doc) }, 200, { 'Cache-Control': 'public, max-age=30' });
}
