import { json, fail, readJson, requireKV, sameOrigin } from '../_lib/http.js';
import { configProblem, createSession, passwordMatches } from '../_lib/auth.js';

export async function onRequestPost({ request, env }) {
  const problem = configProblem(env);
  if (problem) return fail(503, 'not_configured', problem);
  const noKv = requireKV(env);
  if (noKv) return noKv;
  if (!sameOrigin(request)) return fail(403, 'bad_origin', 'Request blocked.');

  let body;
  try {
    body = await readJson(request, 2000);
  } catch {
    return fail(400, 'bad_request', 'Send the password as JSON.');
  }
  const ok = await passwordMatches(env, body?.password ?? '');
  if (!ok) {
    // No counters are stored here on purpose: anyone on the internet can fail a login, and
    // every KV write they cause would use up your free daily quota. Use a Cloudflare rate-limit
    // rule on /api/login instead (see SECURITY.md).
    await new Promise((r) => setTimeout(r, 800));
    return fail(401, 'wrong_password', 'That password is not right.');
  }
  return json({ ok: true }, 200, { 'Set-Cookie': await createSession(env, request) });
}
