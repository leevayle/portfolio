import { json, fail, readJson, requireKV } from '../_lib/http.js';
import { createSession, isConfigured, passwordMatches } from '../_lib/auth.js';

export async function onRequestPost({ request, env }) {
  if (!isConfigured(env)) {
    return fail(503, 'not_configured', 'ADMIN_PASSWORD is not set for this project. See README step 4.');
  }
  const noKv = requireKV(env);
  if (noKv) return noKv;

  let body;
  try {
    body = await readJson(request, 2000);
  } catch {
    return fail(400, 'bad_request', 'Send the password as JSON.');
  }
  const ok = await passwordMatches(env, body?.password ?? '');
  if (!ok) {
    await new Promise((r) => setTimeout(r, 600)); // slows down guessing
    return fail(401, 'wrong_password', 'That password is not right.');
  }
  return json({ ok: true }, 200, { 'Set-Cookie': await createSession(env, request) });
}
