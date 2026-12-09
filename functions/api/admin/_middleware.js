import { fail, requireKV } from '../../_lib/http.js';
import { getSession, isConfigured } from '../../_lib/auth.js';

// Runs before every /api/admin/* request.
export async function onRequest({ request, env, next, data }) {
  if (!isConfigured(env)) {
    return fail(503, 'not_configured', 'ADMIN_PASSWORD is not set for this project. See README step 4.');
  }
  const noKv = requireKV(env);
  if (noKv) return noKv;

  const session = await getSession(env, request);
  if (!session) return fail(401, 'signed_out', 'Sign in to continue.');
  data.session = session;

  if (request.method !== 'GET') {
    const origin = request.headers.get('Origin');
    if (origin && new URL(origin).host !== new URL(request.url).host) {
      return fail(403, 'bad_origin', 'Request blocked.');
    }
  }
  return next();
}
