import { json, fail, readJson } from '../../../_lib/http.js';

export async function onRequestPatch({ params, request, env }) {
  const key = `msg:${params.id}`;
  const msg = await env.PORTFOLIO.get(key, 'json');
  if (!msg) return fail(404, 'not_found', 'That message no longer exists.');
  const body = await readJson(request, 1000).catch(() => ({}));
  msg.read = Boolean(body.read);
  await env.PORTFOLIO.put(key, JSON.stringify(msg), { expirationTtl: 60 * 60 * 24 * 365 });
  return json({ item: msg });
}

export async function onRequestDelete({ params, env }) {
  await env.PORTFOLIO.delete(`msg:${params.id}`);
  return json({ ok: true });
}
