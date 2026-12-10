import { json, fail } from '../../../_lib/http.js';

export async function onRequestGet({ params, env }) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(params.date)) return fail(400, 'bad_request', 'That is not a valid backup date.');
  const content = await env.PORTFOLIO.get(`backup:${params.date}`, 'json');
  if (!content) return fail(404, 'not_found', 'That backup no longer exists.');
  return json({ content });
}
