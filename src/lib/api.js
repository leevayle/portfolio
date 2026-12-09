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

export const api = {
  publicContent: () => request('/api/content'),
  getPost: (id) => request(`/api/post/${id}`),
  sendMessage: (m) => send('POST', '/api/contact', m),

  login: (password) => send('POST', '/api/login', { password }),
  logout: () => send('POST', '/api/logout'),
  session: () => request('/api/admin/session'),
  listSessions: () => request('/api/admin/sessions'),
  revokeSession: (id) => send('DELETE', `/api/admin/sessions/${id}`),
  revokeSessions: (scope) => send('DELETE', `/api/admin/sessions?scope=${scope}`),
  getContent: () => request('/api/admin/content'),
  saveContent: (content) => send('PUT', '/api/admin/content', { content }),

  listMedia: () => request('/api/admin/media'),
  uploadMedia: (blob, name) =>
    request('/api/admin/media', {
      method: 'POST',
      headers: { 'Content-Type': blob.type, 'X-File-Name': encodeURIComponent(name) },
      body: blob,
    }),
  deleteMedia: (id) => send('DELETE', `/api/admin/media/${id}`),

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

  listMessages: () => request('/api/admin/messages'),
  markMessage: (id, read) => send('PATCH', `/api/admin/messages/${id}`, { read }),
  deleteMessage: (id) => send('DELETE', `/api/admin/messages/${id}`),
};
