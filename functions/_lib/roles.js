export const TEAM_ROLES = [
  { value: 'journal', label: 'Journal / posts' },
  { value: 'content', label: 'Site content' },
  { value: 'messages', label: 'Messages' },
  { value: 'admin', label: 'Admin' },
  { value: 'superadmin', label: 'Superadmin' },
];

export function normalizeRole(role) {
  if (role === 'posts') return 'journal';
  if (role === 'editor') return 'admin';
  return role || 'admin';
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

export function canAccessAdminPath(role, pathname, method = 'GET') {
  const normalized = normalizeRole(role);
  if (normalized === 'owner' || normalized === 'superadmin') return true;
  if (pathname === '/api/admin/session') return true;

  if (normalized === 'admin') {
    return !/^\/api\/admin\/(team|sessions|backups)(?:\/|$)/.test(pathname);
  }
  if (normalized === 'journal') {
    return ['GET', 'POST'].includes(method) && /^\/api\/admin\/(media|video)(?:\/|$)/.test(pathname)
      || (pathname === '/api/admin/content' && ['GET', 'PUT'].includes(method));
  }
  if (normalized === 'content') {
    return /^\/api\/admin\/(media|video|cv)(?:\/|$)/.test(pathname)
      || (pathname === '/api/admin/content' && ['GET', 'PUT'].includes(method));
  }
  if (normalized === 'messages') {
    return pathname === '/api/admin/content' && method === 'GET'
      || /^\/api\/admin\/messages(?:\/|$)/.test(pathname);
  }
  return false;
}

export function isSuperadmin(role) {
  const normalized = normalizeRole(role);
  return normalized === 'owner' || normalized === 'superadmin';
}
