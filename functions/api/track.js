import { json, requireKV, readJson, sameOrigin } from '../_lib/http.js';
import {
  ANALYTICS_KEY, BOT_UA, DAILY_WRITE_BUDGET, KNOWN_PATH, MAX_DOWNLOADS, MAX_EVENTS, MAX_MAP, MAX_PATHS, budgetLeft, emptyStore,
} from '../_lib/analytics.js';

const clientIp = (request) => request.headers.get('CF-Connecting-IP') || request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim() || '';

function deviceLabel(ua = '') {
  const browser = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox'
    : /Chrome\//.test(ua) || /CriOS\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Browser';
  const os = /Windows/.test(ua) ? 'Windows' : /Android/.test(ua) ? 'Android' : /iPhone|iPad|iPod/.test(ua) ? 'iOS'
    : /Mac OS X|Macintosh/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : 'Unknown';
  return `${browser} on ${os}`;
}

// Keeps a counter map from growing without limit by dropping its smallest entries.
function trim(map, limit) {
  const keys = Object.keys(map);
  if (keys.length <= limit) return map;
  return Object.fromEntries(Object.entries(map).sort((a, b) => b[1] - a[1]).slice(0, Math.floor(limit * 0.8)));
}

// The page sends everything a visitor did in one go (when they leave), so a whole visit costs one write.
export async function onRequestPost(ctx) {
  const { request, env } = ctx;
  const bad = requireKV(env);
  if (bad) return bad;
  if (!sameOrigin(request)) return json({ ok: false }, 403);

  const ua = (request.headers.get('User-Agent') || '').slice(0, 400);
  if (!ua || BOT_UA.test(ua)) return json({ ok: true, skipped: 'bot' });

  let body;
  try {
    body = await readJson(request, 8000);
  } catch {
    return json({ ok: false }, 400);
  }

  const incoming = Array.isArray(body.events) ? body.events : body.type ? [body] : [];
  const events = incoming
    .slice(0, 20)
    .map((e) => ({
      type: ['view', 'download', 'project'].includes(e?.type) ? e.type : '',
      path: String(e?.path || ''),
      cvId: String(e?.cvId || '').slice(0, 80),
      cvLabel: String(e?.cvLabel || '').slice(0, 120),
      projectId: String(e?.projectId || '').slice(0, 80),
    }))
    .filter((e) => e.type && KNOWN_PATH.test(e.path));
  if (!events.length) return json({ ok: true });

  const referrer = String(body.referrer || '').slice(0, 300);
  const deviceId = String(body.deviceId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  const ip = clientIp(request).slice(0, 64);
  const cf = request.cf || {};
  const country = String(cf.country || request.headers.get('CF-IPCountry') || '').slice(0, 8);
  const city = String(cf.city || cf.region || '').slice(0, 80);
  const device = deviceLabel(ua);
  const now = new Date();
  const at = now.toISOString();
  const today = at.slice(0, 10);

  let store;
  try {
    store = (await env.PORTFOLIO.get(ANALYTICS_KEY, 'json')) || emptyStore();
  } catch {
    store = emptyStore();
  }
  // Out of today's recording allowance: do nothing at all (no write), so the admin always keeps its own writes.
  if (budgetLeft(store, today) <= 0) return json({ ok: true, limited: true });

  const base = emptyStore();
  for (const k of Object.keys(base)) if (store[k] === undefined) store[k] = base[k];

  // One person reloading the same page is one view.
  const who = deviceId || ip;
  const recent = store.events.slice(0, 60);
  const fresh = events.filter((e) => e.type === 'download' || !recent.some((r) => (r.deviceId || r.ip) === who && r.path === e.path && r.type === e.type && now - new Date(r.at) < 30 * 60 * 1000));
  if (!fresh.length) return json({ ok: true, duplicate: true });

  const unique = () => {
    if (deviceId) {
      if (!store.devices[deviceId]) store.totals.uniqueDevices += 1;
      store.devices[deviceId] = (store.devices[deviceId] || 0) + 1;
    }
    if (ip) {
      if (!store.ips[ip]) store.totals.uniqueIps += 1;
      store.ips[ip] = (store.ips[ip] || 0) + 1;
    }
  };

  for (const e of fresh) {
    store.events.unshift({ at, path: e.path, type: e.type, ip, country, city, ua, referrer, device, deviceId, cvId: e.cvId, cvLabel: e.cvLabel, projectId: e.projectId });
    if (e.type === 'download') {
      store.totals.downloads += 1;
      store.downloads.unshift({ at, ip, country, city, device, deviceId, cvId: e.cvId, cvLabel: e.cvLabel, ua, path: e.path });
    } else {
      store.totals.visits += 1;
      store.byPath[e.path] = (store.byPath[e.path] || 0) + 1;
      if (e.type === 'project') store.totals.projectViews += 1;
    }
    if (country) store.byCountry[country] = (store.byCountry[country] || 0) + 1;
    store.byDevice[device] = (store.byDevice[device] || 0) + 1;
    unique();
  }
  store.events = store.events.slice(0, MAX_EVENTS);
  store.downloads = store.downloads.slice(0, MAX_DOWNLOADS);
  store.ips = trim(store.ips, MAX_MAP);
  store.devices = trim(store.devices, MAX_MAP);
  store.byPath = trim(store.byPath, MAX_PATHS);
  store.budget = { day: today, writes: (store.budget?.day === today ? store.budget.writes : 0) + 1 };

  try {
    await env.PORTFOLIO.put(ANALYTICS_KEY, JSON.stringify(store));
  } catch {
    return json({ ok: false }, 503);
  }
  return json({ ok: true, limit: DAILY_WRITE_BUDGET });
}
