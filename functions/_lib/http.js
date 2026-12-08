// Small helpers shared by every function.

export const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...headers,
    },
  });

export const fail = (status, code, message) => json({ error: code, message }, status);

export function requireKV(env) {
  if (!env.PORTFOLIO) {
    return fail(
      503,
      'not_configured',
      'The PORTFOLIO KV namespace is not bound to this project yet. See README step 4.'
    );
  }
  return null;
}

export async function readJson(request, maxBytes = 1_000_000) {
  const text = await request.text();
  if (text.length > maxBytes) throw new Error('too_large');
  return JSON.parse(text);
}
