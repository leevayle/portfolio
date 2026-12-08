import { json } from '../../_lib/http.js';

// Reaching this point means the middleware accepted the session cookie.
export async function onRequestGet({ env }) {
  return json({ ok: true, storage: Boolean(env.PORTFOLIO) });
}
