// One place that says who can do what. The server uses it to allow or refuse each request,
// and the admin screens use the same map to decide what to show, so the two can never disagree.

export const TEAM_ROLES = [
  { value: 'journal', label: 'Journal / posts', description: 'Writes and publishes Journal posts and uploads pictures for them. Sees nothing else.' },
  { value: 'content', label: 'Site content', description: 'Edits projects, services, About, CVs and media. Cannot touch settings, messages or the Journal.' },
  { value: 'messages', label: 'Messages', description: 'Reads and replies to messages from the contact form. Sees nothing else.' },
  { value: 'admin', label: 'Admin', description: 'Everything except team, security sessions and backups.' },
  { value: 'superadmin', label: 'Superadmin', description: 'Full access, including team members, security and backups.' },
];

export function normalizeRole(role) {
  if (role === 'posts') return 'journal';
  if (role === 'editor') return 'admin';
  return role || 'admin';
}

export const roleLabel = (role) => (normalizeRole(role) === 'owner' ? 'Owner' : TEAM_ROLES.find((r) => r.value === normalizeRole(role))?.label || 'Admin');

// The parts of the admin. Each role is allowed some of them.
const EVERYTHING = ['overview', 'projects', 'services', 'about', 'cv', 'journal', 'messages', 'media', 'analytics', 'audit', 'settings', 'team', 'security', 'backup', 'account'];
const ROLE_AREAS = {
  owner: EVERYTHING,
  superadmin: EVERYTHING,
  admin: ['overview', 'projects', 'services', 'about', 'cv', 'journal', 'messages', 'media', 'analytics', 'audit', 'settings', 'account'],
  content: ['projects', 'services', 'about', 'cv', 'media', 'account'],
  journal: ['journal', 'media', 'account'],
  messages: ['messages', 'account'],
};

export const canViewArea = (role, area) => (ROLE_AREAS[normalizeRole(role)] || []).includes(area);

// Where each role lands after signing in.
export function homePathFor(role) {
  const r = normalizeRole(role);
  if (r === 'journal') return '/admin/journal';
  if (r === 'messages') return '/admin/messages';
  if (r === 'content') return '/admin/projects';
  return '/admin';
}

export function contentSectionsForRole(role) {
  switch (normalizeRole(role)) {
    case 'journal':
      return ['posts'];
    case 'content':
      return ['categories', 'projects', 'services', 'about', 'cvs'];
    default:
      return null;
  }
}

export function isSuperadmin(role) {
  const normalized = normalizeRole(role);
  return normalized === 'owner' || normalized === 'superadmin';
}

// Server-side gate for every /api/admin request.
export function canAccessAdminPath(role, pathname, method = 'GET') {
  const normalized = normalizeRole(role);
  if (pathname === '/api/admin/session' || /^\/api\/admin\/account(?:\/|$)/.test(pathname)) return true;
  if (normalized === 'owner' || normalized === 'superadmin') return true;

  if (normalized === 'admin') {
    if (/^\/api\/admin\/(team|sessions|backups)(?:\/|$)/.test(pathname)) return false;
    if (pathname === '/api/admin/analytics' && method !== 'GET') return false; // clearing data is superadmin only
    return true;
  }
  if (normalized === 'journal') {
    return (['GET', 'POST'].includes(method) && /^\/api\/admin\/(media|video)(?:\/|$)/.test(pathname))
      || (pathname === '/api/admin/content' && ['GET', 'PUT'].includes(method));
  }
  if (normalized === 'content') {
    return /^\/api\/admin\/(media|video|cv)(?:\/|$)/.test(pathname)
      || (pathname === '/api/admin/content' && ['GET', 'PUT'].includes(method));
  }
  if (normalized === 'messages') {
    return (pathname === '/api/admin/content' && method === 'GET')
      || /^\/api\/admin\/messages(?:\/|$)/.test(pathname);
  }
  return false;
}
