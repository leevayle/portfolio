import { json, fail } from '../../../_lib/http.js';

const ALLOWED = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'];
const MAX_BYTES = 8 * 1024 * 1024;

// The first bytes of a real image file. Checked so a renamed file can't be uploaded as a picture.
function looksLikeImage(type, b) {
  const at = (i, ...v) => v.every((x, k) => b[i + k] === x);
  if (type === 'image/jpeg') return at(0, 0xff, 0xd8, 0xff);
  if (type === 'image/png') return at(0, 0x89, 0x50, 0x4e, 0x47);
  if (type === 'image/gif') return at(0, 0x47, 0x49, 0x46, 0x38);
  if (type === 'image/webp') return at(0, 0x52, 0x49, 0x46, 0x46) && at(8, 0x57, 0x45, 0x42, 0x50);
  if (type === 'image/avif') return at(4, 0x66, 0x74, 0x79, 0x70);
  return false;
}

export async function onRequestGet({ env }) {
  const items = [];
  let cursor;
  do {
    const page = await env.PORTFOLIO.list({ prefix: 'img:', cursor, limit: 1000 });
    for (const k of page.keys) {
      const id = k.name.slice(4);
      items.push({ id, url: `/api/media/${id}`, ...(k.metadata || {}) });
    }
    cursor = page.list_complete ? undefined : page.cursor;
  } while (cursor);
  items.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  return json({ items });
}

// Upload: raw image bytes in the body, original file name in the X-File-Name header.
export async function onRequestPost({ request, env }) {
  const type = (request.headers.get('Content-Type') || '').split(';')[0].trim();
  if (!ALLOWED.includes(type)) {
    return fail(415, 'bad_type', 'Upload a JPG, PNG, WebP, GIF or AVIF image.');
  }
  const bytes = await request.arrayBuffer();
  if (bytes.byteLength === 0) return fail(400, 'empty', 'The file is empty.');
  if (!looksLikeImage(type, new Uint8Array(bytes.slice(0, 16)))) {
    return fail(415, 'bad_type', 'That file does not look like a real image.');
  }
  if (bytes.byteLength > MAX_BYTES) {
    return fail(413, 'too_large', 'That image is over 8 MB. Resize it and try again.');
  }

  let name = 'image';
  try {
    name = decodeURIComponent(request.headers.get('X-File-Name') || 'image').slice(0, 120);
  } catch {}

  const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  const metadata = { name, type, size: bytes.byteLength, createdAt: new Date().toISOString() };
  await env.PORTFOLIO.put(`img:${id}`, bytes, { metadata });
  return json({ item: { id, url: `/api/media/${id}`, ...metadata } }, 201);
}
