import { actorOf, logAudit } from '../_lib/audit.js';
import { json, fail, readJson, requireKV, sameOrigin } from '../_lib/http.js';
import { configProblem, createSession, authenticate } from '../_lib/auth.js';

export async function onRequestPost({ request, env }) {
  const problem = configProblem(env);
  if (problem) return fail(503, 'not_configured', problem);
  const noKv = requireKV(env);
  if (noKv) return noKv;
  if (!sameOrigin(request)) return fail(403, 'bad_origin', 'Request blocked.');

  let body;
  try {
    body = await readJson(request, 4000);
  } catch {
    return fail(400, 'bad_request', 'Send email and password as JSON.');
  }

  const email = body?.email ?? '';
  const password = body?.password ?? '';
  if (!password) {
    return fail(400, 'bad_request', 'Enter your password.');
  }

  const result = await authenticate(env, email, password);
  if (!result.ok) {
    await new Promise((r) => setTimeout(r, 800));
    return fail(401, 'wrong_password', 'Email or password is not right.');
  }

  await logAudit(env, { ...result.user, ip: request.headers.get('CF-Connecting-IP') || '' }, { action: 'auth.login', detail: 'Signed in to the admin' });
  return json(
    { ok: true, user: { email: result.user.email, name: result.user.name, role: result.user.role } },
    200,
    { 'Set-Cookie': await createSession(env, request, result.user) }
  );
}
