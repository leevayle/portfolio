import { json, fail, readJson } from '../../../../_lib/http.js';
import { metaOf } from '../../../../_lib/messages.js';
import { actorOf, logAudit } from '../../../../_lib/audit.js';

function escapeHtml(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildHtml({ body, buttonLabel, buttonUrl, includeOriginal, original }) {
  const paragraphs = String(body || '')
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p style="margin:0 0 14px;line-height:1.6;color:#333">${escapeHtml(p).replace(/\n/g, '<br>')}</p>`)
    .join('');

  let cta = '';
  if (buttonLabel && buttonUrl && /^https?:\/\//i.test(buttonUrl)) {
    cta = `
      <p style="margin:24px 0 8px">
        <a href="${escapeHtml(buttonUrl)}" style="display:inline-block;background:#d9372b;color:#fff;text-decoration:none;padding:12px 20px;font-weight:700;border-radius:4px">
          ${escapeHtml(buttonLabel)}
        </a>
      </p>`;
  }

  let quote = '';
  if (includeOriginal && original) {
    quote = `
      <hr style="border:none;border-top:1px solid #e3e6ea;margin:28px 0 16px" />
      <p style="margin:0 0 8px;font-size:12px;color:#888">Original message from ${escapeHtml(original.name)} &lt;${escapeHtml(original.email)}&gt;</p>
      <blockquote style="margin:0;padding:12px 16px;border-left:3px solid #e3e6ea;color:#555;font-size:14px;line-height:1.5">
        ${escapeHtml(original.message || '').replace(/\n/g, '<br>')}
      </blockquote>`;
  }

  return `<!DOCTYPE html>
<html><body style="font-family:system-ui,Segoe UI,sans-serif;background:#f6f7f8;padding:24px">
  <div style="max-width:560px;margin:0 auto;background:#fff;border:1px solid #e3e6ea;padding:28px 24px">
    ${paragraphs}
    ${cta}
    ${quote}
  </div>
</body></html>`;
}

export async function onRequestPost({ request, env, params, data: ctxData }) {
  if (!env.RESEND_API_KEY) {
    return fail(503, 'not_configured', 'Add RESEND_API_KEY in Cloudflare secrets to send email from the app. See SECURITY.md.');
  }

  const id = params?.id;
  if (!id) return fail(400, 'bad_request', 'Missing message id.');

  let body;
  try {
    body = await readJson(request, 50_000);
  } catch {
    return fail(400, 'bad_request', 'Invalid JSON.');
  }

  const to = String(body.to || '').trim();
  const subject = String(body.subject || '').trim().slice(0, 200);
  const textBody = String(body.body || '').trim().slice(0, 20_000);
  const buttonLabel = String(body.buttonLabel || '').trim().slice(0, 80);
  const buttonUrl = String(body.buttonUrl || '').trim().slice(0, 500);
  const includeOriginal = Boolean(body.includeOriginal);

  if (!to || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to)) {
    return fail(422, 'invalid', 'Enter a valid recipient email.');
  }
  if (!subject) return fail(422, 'invalid', 'Add a subject.');
  if (textBody.length < 2) return fail(422, 'invalid', 'Write a message body.');

  // Load original for quote + sanity
  let original = null;
  try {
    original = await env.PORTFOLIO.get(`msg:${id}`, 'json');
  } catch { /* optional */ }

  const from = env.NOTIFY_FROM || 'Portfolio <onboarding@resend.dev>';
  const html = buildHtml({
    body: textBody,
    buttonLabel,
    buttonUrl,
    includeOriginal,
    original: original || { name: '', email: to, message: '' },
  });

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to: [to],
      subject,
      text: textBody + (includeOriginal && original?.message ? `\n\n---\nOriginal:\n${original.message}` : ''),
      html,
      reply_to: env.NOTIFY_EMAIL || undefined,
    }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    const msg = err?.message || `Resend error (${res.status})`;
    return fail(502, 'send_failed', msg);
  }

  const sent = await res.json().catch(() => ({}));

  // Store a lightweight reply log on the message if present
  if (original) {
    original.replies = original.replies || [];
    original.replies.push({
      at: new Date().toISOString(),
      subject,
      to,
      preview: textBody.slice(0, 160),
      resendId: sent?.id || '',
    });
    try {
      // Keep the key's metadata, or the inbox would have to read every message in full again.
      await env.PORTFOLIO.put(`msg:${id}`, JSON.stringify(original), {
        expirationTtl: 60 * 60 * 24 * 365,
        metadata: metaOf(original),
      });
    } catch { /* non-fatal */ }
  }

  await logAudit(env, actorOf(ctxData?.session, request), { action: 'message.reply', detail: `Replied to ${to}` });
  return json({ ok: true, id: sent?.id || null });
}
