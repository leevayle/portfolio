import { getDeviceId } from './util.js';

// Visit statistics, sent as cheaply as possible: everything a visitor does is collected here and
// sent in ONE request when they leave (or after 90 seconds), instead of one request per page.
// Each page is counted once per browser session, and admin or preview pages are never counted.

const queue = [];
let timer = 0;
let seen;

function sessionSeen() {
  if (seen) return seen;
  try {
    seen = new Set(JSON.parse(sessionStorage.getItem('lv-seen') || '[]'));
  } catch {
    seen = new Set();
  }
  return seen;
}
const remember = () => {
  try {
    sessionStorage.setItem('lv-seen', JSON.stringify([...sessionSeen()]));
  } catch { /* storage blocked */ }
};

export function flush() {
  clearTimeout(timer);
  timer = 0;
  if (!queue.length) return;
  const body = JSON.stringify({ events: queue.splice(0, 20), deviceId: getDeviceId(), referrer: document.referrer || '' });
  const sent = navigator.sendBeacon?.('/api/track', new Blob([body], { type: 'application/json' }));
  if (!sent) fetch('/api/track', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true }).catch(() => {});
}

const schedule = () => {
  if (!timer) timer = setTimeout(flush, 90_000);
};

export function trackView(path) {
  if (path.startsWith('/admin') || path.startsWith('/preview')) return;
  const seenPaths = sessionSeen();
  if (seenPaths.has(path)) return;
  seenPaths.add(path);
  remember();
  const isProject = path.startsWith('/portfolio/');
  queue.push({ type: isProject ? 'project' : 'view', path, projectId: isProject ? path.split('/').pop() : '' });
  schedule();
}

export function trackDownload({ cvId, cvLabel, path }) {
  queue.push({ type: 'download', path, cvId, cvLabel });
  flush(); // a download is rare and worth keeping even if the visitor leaves right away
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && flush());
  window.addEventListener('pagehide', flush);
}
