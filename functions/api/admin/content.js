import { json, fail, readJson } from '../../_lib/http.js';
import { validateContent } from '../../_lib/validate.js';

export async function onRequestGet({ env }) {
  const doc = await env.PORTFOLIO.get('content', 'json');
  return json({ content: doc });
}

// Saves the full content document. `rev` guards against two tabs overwriting each other.
export async function onRequestPut({ request, env }) {
  let body;
  try {
    body = await readJson(request, 4_000_000);
  } catch {
    return fail(400, 'bad_request', 'The content could not be read or is too large.');
  }
  const next = body?.content;
  const problem = validateContent(next);
  if (problem) return fail(422, 'invalid', problem);

  const current = await env.PORTFOLIO.get('content', 'json');
  const currentRev = current?.rev ?? 0;
  if ((next.rev ?? 0) !== currentRev) {
    return fail(409, 'conflict', 'The site was changed somewhere else. Reload to get the latest version.');
  }

  // Keep one backup per day (30 days), taken from the version about to be replaced.
  const today = new Date().toISOString().slice(0, 10);
  if (current && (current.updatedAt || '').slice(0, 10) !== today) {
    const day = (current.updatedAt || today).slice(0, 10);
    await env.PORTFOLIO.put(`backup:${day}`, JSON.stringify(current), { expirationTtl: 60 * 60 * 24 * 30 });
  }

  next.rev = currentRev + 1;
  next.updatedAt = new Date().toISOString();
  await env.PORTFOLIO.put('content', JSON.stringify(next));
  return json({ content: next });
}
