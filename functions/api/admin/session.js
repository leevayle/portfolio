import { json } from '../../_lib/http.js';

// Reaching this point means the middleware accepted the session cookie.
export async function onRequestGet({ data }) {
  return json({ ok: true, sessionId: data.session.id });
}
