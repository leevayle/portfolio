import { json, fail } from '../../../_lib/http.js';

export async function onRequestGet({ env }) {
  const page = await env.PORTFOLIO.list({ prefix: 'vid:', limit: 1000 });
  const items = page.keys.map((k) => ({ id: k.name.slice(4), url: `/api/video/${k.name.slice(4)}`, ...(k.metadata || {}) }));
  items.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  return json({ items });
}

const MAX_BYTES = 20 * 1024 * 1024; // KV stores up to 25 MB per file
const TYPES = { 'video/mp4': 'mp4', 'video/webm': 'webm' };

function looksRight(type, b) {
  if (type === 'video/webm') return b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3;
  return b[4] === 0x66 && b[5] === 0x74 && b[6] === 0x79 && b[7] === 0x70; // "ftyp"
}

// Upload: raw video bytes in the body, original name in X-File-Name.
export async function onRequestPost({ request, env }) {
  const type = (request.headers.get('Content-Type') || '').split(';')[0].trim();
  if (!TYPES[type]) return fail(415, 'bad_type', 'Upload an MP4 or WebM video.');
  const bytes = await request.arrayBuffer();
  if (bytes.byteLength === 0) return fail(400, 'empty', 'The file is empty.');
  if (bytes.byteLength > MAX_BYTES) {
    return fail(413, 'too_large', 'That video is over 20 MB. Upload it to YouTube or Vimeo and embed the link instead.');
  }
  if (!looksRight(type, new Uint8Array(bytes.slice(0, 12)))) {
    return fail(415, 'bad_type', 'That file does not look like a real MP4 or WebM video.');
  }
  let name = 'video';
  try {
    name = decodeURIComponent(request.headers.get('X-File-Name') || 'video').slice(0, 120);
  } catch {}
  const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  await env.PORTFOLIO.put(`vid:${id}`, bytes, { metadata: { name, type, size: bytes.byteLength, createdAt: new Date().toISOString() } });
  return json({ video: { id, url: `/api/video/${id}`, name, size: bytes.byteLength } }, 201);
}
