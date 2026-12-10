import { json, requireKV } from '../_lib/http.js';
import { loadDoc } from '../_lib/seo.js';

// Public endpoint: returns the live site content with drafts removed.
export async function onRequestGet(ctx) {
  const bad = requireKV(ctx.env);
  if (bad) return json({ content: null });
  const doc = await loadDoc(ctx);
  if (!doc) return json({ content: null }, 200, { 'Cache-Control': 'public, max-age=20' });

  const live = (list) => (Array.isArray(list) ? list.filter((i) => i.status !== 'draft') : []);
  const out = {
    ...doc,
    projects: live(doc.projects),
    services: live(doc.services),
    // Post bodies can be long, so they load one at a time from /api/post/:id.
    posts: live(doc.posts).map(({ body, pending, ...rest }) => rest),
    cvs: live(doc.cvs),
    about: { ...doc.about, experience: live(doc.about?.experience) },
  };
  return json({ content: out }, 200, { 'Cache-Control': 'public, max-age=20' });
}
