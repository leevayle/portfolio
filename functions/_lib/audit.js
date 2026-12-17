// A short, readable record of important admin actions: who did what, and when.
// It is written only for meaningful events (never for autosaves or reads), so it costs very
// little of the free daily storage allowance.

const KEY = 'audit:log';
const MAX = 300;

export const actorOf = (session, request) => ({
  name: session?.name || '',
  email: session?.email || '',
  role: session?.role || '',
  ip: request?.headers?.get('CF-Connecting-IP') || session?.ip || '',
});

export async function logAudit(env, actor, entries) {
  const list = (Array.isArray(entries) ? entries : [entries]).filter(Boolean);
  if (!list.length || !env?.PORTFOLIO) return;
  try {
    const raw = await env.PORTFOLIO.get(KEY, 'json');
    const log = Array.isArray(raw) ? raw : [];
    const at = new Date().toISOString();
    const added = list.map((e) => ({
      at,
      actor: { name: actor?.name || '', email: actor?.email || '', role: actor?.role || '' },
      ip: actor?.ip || '',
      action: e.action,
      detail: String(e.detail || '').slice(0, 200),
    }));
    await env.PORTFOLIO.put(KEY, JSON.stringify([...added.reverse(), ...log].slice(0, MAX)));
  } catch {
    // Never let logging break the action itself.
  }
}

export async function readAudit(env) {
  const raw = await env.PORTFOLIO.get(KEY, 'json');
  return Array.isArray(raw) ? raw : [];
}

// ---- Turning a content save into readable entries ----------------------------------------------

function stable(value) {
  if (Array.isArray(value)) return value.map(stable);
  if (value && typeof value === 'object') return Object.fromEntries(Object.keys(value).sort().map((k) => [k, stable(value[k])]));
  return value;
}
const same = (a, b) => JSON.stringify(stable(a)) === JSON.stringify(stable(b));

// Is the document the same apart from its revision stamps?
export const unchanged = (a, b) => same({ ...a, rev: 0, updatedAt: '' }, { ...b, rev: 0, updatedAt: '' });

const LABELS = { projects: 'project', services: 'service', cvs: 'CV', posts: 'post' };
const nameOf = (item) => `“${item.title || 'Untitled'}”`;
const liveFields = (item) => { const { pending, ...rest } = item; return rest; }; // unpublished edits are not an event

export function summarizeContentChange(prev, next) {
  const out = [];
  for (const section of ['projects', 'services', 'cvs', 'posts']) {
    const before = new Map((prev?.[section] || []).map((i) => [i.id, i]));
    const after = new Map((next?.[section] || []).map((i) => [i.id, i]));
    const label = LABELS[section];
    for (const [id, item] of after) {
      const old = before.get(id);
      if (!old) {
        if (item.status !== 'draft') out.push({ action: 'content.publish', detail: `Published ${label} ${nameOf(item)}` });
        continue;
      }
      if (old.status === 'draft' && item.status !== 'draft') out.push({ action: 'content.publish', detail: `Published ${label} ${nameOf(item)}` });
      else if (old.status !== 'draft' && item.status === 'draft') out.push({ action: 'content.unpublish', detail: `Unpublished ${label} ${nameOf(item)}` });
      else if (item.status !== 'draft' && !same(liveFields(old), liveFields(item))) out.push({ action: 'content.update', detail: `Edited ${label} ${nameOf(item)}` });
    }
    for (const [id, item] of before) if (!after.has(id)) out.push({ action: 'content.delete', detail: `Deleted ${label} ${nameOf(item)}` });
  }
  if (!same(prev?.about, next?.about)) out.push({ action: 'content.update', detail: 'Updated the About page' });
  if (!same(prev?.categories, next?.categories)) out.push({ action: 'content.update', detail: 'Updated project categories' });
  if (!same(prev?.site, next?.site)) out.push({ action: 'settings.update', detail: 'Updated site settings' });
  if (out.length > 8) return [{ action: 'content.update', detail: `Made ${out.length} changes to the site` }];
  return out;
}
