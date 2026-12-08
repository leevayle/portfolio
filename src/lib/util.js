export const uid = () => Math.random().toString(36).slice(2, 8);

export function slugify(text) {
  const base = String(text || 'item')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return `${base || 'item'}-${uid().slice(0, 4)}`;
}

// Only allow links that are safe to put in an href.
export function safeHref(url) {
  const u = String(url || '').trim();
  if (/^(https?:\/\/|mailto:|tel:|\/)/i.test(u)) return u;
  if (/^[\w.-]+\.[a-z]{2,}/i.test(u)) return `https://${u}`;
  return '';
}

export function formatDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
}

export function formatBytes(n) {
  if (!n) return '';
  if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

export const paragraphs = (text) =>
  String(text || '')
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

export const move = (list, from, to) => {
  if (to < 0 || to >= list.length) return list;
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
};

// Fill gaps in saved content with defaults so older saves never break the site.
export function withDefaults(saved, defaults) {
  if (!saved) return structuredClone(defaults);
  return {
    ...defaults,
    ...saved,
    site: { ...defaults.site, ...saved.site },
    about: { ...defaults.about, ...saved.about },
    categories: saved.categories ?? defaults.categories,
    projects: saved.projects ?? defaults.projects,
    services: saved.services ?? defaults.services,
    posts: saved.posts ?? defaults.posts,
    cvs: saved.cvs ?? defaults.cvs,
  };
}
