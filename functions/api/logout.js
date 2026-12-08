import { json } from '../_lib/http.js';
import { clearCookie } from '../_lib/auth.js';

export async function onRequestPost() {
  return json({ ok: true }, 200, { 'Set-Cookie': clearCookie() });
}
