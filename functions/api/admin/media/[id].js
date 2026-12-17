import { json } from '../../../_lib/http.js';
import { actorOf, logAudit } from '../../../_lib/audit.js';

export async function onRequestDelete({ params, request, env, data }) {
  await env.PORTFOLIO.delete(`img:${params.id}`);
  await logAudit(env, actorOf(data?.session, request), { action: 'media.delete', detail: 'Deleted an image' });
  return json({ ok: true });
}
