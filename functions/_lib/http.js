// Small helpers shared by every function.

export const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers },
  });

export const fail = (status, code, message) => json({ error: code, message }, status);

export function requireKV(env) {
  if (!env.PORTFOLIO) {
    return fail(503, 'not_configured', 'The PORTFOLIO KV namespace is not bound to this project yet. See README step 4.');
  }
  return null;
}

// Reads a JSON body, refusing anything larger than maxBytes before and after reading it.
export async function readJson(request, maxBytes = 1_000_000) {
  const declared = Number(request.headers.get('Content-Length') || 0);
  if (declared > maxBytes) throw new Error('too_large');
  const text = await request.text();
  if (text.length > maxBytes) throw new Error('too_large');
  return JSON.parse(text);
}

// Browsers always send Origin on cross-site and same-site POSTs. Requiring it to match blocks forged requests.
export function sameOrigin(request) {
  const origin = request.headers.get('Origin');
  if (!origin) return false;
  try {
    return new URL(origin).host === new URL(request.url).host;
  } catch {
    return false;
  }
}

// Turns a thrown storage error into a clear message instead of a blank 500.
export function describeError(e) {
  const text = String(e?.message || e);
  if (/limit exceeded|429|too many requests|rate limit/i.test(text)) {
    return fail(503, 'storage_busy', "Storage is busy or today's free Cloudflare limit has been reached (it resets at 00:00 UTC). Try again shortly.");
  }
  return fail(500, 'server_error', 'Something went wrong on the server. Try again.');
}
