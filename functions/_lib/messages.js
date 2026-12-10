// What the admin list needs, kept small because KV metadata is limited to 1 KB.
export function metaOf(r) {
  const m = { id: r.id, name: r.name.slice(0, 60), email: r.email.slice(0, 100), subject: r.subject.slice(0, 80), createdAt: r.createdAt, read: r.read, preview: r.message.slice(0, 120) };
  while (JSON.stringify(m).length > 900 && m.preview.length > 10) m.preview = m.preview.slice(0, m.preview.length - 20);
  return m;
}
