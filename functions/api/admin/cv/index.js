import { json, fail } from '../../../_lib/http.js';

export async function onRequestGet({ env }) {
  const page = await env.PORTFOLIO.list({ prefix: 'cv:', limit: 1000 });
  const items = page.keys.map((k) => ({ id: k.name.slice(3), ...(k.metadata || {}) }));
  items.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  return json({ items });
}

const TYPES = {
  'application/pdf': [0x25, 0x50, 0x44, 0x46], // %PDF
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': [0x50, 0x4b], // PK (zip)
};
const MAX_BYTES = 10 * 1024 * 1024;

// Upload: raw file bytes in the body, original file name in the X-File-Name header.
export async function onRequestPost({ request, env }) {
  const type = (request.headers.get('Content-Type') || '').split(';')[0].trim();
  if (!TYPES[type]) return fail(415, 'bad_type', 'Upload your CV as a PDF or Word (.docx) file.');

  const bytes = await request.arrayBuffer();
  if (bytes.byteLength === 0) return fail(400, 'empty', 'The file is empty.');
  if (bytes.byteLength > MAX_BYTES) return fail(413, 'too_large', 'That file is over 10 MB. Compress it and try again.');
  const head = new Uint8Array(bytes.slice(0, 4));
  if (!TYPES[type].every((b, i) => head[i] === b)) {
    return fail(415, 'bad_type', 'That file does not look like a real PDF or Word document.');
  }

  let name = 'cv';
  try {
    name = decodeURIComponent(request.headers.get('X-File-Name') || 'cv').slice(0, 120);
  } catch {}

  const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  await env.PORTFOLIO.put(`cv:${id}`, bytes, { metadata: { name, type, size: bytes.byteLength, createdAt: new Date().toISOString() } });
  return json({ file: { id, name, size: bytes.byteLength } }, 201);
}
