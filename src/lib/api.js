export class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function request(path, options = {}) {
  let res;
  try {
    res = await fetch(path, { credentials: 'same-origin', ...options });
  } catch {
    throw new ApiError(0, 'offline', 'Could not reach the server. Check your connection and try again.');
  }
  const type = res.headers.get('Content-Type') || '';
  const data = type.includes('json') ? await res.json().catch(() => ({})) : {};
  if (!res.ok) {
    // A missing backend (plain `npm run dev`) answers with HTML or 404.
    const code = data.error || (res.status === 404 ? 'no_backend' : 'error');
    throw new ApiError(res.status, code, data.message || 'Something went wrong. Try again.');
  }
  if (!type.includes('json')) throw new ApiError(404, 'no_backend', 'The API is not running.');
  return data;
}

const send = (method, path, body) =>
  request(path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

// The media library is read often (Overview, Media, pickers) but changes rarely, so keep it for a few minutes.
const MEDIA_TTL = 10 * 60 * 1000;
const MEDIA_KEY = 'lv-media-list';
let mediaCache = { at: 0, data: null };
const dropMediaCache = () => {
  mediaCache = { at: 0, data: null };
  try { sessionStorage.removeItem(MEDIA_KEY); } catch { /* storage blocked */ }
};
function readMediaCache() {
  if (mediaCache.data && Date.now() - mediaCache.at < MEDIA_TTL) return mediaCache.data;
  try {
    const saved = JSON.parse(sessionStorage.getItem(MEDIA_KEY) || 'null');
    if (saved && Date.now() - saved.at < MEDIA_TTL) { mediaCache = saved; return saved.data; }
  } catch { /* ignore */ }
  return null;
}

export const api = {
  publicContent: () => request('/api/content'),
  getPost: (id) => request(`/api/post/${id}`),
  sendMessage: (m) => send('POST', '/api/contact', m),

  login: (email, password) => send('POST', '/api/login', { email: email || '', password }),
  logout: () => send('POST', '/api/logout'),
  session: () => request('/api/admin/session'),
  listSessions: () => request('/api/admin/sessions'),
  revokeSession: (id) => send('DELETE', `/api/admin/sessions/${id}`),
  revokeSessions: (scope) => send('DELETE', `/api/admin/sessions?scope=${scope}`),
  getContent: () => request('/api/admin/content'),
  saveContent: (content, reason) => send('PUT', '/api/admin/content', { content, reason }),

  listMedia: async () => {
    const cached = readMediaCache();
    if (cached) return cached;
    const data = await request('/api/admin/media');
    mediaCache = { at: Date.now(), data };
    try { sessionStorage.setItem(MEDIA_KEY, JSON.stringify(mediaCache)); } catch { /* storage blocked */ }
    return data;
  },
  uploadMedia: (blob, name) =>
    request('/api/admin/media', {
      method: 'POST',
      headers: { 'Content-Type': blob.type, 'X-File-Name': encodeURIComponent(name) },
      body: blob,
    }).finally(dropMediaCache),
  deleteMedia: (id) => send('DELETE', `/api/admin/media/${id}`).finally(dropMediaCache),

  uploadVideo: (file) =>
    request('/api/admin/video', {
      method: 'POST',
      headers: { 'Content-Type': file.type, 'X-File-Name': encodeURIComponent(file.name) },
      body: file,
    }),
  uploadCv: (file) =>
    request('/api/admin/cv', {
      method: 'POST',
      headers: { 'Content-Type': file.type, 'X-File-Name': encodeURIComponent(file.name) },
      body: file,
    }),
  deleteCv: (id) => send('DELETE', `/api/admin/cv/${id}`),

  listVideos: () => request('/api/admin/video'),
  deleteVideo: (id) => send('DELETE', `/api/admin/video/${id}`),
  listCvFiles: () => request('/api/admin/cv'),
  listBackups: () => request('/api/admin/backups'),
  getBackup: (date) => request(`/api/admin/backups/${date}`),

  listMessages: () => request('/api/admin/messages'),
  getMessage: (id) => request(`/api/admin/messages/${id}`),
  markMessage: (id, read) => send('PATCH', `/api/admin/messages/${id}`, { read }),
  deleteMessage: (id) => send('DELETE', `/api/admin/messages/${id}`),
  replyMessage: (id, body) => send('POST', `/api/admin/messages/${id}/reply`, body),

  getAnalytics: () => request('/api/admin/analytics'),
  clearAnalytics: () => send('DELETE', '/api/admin/analytics'),

  listTeam: () => request('/api/admin/team'),
  createTeamUser: (body) => send('POST', '/api/admin/team', body),
  deleteTeamUser: (id) => send('DELETE', `/api/admin/team?id=${encodeURIComponent(id)}`),

  updateTeamUser: (id, body) => send('PATCH', `/api/admin/team?id=${encodeURIComponent(id)}`, body),
  changePassword: (currentPassword, newPassword) => send('POST', '/api/admin/account', { currentPassword, newPassword }),
  getAudit: (limit = 100) => request(`/api/admin/audit?limit=${limit}`),
};
