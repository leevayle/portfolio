import { json } from '../../../_lib/http.js';

export async function onRequestGet({ env }) {
  const page = await env.PORTFOLIO.list({ prefix: 'backup:', limit: 100 });
  const items = page.keys.map((k) => ({ date: k.name.slice(7) })).sort((a, b) => b.date.localeCompare(a.date));
  return json({ items });
}
