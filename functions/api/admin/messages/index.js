import { json } from '../../../_lib/http.js';

export async function onRequestGet({ env }) {
  const list = await env.PORTFOLIO.list({ prefix: 'msg:', limit: 200 });
  const items = (
    await Promise.all(list.keys.map((k) => env.PORTFOLIO.get(k.name, 'json')))
  ).filter(Boolean);
  items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return json({ items });
}
