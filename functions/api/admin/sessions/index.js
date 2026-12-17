import { json } from '../../../_lib/http.js';
import { clearCookie } from '../../../_lib/auth.js';
import { actorOf, logAudit } from '../../../_lib/audit.js';

export async function onRequestGet({ env, data }) {
  const items = [];
  let cursor;
  do {
    const page = await env.PORTFOLIO.list({ prefix: 'sess:', cursor, limit: 1000 });
    for (const k of page.keys) if (k.metadata) items.push({ ...k.metadata, current: k.metadata.id === data.session.id });
    cursor = page.list_complete ? undefined : page.cursor;
  } while (cursor);
  items.sort((a, b) => b.lastSeen.localeCompare(a.lastSeen));
  return json({ items });
}

// DELETE /api/admin/sessions?scope=others  signs out every other device
// DELETE /api/admin/sessions?scope=all     signs out everywhere, including this one
export async function onRequestDelete({ request, env, data }) {
  const scope = new URL(request.url).searchParams.get('scope') === 'all' ? 'all' : 'others';
  const page = await env.PORTFOLIO.list({ prefix: 'sess:', limit: 1000 });
  let revoked = 0;
  for (const k of page.keys) {
    if (scope === 'others' && k.name === `sess:${data.session.id}`) continue;
    await env.PORTFOLIO.delete(k.name);
    revoked++;
  }
  await logAudit(env, actorOf(data.session, request), { action: 'session.revoke', detail: scope === 'all' ? `Signed out all ${revoked} sessions` : `Signed out ${revoked} other ${revoked === 1 ? 'session' : 'sessions'}` });
  return json({ ok: true, revoked }, 200, scope === 'all' ? { 'Set-Cookie': clearCookie() } : {});
}
