import { json } from '../../_lib/http.js';

// Reaching this point means the middleware accepted the session cookie.
export async function onRequestGet({ data }) {
  const { id, email, name, role } = data.session;
  return json({ ok: true, sessionId: id, user: { email, name, role } });
}
