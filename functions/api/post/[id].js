import { json, fail } from '../../_lib/http.js';
import { loadDoc } from '../../_lib/seo.js';
import { publicPost } from '../../_lib/public.js';

// Public: one published journal post, including its body. Used when moving between posts inside the site.
export async function onRequestGet(ctx) {
  if (!ctx.env.PORTFOLIO) return fail(404, 'not_found', 'Post not found.');
  const post = publicPost(await loadDoc(ctx), ctx.params.id);
  if (!post) return fail(404, 'not_found', 'Post not found.');
  return json({ post }, 200, { 'Cache-Control': 'public, max-age=30' });
}
