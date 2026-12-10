import { json } from '../../../_lib/http.js';

// One list call returns everything the inbox needs (name, subject, preview, read flag) from key
// metadata, so showing the inbox costs no extra reads. Older messages without metadata are read in full.
export async function onRequestGet({ env }) {
  const list = await env.PORTFOLIO.list({ prefix: 'msg:', limit: 200 });
  const items = (
    await Promise.all(
      list.keys.map(async (k) => {
        const m = k.metadata;
        if (m?.id) return { id: m.id, name: m.name, email: m.email, subject: m.subject, createdAt: m.createdAt, read: m.read, message: m.preview, partial: true };
        return env.PORTFOLIO.get(k.name, 'json');
      })
    )
  ).filter(Boolean);
  items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return json({ items });
}
