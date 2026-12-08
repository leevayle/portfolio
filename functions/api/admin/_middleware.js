import { fail, requireKV } from '../../_lib/http.js';
import { isConfigured, isSignedIn } from '../../_lib/auth.js';

// Runs before every /api/admin/* request.
export async function onRequest({ request, env, next }) {
  if (!isConfigured(env)) {
    return fail(503, 'not_configured', 'ADMIN_PASSWORD is not set for this project. See README step 4.');
  }
  if (!(await isSignedIn(env, request))) {
    return fail(401, 'signed_out', 'Sign in to continue.');
  }
  if (request.method !== 'GET') {
    const origin = request.headers.get('Origin');
    if (origin && new URL(origin).host !== new URL(request.url).host) {
      return fail(403, 'bad_origin', 'Request blocked.');
    }
  }
  const noKv = requireKV(env);
  if (noKv && !new URL(request.url).pathname.endsWith('/session')) return noKv;
  return next();
}
