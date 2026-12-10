import { json, fail, readJson, requireKV, sameOrigin } from '../_lib/http.js';
import { metaOf } from '../_lib/messages.js';

const clean = (v, max) => String(v ?? '').trim().slice(0, max);

async function turnstileOk(env, token, ip) {
  if (!env.TURNSTILE_SECRET) return true; // not switched on
  if (!token) return false;
  try {
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body: new URLSearchParams({ secret: env.TURNSTILE_SECRET, response: token, remoteip: ip || '' }),
    });
    return (await res.json()).success === true;
  } catch {
    return false;
  }
}

export async function onRequestPost({ request, env, waitUntil }) {
  const bad = requireKV(env);
  if (bad) return bad;
  if (!sameOrigin(request)) return fail(403, 'bad_origin', 'Request blocked.');

  let body;
  try {
    body = await readJson(request, 20_000);
  } catch {
    return fail(400, 'bad_request', 'The message could not be read.');
  }

  // Bots fill the hidden field, and send the form faster than a person can type it.
  if (body.website) return json({ ok: true });
  if (Number(body.elapsed) < 3000) return fail(429, 'too_fast', 'That was very quick. Wait a moment and send again.');

  const ip = request.headers.get('CF-Connecting-IP') || '';
  if (!(await turnstileOk(env, body.turnstileToken, ip))) {
    return fail(403, 'captcha', 'The spam check did not pass. Refresh the page and try again.');
  }

  const msg = {
    name: clean(body.name, 120),
    email: clean(body.email, 200),
    subject: clean(body.subject, 200).replace(/[\r\n]+/g, ' '),
    message: clean(body.message, 5000),
  };
  if (!msg.name || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(msg.email) || msg.message.length < 5) {
    return fail(422, 'invalid', 'Add your name, a valid email and a message.');
  }

  const id = `${Date.now().toString(36)}${crypto.randomUUID().slice(0, 6).replace(/-/g, '')}`;
  const record = { id, ...msg, createdAt: new Date().toISOString(), read: false };
  await env.PORTFOLIO.put(`msg:${id}`, JSON.stringify(record), {
    expirationTtl: 60 * 60 * 24 * 365, // keep for a year
    metadata: metaOf(record),
  });

  // Optional email alert (Resend). Does nothing unless RESEND_API_KEY and NOTIFY_EMAIL are set.
  if (env.RESEND_API_KEY && env.NOTIFY_EMAIL) {
    const send = fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: env.NOTIFY_FROM || 'Portfolio <onboarding@resend.dev>',
        to: [env.NOTIFY_EMAIL],
        reply_to: msg.email,
        subject: `New message from ${msg.name}${msg.subject ? `: ${msg.subject}` : ''}`.slice(0, 200),
        text: `${msg.name} <${msg.email}>\n\n${msg.message}`,
      }),
    }).catch(() => {});
    if (waitUntil) waitUntil(send);
  }
  return json({ ok: true });
}
