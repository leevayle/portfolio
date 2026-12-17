import { json } from '../../../_lib/http.js';
import { actorOf, logAudit } from '../../../_lib/audit.js';

export async function onRequestDelete({ params, request, env, data }) {
  await env.PORTFOLIO.delete(`cv:${params.id}`);
  await logAudit(env, actorOf(data?.session, request), { action: 'cv.delete', detail: 'Deleted a CV file' });
  return json({ ok: true });
}
