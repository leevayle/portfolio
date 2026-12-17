import { json, fail, readJson } from '../../_lib/http.js';
import { loadTeamUsers, saveTeamUsers, hashPasswordSalted, MIN_TEAM_PASSWORD, revokeUserSessions } from '../../_lib/auth.js';
import { TEAM_ROLES, roleLabel } from '../../_lib/roles.js';
import { actorOf, logAudit } from '../../_lib/audit.js';

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const validRole = (role) => TEAM_ROLES.some((option) => option.value === role);
const safe = ({ passwordHash, ...rest }) => rest;
const ownerEmailOf = (env) => String(env.ADMIN_EMAIL || '').trim().toLowerCase();

export async function onRequestGet({ env, data }) {
  const users = await loadTeamUsers(env);
  return json({ users: users.map(safe), ownerEmail: ownerEmailOf(env), me: data?.session?.userId || '' });
}

export async function onRequestPost({ request, env, data }) {
  let body;
  try {
    body = await readJson(request, 8000);
  } catch {
    return fail(400, 'bad_request', 'Invalid JSON.');
  }
  const email = String(body?.email || '').trim().toLowerCase();
  const name = String(body?.name || '').trim().slice(0, 80);
  const password = String(body?.password || '');
  const role = String(body?.role || '');
  if (!EMAIL.test(email)) return fail(400, 'bad_request', 'Enter a valid email address.');
  if (password.length < MIN_TEAM_PASSWORD) return fail(400, 'bad_request', `Password must be at least ${MIN_TEAM_PASSWORD} characters.`);
  if (!validRole(role)) return fail(400, 'bad_request', 'Choose a valid team role.');
  if (ownerEmailOf(env) && email === ownerEmailOf(env)) {
    return fail(400, 'bad_request', 'That email is the owner account. Change ADMIN_EMAIL in Cloudflare instead.');
  }

  const users = await loadTeamUsers(env);
  if (users.some((u) => String(u.email || '').trim().toLowerCase() === email)) {
    return fail(409, 'exists', 'A team member with that email already exists.');
  }
  const user = {
    id: crypto.randomUUID(),
    email,
    name: name || email.split('@')[0],
    role,
    passwordHash: await hashPasswordSalted(env, password),
    createdAt: new Date().toISOString(),
  };
  users.push(user);
  await saveTeamUsers(env, users);
  await logAudit(env, actorOf(data?.session, request), { action: 'team.add', detail: `Added ${user.email} as ${roleLabel(role)}` });
  return json({ user: safe(user) });
}

// Change a member's name, role or password, or suspend / reactivate them.
export async function onRequestPatch({ request, env, data }) {
  const id = new URL(request.url).searchParams.get('id');
  if (!id) return fail(400, 'bad_request', 'Missing user id.');
  let body;
  try {
    body = await readJson(request, 8000);
  } catch {
    return fail(400, 'bad_request', 'Invalid JSON.');
  }
  const users = await loadTeamUsers(env);
  const user = users.find((u) => u.id === id);
  if (!user) return fail(404, 'not_found', 'Team member not found.');

  const self = data?.session?.userId === id;
  const actor = actorOf(data?.session, request);
  const events = [];
  let signOut = false;

  if (body.name !== undefined) user.name = String(body.name).trim().slice(0, 80) || user.name;
  if (body.role !== undefined && body.role !== user.role) {
    if (!validRole(body.role)) return fail(400, 'bad_request', 'Choose a valid team role.');
    if (self) return fail(400, 'bad_request', "You can't change your own role. Ask another superadmin.");
    events.push({ action: 'team.role', detail: `Changed ${user.email} from ${roleLabel(user.role)} to ${roleLabel(body.role)}` });
    user.role = body.role;
    signOut = true; // they sign in again and get the new access
  }
  if (body.disabled !== undefined && Boolean(body.disabled) !== Boolean(user.disabled)) {
    if (self) return fail(400, 'bad_request', "You can't suspend your own account.");
    user.disabled = Boolean(body.disabled);
    events.push({ action: 'team.suspend', detail: `${user.disabled ? 'Suspended' : 'Reactivated'} ${user.email}` });
    if (user.disabled) signOut = true;
  }
  if (body.password !== undefined) {
    const password = String(body.password);
    if (password.length < MIN_TEAM_PASSWORD) return fail(400, 'bad_request', `Password must be at least ${MIN_TEAM_PASSWORD} characters.`);
    user.passwordHash = await hashPasswordSalted(env, password);
    events.push({ action: 'team.password', detail: `Reset the password for ${user.email}` });
    signOut = true;
  }

  await saveTeamUsers(env, users);
  if (signOut) await revokeUserSessions(env, id);
  await logAudit(env, actor, events);
  return json({ user: safe(user), signedOut: signOut });
}

export async function onRequestDelete({ request, env, data }) {
  const id = new URL(request.url).searchParams.get('id');
  if (!id) return fail(400, 'bad_request', 'Missing user id.');
  if (data?.session?.userId === id) return fail(400, 'bad_request', "You can't remove your own account. Ask another superadmin.");
  const users = await loadTeamUsers(env);
  const removed = users.find((u) => u.id === id);
  if (!removed) return fail(404, 'not_found', 'Team member not found.');
  await saveTeamUsers(env, users.filter((u) => u.id !== id));
  await revokeUserSessions(env, id); // a removed member must not stay signed in
  await logAudit(env, actorOf(data?.session, request), { action: 'team.remove', detail: `Removed ${removed.email}` });
  return json({ ok: true });
}
