import { json, fail, readJson } from '../../_lib/http.js';
import { validateContent } from '../../_lib/validate.js';
import { contentSectionsForRole } from '../../_lib/roles.js';
import { actorOf, logAudit, summarizeContentChange, unchanged } from '../../_lib/audit.js';
import { defaultContent } from '../../../src/data/defaultContent.js';

export async function onRequestGet({ env, data }) {
  const doc = await env.PORTFOLIO.get('content', 'json') || defaultContent;
  const sections = contentSectionsForRole(data.session.role);
  if (sections) {
    const content = { rev: doc?.rev ?? 0, updatedAt: doc?.updatedAt };
    for (const section of sections) content[section] = doc?.[section];
    return json({ content });
  }
  if (data.session.role === 'messages') {
    return json({ content: { rev: doc?.rev ?? 0, updatedAt: doc?.updatedAt, posts: [] } });
  }
  return json({ content: doc });
}

// Saves the full content document. `rev` guards against two tabs overwriting each other.
export async function onRequestPut({ request, env, data, waitUntil }) {
  let body;
  try {
    body = await readJson(request, 4_000_000);
  } catch {
    return fail(400, 'bad_request', 'The content could not be read or is too large.');
  }
  const submitted = body?.content;
  const stored = await env.PORTFOLIO.get('content', 'json');
  const current = stored || structuredClone(defaultContent);
  const currentRev = current.rev ?? 0;
  if ((submitted?.rev ?? 0) !== currentRev) {
    return fail(409, 'conflict', 'The site was changed somewhere else. Reload to get the latest version.');
  }

  const sections = contentSectionsForRole(data.session.role);
  let next = submitted;
  if (sections) {
    if (!submitted || typeof submitted !== 'object' || sections.some((section) => submitted[section] === undefined)) {
      return fail(400, 'bad_request', 'The content could not be read.');
    }
    next = { ...current, rev: currentRev };
    for (const section of sections) next[section] = submitted[section];
  }
  const problem = validateContent(next);
  if (problem) return fail(422, 'invalid', problem);

  // Saving something identical to what is stored costs no write at all.
  if (stored && unchanged(stored, next)) return json({ content: stored });

  // Keep one backup per day (30 days), taken from the version about to be replaced.
  const today = new Date().toISOString().slice(0, 10);
  if (stored && (current.updatedAt || '').slice(0, 10) !== today) {
    const day = (current.updatedAt || today).slice(0, 10);
    await env.PORTFOLIO.put(`backup:${day}`, JSON.stringify(current), { expirationTtl: 60 * 60 * 24 * 30 });
  }

  next.rev = currentRev + 1;
  next.updatedAt = new Date().toISOString();
  await env.PORTFOLIO.put('content', JSON.stringify(next));

  // Draft edits and autosaves are not events. Publishing, deleting and settings changes are.
  const entries = body.reason === 'restore'
    ? [{ action: 'backup.restore', detail: 'Restored the site from a backup' }]
    : summarizeContentChange(current, next);
  if (entries.length) {
    const logged = logAudit(env, actorOf(data?.session, request), entries);
    if (waitUntil) waitUntil(logged); else await logged;
  }
  return json({ content: next });
}
