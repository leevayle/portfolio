import { json, fail, readJson, requireKV } from '../_lib/http.js';

const clean = (v, max) => String(v ?? '').trim().slice(0, max);

export async function onRequestPost({ request, env }) {
  const bad = requireKV(env);
  if (bad) return bad;

  let body;
  try {
    body = await readJson(request, 20_000);
  } catch {
    return fail(400, 'bad_request', 'The message could not be read.');
  }

  // Hidden field that people never fill in but bots do.
  if (body.website) return json({ ok: true });

  const msg = {
    name: clean(body.name, 120),
    email: clean(body.email, 200),
    subject: clean(body.subject, 200),
    message: clean(body.message, 5000),
  };
  if (!msg.name || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(msg.email) || msg.message.length < 5) {
    return fail(422, 'invalid', 'Add your name, a valid email and a message.');
  }

  const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const record = { id, ...msg, createdAt: new Date().toISOString(), read: false };
  await env.PORTFOLIO.put(`msg:${id}`, JSON.stringify(record), {
    expirationTtl: 60 * 60 * 24 * 365, // keep for a year
  });
  return json({ ok: true });
}
