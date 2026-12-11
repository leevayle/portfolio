import { json, fail, readJson } from '../../_lib/http.js';
import { loadTeamUsers, saveTeamUsers, hashPassword } from '../../_lib/auth.js';
import { TEAM_ROLES } from '../../_lib/roles.js';

function uid() {
  return crypto.randomUUID();
}

export async function onRequestGet({ env }) {
  const users = await loadTeamUsers(env);
  const safe = users.map(({ passwordHash, ...rest }) => rest);
  return json({
    users: safe,
    ownerEmail: String(env.ADMIN_EMAIL || '').trim().toLowerCase() || '',
  });
}

export async function onRequestPost({ request, env }) {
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
  if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return fail(400, 'bad_request', 'Enter a valid email address.');
  }
  if (password.length < 10) {
    return fail(400, 'bad_request', 'Password must be at least 10 characters.');
  }
  if (!TEAM_ROLES.some((option) => option.value === role)) {
    return fail(400, 'bad_request', 'Choose a valid team role.');
  }
  const ownerEmail = String(env.ADMIN_EMAIL || '').trim().toLowerCase();
  if (ownerEmail && email === ownerEmail) {
    return fail(400, 'bad_request', 'That email is the owner account. Change ADMIN_EMAIL in Cloudflare instead.');
  }

  const users = await loadTeamUsers(env);
  if (users.some((u) => String(u.email || '').trim().toLowerCase() === email)) {
    return fail(409, 'exists', 'A team member with that email already exists.');
  }
  const passwordHash = await hashPassword(env, password);
  const user = {
    id: uid(),
    email,
    name: name || email.split('@')[0],
    role,
    passwordHash,
    createdAt: new Date().toISOString(),
  };
  users.push(user);
  await saveTeamUsers(env, users);
  const { passwordHash: _, ...safe } = user;
  return json({ user: safe });
}

export async function onRequestDelete({ request, env }) {
  const url = new URL(request.url);
  const id = url.searchParams.get('id');
  if (!id) return fail(400, 'bad_request', 'Missing user id.');
  const users = await loadTeamUsers(env);
  const next = users.filter((u) => u.id !== id);
  if (next.length === users.length) return fail(404, 'not_found', 'Team member not found.');
  await saveTeamUsers(env, next);
  return json({ ok: true });
}
