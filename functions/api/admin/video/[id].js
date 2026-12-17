import { json } from '../../../_lib/http.js';
import { actorOf, logAudit } from '../../../_lib/audit.js';

export async function onRequestDelete({ params, request, env, data }) {
  await env.PORTFOLIO.delete(`vid:${params.id}`);
  await logAudit(env, actorOf(data?.session, request), { action: 'video.delete', detail: 'Deleted a video' });
  return json({ ok: true });
}
