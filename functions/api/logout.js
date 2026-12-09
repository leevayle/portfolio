import { json } from '../_lib/http.js';
import { clearCookie, endSession } from '../_lib/auth.js';

export async function onRequestPost({ request, env }) {
  await endSession(env, request);
  return json({ ok: true }, 200, { 'Set-Cookie': clearCookie() });
}
