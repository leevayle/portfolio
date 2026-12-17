import { json } from '../../../_lib/http.js';
import { clearCookie } from '../../../_lib/auth.js';
import { actorOf, logAudit } from '../../../_lib/audit.js';

export async function onRequestDelete({ params, request, env, data }) {
  await env.PORTFOLIO.delete(`sess:${params.id}`);
  const self = params.id === data.session.id;
  await logAudit(env, actorOf(data.session, request), { action: 'session.revoke', detail: self ? 'Signed out this device' : 'Signed out another session' });
  return json({ ok: true, self }, 200, self ? { 'Set-Cookie': clearCookie() } : {});
}
