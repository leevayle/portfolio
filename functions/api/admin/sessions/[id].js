import { json } from '../../../_lib/http.js';
import { clearCookie } from '../../../_lib/auth.js';

export async function onRequestDelete({ params, env, data }) {
  await env.PORTFOLIO.delete(`sess:${params.id}`);
  const self = params.id === data.session.id;
  return json({ ok: true, self }, 200, self ? { 'Set-Cookie': clearCookie() } : {});
}
