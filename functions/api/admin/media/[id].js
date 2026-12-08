import { json } from '../../../_lib/http.js';

export async function onRequestDelete({ params, env }) {
  await env.PORTFOLIO.delete(`img:${params.id}`);
  return json({ ok: true });
}
