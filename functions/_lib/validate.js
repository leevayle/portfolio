// Checks the shape of the content document before it is saved, so a bug or a stolen session
// can never write something that breaks the public site.

const ID = /^[a-z0-9][a-z0-9-]{0,99}$/;
const LOOSE_ID = /^[\w-]{1,60}$/;
const STATUS = ['published', 'draft'];
const DATE = /^(\d{4}-\d{2}-\d{2})?$/;
const IMAGE_URL = /^(\/(?!\/)|https:\/\/)/;
const LINK_URL = /^(https?:\/\/|\/(?!\/)|mailto:|tel:)/i;

const str = (v, max) => typeof v === 'string' && v.length <= max;
const bool = (v) => typeof v === 'boolean';
const image = (v) => v === '' || (str(v, 2000) && IMAGE_URL.test(v));
const link = (v) => v === '' || (str(v, 2000) && LINK_URL.test(v));
const list = (v, max) => Array.isArray(v) && v.length <= max;
const obj = (v) => v && typeof v === 'object' && !Array.isArray(v);

function each(items, max, label, check) {
  if (!list(items, max)) return `${label} must be a list of at most ${max} items.`;
  for (const [i, item] of items.entries()) {
    if (!obj(item)) return `${label} item ${i + 1} is not valid.`;
    const problem = check(item);
    if (problem) return `${label} item ${i + 1}: ${problem}`;
  }
  return '';
}

export function validateContent(doc) {
  if (!obj(doc)) return 'The content must be an object.';
  const allowed = ['rev', 'updatedAt', 'site', 'categories', 'projects', 'services', 'about', 'posts', 'cvs'];
  const extra = Object.keys(doc).find((k) => !allowed.includes(k));
  if (extra) return `Unknown section "${extra}".`;
  if (doc.rev !== undefined && !Number.isInteger(doc.rev)) return 'The revision number is not valid.';

  const s = doc.site;
  if (!obj(s)) return 'Site settings are missing.';
  if (![['name', 120], ['role', 300], ['intro', 2000], ['email', 200], ['phone', 60], ['location', 200], ['ctaTitle', 200]].every(([k, m]) => str(s[k], m))) {
    return 'A site setting is too long or not text.';
  }
  if (!list(s.rotatingWords, 20) || !s.rotatingWords.every((w) => str(w, 100))) return 'The headline phrases are not valid.';
  const social = each(s.socials, 20, 'Social links', (x) => (str(x.id, 60) && str(x.label, 60) && link(x.url) ? '' : 'check the name and address.'));
  if (social) return social;
  if (!obj(s.seo)) return 'Search settings are missing.';
  const q = s.seo;
  if (!['title', 'description', 'googleVerification', 'bingVerification'].every((k) => q[k] === undefined || str(q[k], 400))) return 'A search setting is too long.';
  if (!(q.url === '' || (str(q.url, 200) && /^https?:\/\/[^\s/]+$/i.test(q.url)))) return 'The site address must look like https://example.com.';
  if (!image(q.image ?? '') || !bool(q.noindex ?? false)) return 'The share image or the hide setting is not valid.';
  if (!(s.turnstileSiteKey === undefined || str(s.turnstileSiteKey, 100))) return 'The Turnstile site key is not valid.';
  if (s.availability !== undefined && !(obj(s.availability) && bool(s.availability.show) && str(s.availability.text, 80))) return 'The availability badge is not valid.';

  let p = each(doc.categories, 50, 'Categories', (c) => (ID.test(c.id) && str(c.label, 80) ? '' : 'check the name.'));
  if (p) return p;

  p = each(doc.projects, 500, 'Projects', (x) => {
    if (!ID.test(x.id) || !str(x.title, 200) || !str(x.subtitle, 200) || !str(x.summary, 20000) || !str(x.client, 200) || !str(x.year, 10)) return 'text is missing or too long.';
    if (!STATUS.includes(x.status)) return 'status must be published or draft.';
    if (!list(x.categories, 50) || !x.categories.every((c) => str(c, 100))) return 'categories are not valid.';
    if (!image(x.image) || !list(x.images, 50) || !x.images.every(image)) return 'an image address is not valid.';
    return link(x.link) ? '' : 'the project link is not valid.';
  });
  if (p) return p;

  p = each(doc.services, 100, 'Services', (x) =>
    ID.test(x.id) && str(x.icon, 30) && str(x.title, 200) && str(x.description, 2000) && STATUS.includes(x.status) ? '' : 'check the fields.');
  if (p) return p;

  const a = doc.about;
  if (!obj(a)) return 'The About section is missing.';
  if (!str(a.name, 120) || !str(a.headline, 300) || !str(a.bio, 20000) || !image(a.photo ?? '')) return 'An About field is not valid.';
  if (!list(a.focus, 30) || !a.focus.every((f) => str(f, 120))) return 'The "What I do" list is not valid.';
  p = each(a.experience, 50, 'Experience', (x) =>
    LOOSE_ID.test(x.id) && str(x.title, 200) && str(x.period, 100) && str(x.description, 4000) && STATUS.includes(x.status) ? '' : 'check the fields.');
  if (p) return p;
  p = each(a.skills, 50, 'Skills', (x) =>
    LOOSE_ID.test(x.id) && str(x.label, 100) && Number.isFinite(Number(x.percent)) && Number(x.percent) >= 0 && Number(x.percent) <= 100 ? '' : 'check the name and level.');
  if (p) return p;

  const postFields = (x) =>
    str(x.title, 300) && DATE.test(x.date) && image(x.cover) && str(x.excerpt, 2000) && str(x.body, 400000) && str(x.seoDescription ?? '', 400);
  p = each(doc.posts, 1000, 'Posts', (x) => {
    if (!ID.test(x.id) || !STATUS.includes(x.status) || !postFields(x)) return 'check the fields.';
    return x.pending === undefined || (obj(x.pending) && postFields(x.pending)) ? '' : 'the draft changes are not valid.';
  });
  if (p) return p;

  return each(doc.cvs, 30, 'CVs', (x) =>
    ID.test(x.id) && str(x.title, 120) && str(x.description, 300) && /^[a-z0-9]*$/.test(x.fileId) && x.fileId.length <= 40 && str(x.fileName, 200) && Number.isFinite(x.size) && STATUS.includes(x.status)
      ? '' : 'check the fields.');
}
