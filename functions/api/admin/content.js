import { json, fail, readJson } from '../../_lib/http.js';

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
  if (!next || typeof next !== 'object' || !Array.isArray(next.projects) || !Array.isArray(next.services)) {
    return fail(422, 'invalid', 'The content is missing required sections.');
  }

  const current = await env.PORTFOLIO.get('content', 'json');
  const currentRev = current?.rev ?? 0;
  if ((next.rev ?? 0) !== currentRev) {
    return fail(409, 'conflict', 'The site was changed somewhere else. Reload to get the latest version.');
  }
  next.rev = currentRev + 1;
  next.updatedAt = new Date().toISOString();
  await env.PORTFOLIO.put('content', JSON.stringify(next));
  return json({ content: next });
}
