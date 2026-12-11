import { json, fail } from '../../_lib/http.js';

const KEY = 'analytics:v1';

async function loadStore(kv) {
  try {
    const raw = await kv.get(KEY, 'json');
    if (raw && typeof raw === 'object') return raw;
  } catch { /* ignore */ }
  return {
    events: [],
    downloads: [],
    totals: { visits: 0, uniqueIps: 0, downloads: 0, projectViews: 0 },
    byPath: {},
    byCountry: {},
    byDevice: {},
  };
}

export async function onRequestGet({ env }) {
  const store = await loadStore(env.PORTFOLIO);
  // Do not send the full ips map to the client
  return json({
    events: store.events || [],
    downloads: store.downloads || [],
    totals: store.totals || { visits: 0, uniqueIps: 0, downloads: 0, projectViews: 0 },
    byPath: store.byPath || {},
    byCountry: store.byCountry || {},
    byDevice: store.byDevice || {},
  });
}

export async function onRequestDelete({ env }) {
  try {
    await env.PORTFOLIO.delete(KEY);
  } catch (e) {
    return fail(500, 'error', String(e?.message || e));
  }
  return json({ ok: true });
}
