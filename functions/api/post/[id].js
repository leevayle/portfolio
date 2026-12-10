import { json, fail } from '../../_lib/http.js';
import { loadDoc } from '../../_lib/seo.js';

// Public: one published journal post, including its body.
export async function onRequestGet(ctx) {
  const { params, env } = ctx;
  if (!env.PORTFOLIO) return fail(404, 'not_found', 'Post not found.');
  const doc = await loadDoc(ctx);
  const post = doc?.posts?.find((p) => p.id === params.id && p.status !== 'draft');
  if (!post) return fail(404, 'not_found', 'Post not found.');
  const { pending, ...visible } = post; // unpublished edits never go public
  return json({ post: visible }, 200, { 'Cache-Control': 'public, max-age=20' });
}
