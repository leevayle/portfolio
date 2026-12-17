import { json, fail } from '../../_lib/http.js';
import { ANALYTICS_KEY, DAILY_WRITE_BUDGET, budgetLeft, emptyStore } from '../../_lib/analytics.js';
import { actorOf, logAudit, readAudit } from '../../_lib/audit.js';

export async function onRequestGet({ env }) {
  let store = null;
  try {
    store = await env.PORTFOLIO.get(ANALYTICS_KEY, 'json');
  } catch { /* fall through to empty */ }
  store = store && typeof store === 'object' ? store : emptyStore();
  const today = new Date().toISOString().slice(0, 10);
  const audit = await readAudit(env).catch(() => []);
  // The full ip and device maps stay on the server.
  return json({
    events: store.events || [],
    downloads: store.downloads || [],
    totals: store.totals || emptyStore().totals,
    byPath: store.byPath || {},
    byCountry: store.byCountry || {},
    byDevice: store.byDevice || {},
    audit: audit.slice(0, 5),
    auditTotal: audit.length,
    recording: { dailyLimit: DAILY_WRITE_BUDGET, leftToday: budgetLeft(store, today), limited: budgetLeft(store, today) <= 0 },
  });
}

export async function onRequestDelete({ request, env, data }) {
  try {
    await env.PORTFOLIO.delete(ANALYTICS_KEY);
  } catch (e) {
    return fail(500, 'error', String(e?.message || e));
  }
  await logAudit(env, actorOf(data?.session, request), { action: 'analytics.clear', detail: 'Cleared all visitor statistics' });
  return json({ ok: true });
}
