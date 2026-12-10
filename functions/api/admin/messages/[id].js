import { json, fail, readJson } from '../../../_lib/http.js';
import { metaOf } from '../../../_lib/messages.js';

const TTL = 60 * 60 * 24 * 365;

export async function onRequestGet({ params, env }) {
  const msg = await env.PORTFOLIO.get(`msg:${params.id}`, 'json');
  if (!msg) return fail(404, 'not_found', 'That message no longer exists.');
  return json({ item: msg });
}

export async function onRequestPatch({ params, request, env }) {
  const key = `msg:${params.id}`;
  const msg = await env.PORTFOLIO.get(key, 'json');
  if (!msg) return fail(404, 'not_found', 'That message no longer exists.');
  const body = await readJson(request, 1000).catch(() => ({}));
  msg.read = Boolean(body.read);
  await env.PORTFOLIO.put(key, JSON.stringify(msg), { expirationTtl: TTL, metadata: metaOf(msg) });
  return json({ item: msg });
}

export async function onRequestDelete({ params, env }) {
  await env.PORTFOLIO.delete(`msg:${params.id}`);
  return json({ ok: true });
}
