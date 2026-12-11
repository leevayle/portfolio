import { json, requireKV, readJson } from '../_lib/http.js';

const KEY = 'analytics:v1';
const MAX_EVENTS = 400;
const MAX_DOWNLOADS = 100;

function clientIp(request) {
  return (
    request.headers.get('CF-Connecting-IP') ||
    request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim() ||
    request.headers.get('X-Real-IP') ||
    ''
  );
}

function clientCountry(request, cf) {
  return (cf && cf.country) || request.headers.get('CF-IPCountry') || '';
}

function clientCity(cf) {
  return (cf && (cf.city || cf.region)) || '';
}

async function loadStore(kv) {
  try {
    const raw = await kv.get(KEY, 'json');
    if (raw && typeof raw === 'object') return raw;
  } catch { /* ignore */ }
  return {
    events: [],
    downloads: [],
    totals: { visits: 0, uniqueIps: 0, uniqueDevices: 0, downloads: 0, projectViews: 0 },
    byPath: {},
    byCountry: {},
    byDevice: {},
    ips: {},
    devices: {},
  };
}

function deviceLabel(ua = '') {
  const browser = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox'
    : /Chrome\//.test(ua) || /CriOS\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Browser';
  const os = /Windows/.test(ua) ? 'Windows' : /Android/.test(ua) ? 'Android' : /iPhone|iPad|iPod/.test(ua) ? 'iOS'
    : /Mac OS X|Macintosh/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : 'Unknown';
  return `${browser} on ${os}`;
}

export async function onRequestPost(ctx) {
  const bad = requireKV(ctx.env);
  if (bad) return bad;

  let body;
  try {
    body = await readJson(ctx.request, 8000);
  } catch {
    return json({ ok: false }, 400);
  }

  const path = String(body.path || '/').slice(0, 300);
  const type = ['view', 'download', 'project'].includes(body.type) ? body.type : 'view';
  const ua = String(body.ua || ctx.request.headers.get('User-Agent') || '').slice(0, 400);
  const referrer = String(body.referrer || '').slice(0, 400);
  const cvId = String(body.cvId || '').slice(0, 80);
  const cvLabel = String(body.cvLabel || '').slice(0, 120);
  const projectId = String(body.projectId || '').slice(0, 80);
  // Client-generated stable id (localStorage). Prefer this over IP for "unique devices".
  const deviceId = String(body.deviceId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);

  const ip = clientIp(ctx.request).slice(0, 64);
  const country = clientCountry(ctx.request, ctx.request.cf).slice(0, 8);
  const city = clientCity(ctx.request.cf).slice(0, 80);
  const at = new Date().toISOString();
  const device = deviceLabel(ua);

  const store = await loadStore(ctx.env.PORTFOLIO);

  const event = { at, path, type, ip, country, city, ua, referrer, device, deviceId, cvId, cvLabel, projectId };
  store.events = [event, ...(store.events || [])].slice(0, MAX_EVENTS);

  store.totals = store.totals || { visits: 0, uniqueIps: 0, uniqueDevices: 0, downloads: 0, projectViews: 0 };
  store.byPath = store.byPath || {};
  store.byCountry = store.byCountry || {};
  store.byDevice = store.byDevice || {};
  store.ips = store.ips || {};
  store.devices = store.devices || {};

  const bumpUnique = () => {
    if (deviceId) {
      if (!store.devices[deviceId]) {
        store.devices[deviceId] = 1;
        store.totals.uniqueDevices = (store.totals.uniqueDevices || 0) + 1;
      } else {
        store.devices[deviceId] += 1;
      }
    }
    if (ip && !store.ips[ip]) {
      store.ips[ip] = 1;
      store.totals.uniqueIps = (store.totals.uniqueIps || 0) + 1;
    } else if (ip) {
      store.ips[ip] = (store.ips[ip] || 0) + 1;
    }
  };

  if (type === 'view' || type === 'project') {
    store.totals.visits = (store.totals.visits || 0) + 1;
    store.byPath[path] = (store.byPath[path] || 0) + 1;
    if (country) store.byCountry[country] = (store.byCountry[country] || 0) + 1;
    store.byDevice[device] = (store.byDevice[device] || 0) + 1;
    bumpUnique();
    if (type === 'project') store.totals.projectViews = (store.totals.projectViews || 0) + 1;
  }

  if (type === 'download') {
    store.totals.downloads = (store.totals.downloads || 0) + 1;
    store.downloads = [
      { at, ip, country, city, device, deviceId, cvId, cvLabel, ua, path },
      ...(store.downloads || []),
    ].slice(0, MAX_DOWNLOADS);
    store.byDevice[device] = (store.byDevice[device] || 0) + 1;
    if (country) store.byCountry[country] = (store.byCountry[country] || 0) + 1;
    bumpUnique();
  }

  // Keep maps from growing forever
  for (const [mapKey, limit] of [['ips', 2000], ['devices', 2000]]) {
    const keys = Object.keys(store[mapKey] || {});
    if (keys.length > limit) {
      const keep = {};
      keys.slice(-(limit - 500)).forEach((k) => { keep[k] = store[mapKey][k]; });
      store[mapKey] = keep;
    }
  }

  try {
    await ctx.env.PORTFOLIO.put(KEY, JSON.stringify(store));
  } catch {
    return json({ ok: false }, 500);
  }

  return json({ ok: true });
}

export async function onRequestOptions() {
  return new Response(null, { status: 204, headers: { 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' } });
}
