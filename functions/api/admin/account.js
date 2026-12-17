import { json, fail, readJson } from '../../_lib/http.js';
import { loadTeamUsers, saveTeamUsers, hashPasswordSalted, passwordOk, MIN_TEAM_PASSWORD, revokeUserSessions } from '../../_lib/auth.js';
import { actorOf, logAudit } from '../../_lib/audit.js';

// Lets any signed-in team member change their own password.
export async function onRequestPost({ request, env, data }) {
  const session = data.session;
  if (session.userId === 'owner') {
    return fail(400, 'owner', 'The owner password is managed in Cloudflare. Change ADMIN_PASSWORD there and redeploy.');
  }
  let body;
  try {
    body = await readJson(request, 4000);
  } catch {
    return fail(400, 'bad_request', 'Invalid JSON.');
  }
  const current = String(body?.currentPassword || '');
  const next = String(body?.newPassword || '');
  if (next.length < MIN_TEAM_PASSWORD) return fail(400, 'bad_request', `The new password must be at least ${MIN_TEAM_PASSWORD} characters.`);

  const users = await loadTeamUsers(env);
  const user = users.find((u) => u.id === session.userId);
  if (!user || !(await passwordOk(env, user.passwordHash, current))) {
    await new Promise((r) => setTimeout(r, 800));
    return fail(403, 'wrong_password', 'Your current password is not right.');
  }
  user.passwordHash = await hashPasswordSalted(env, next);
  await saveTeamUsers(env, users);
  const others = await revokeUserSessions(env, user.id, session.id); // sign out every other device
  await logAudit(env, actorOf(session, request), { action: 'account.password', detail: 'Changed their own password' });
  return json({ ok: true, signedOutElsewhere: others });
}
