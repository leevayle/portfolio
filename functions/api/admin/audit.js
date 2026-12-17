import { json } from '../../_lib/http.js';
import { readAudit } from '../../_lib/audit.js';

// GET /api/admin/audit?limit=5  returns the most recent entries, newest first.
export async function onRequestGet({ request, env }) {
  const limit = Math.min(300, Math.max(1, Number(new URL(request.url).searchParams.get('limit')) || 100));
  const log = await readAudit(env);
  return json({ items: log.slice(0, limit), total: log.length });
}
