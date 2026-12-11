import { describeError, fail, requireKV, sameOrigin } from '../../_lib/http.js';
import { configProblem, getSession } from '../../_lib/auth.js';
import { canAccessAdminPath } from '../../_lib/roles.js';

// Runs before every /api/admin/* request.
export async function onRequest({ request, env, next, data }) {
  const problem = configProblem(env);
  if (problem) return fail(503, 'not_configured', problem);
  const noKv = requireKV(env);
  if (noKv) return noKv;

  try {
    const session = await getSession(env, request);
    if (!session) return fail(401, 'signed_out', 'Sign in to continue.');
    data.session = session;

    if (!canAccessAdminPath(session.role, new URL(request.url).pathname, request.method)) {
      return fail(403, 'forbidden', 'Your team role does not have access to this section.');
    }
    if (request.method !== 'GET' && !sameOrigin(request)) {
      return fail(403, 'bad_origin', 'Request blocked.');
    }
    return await next();
  } catch (e) {
    return describeError(e);
  }
}
