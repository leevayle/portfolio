import { json } from '../../../_lib/http.js';

export async function onRequestDelete({ params, env }) {
  await env.PORTFOLIO.delete(`vid:${params.id}`);
  return json({ ok: true });
}
