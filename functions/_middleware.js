import { DEFAULTS, absolute, baseUrl, clip, esc, isLive, jsonLd, loadDoc } from './_lib/seo.js';
import { describeError } from './_lib/http.js';
import { secure } from './_lib/security.js';
import { embed, publicContent, publicPost } from './_lib/public.js';

const STATIC = {
  '/about': (n) => ({ title: `About · ${n}` }),
  '/portfolio': (n) => ({ title: `Portfolio · ${n}` }),
  '/journal': (n) => ({ title: `Journal · ${n}` }),
  '/contact': (n) => ({ title: `Contact · ${n}` }),
};

function describe(path, doc, base) {
  const site = { ...DEFAULTS, ...(doc?.site || {}) };
  const seo = site.seo || {};
  const name = site.name || DEFAULTS.name;
  const home = base + '/';
  const defaultImage = absolute(base, seo.image);
  const person = { '@type': 'Person', name, url: home, sameAs: (site.socials || []).map((s) => s.url).filter((u) => /^https?:\/\//.test(u)) };

  const m = {
    status: 200, type: 'website', canonical: base + (path === '/' ? '/' : path), image: defaultImage, noindex: Boolean(seo.noindex), ld: [], rootHtml: '',
    title: null, description: seo.description || clip(site.intro || DEFAULTS.intro),
  };

  if (path === '/') {
    m.title = seo.title || null; // keep the title from index.html when none is set
    m.ld.push({ '@context': 'https://schema.org', '@type': 'WebSite', name, url: home }, { '@context': 'https://schema.org', ...person });
    return m;
  }
  if (path === '/about') {
    m.title = `About ${doc?.about?.name || name} · ${name}`;
    m.description = clip((doc?.about?.bio || '').split(/\n{2,}/)[0]) || m.description;
    if (doc?.about?.photo) m.image = absolute(base, doc.about.photo);
    return m;
  }
  if (path === '/portfolio') {
    m.title = `Portfolio · ${name}`;
    const cats = (doc?.categories || []).map((c) => c.label).join(', ');
    m.description = `Selected work by ${name}${cats ? `: ${cats}` : ''}.`;
    return m;
  }
  if (path === '/contact') {
    m.title = `Contact · ${name}`;
    m.description = `Get in touch with ${name} about a project.`;
    return m;
  }
  if (path === '/journal') {
    m.title = `Journal · ${name}`;
    m.description = `Notes on design, marketing, video, code and photography by ${name}.`;
    return m;
  }

  let hit;
  if ((hit = path.match(/^\/portfolio\/([^/]+)$/))) {
    const p = (doc?.projects || []).find((x) => x.id === hit[1] && isLive(x));
    if (!p) return { ...m, status: 404, noindex: true, title: `Not found · ${name}` };
    m.title = `${p.title} · ${name}`;
    m.description = clip(p.summary) || `${p.title}${p.subtitle ? `, ${p.subtitle}` : ''}: a project by ${name}.`;
    if (p.image) m.image = absolute(base, p.image);
    m.ld.push({ '@context': 'https://schema.org', '@type': 'CreativeWork', name: p.title, description: m.description, image: m.image || undefined, url: m.canonical, creator: person });
    m.rootHtml = `<article><h1>${esc(p.title)}</h1><p>${esc(m.description)}</p></article>`;
    return m;
  }
  if ((hit = path.match(/^\/journal\/([^/]+)$/))) {
    const p = (doc?.posts || []).find((x) => x.id === hit[1] && isLive(x));
    if (!p) return { ...m, status: 404, noindex: true, title: `Not found · ${name}` };
    m.type = 'article';
    m.title = `${p.title} · ${name}`;
    m.description = clip(p.seoDescription || p.excerpt || p.body);
    if (p.cover) m.image = absolute(base, p.cover);
    m.article = { published: p.date };
    m.ld.push({
      '@context': 'https://schema.org', '@type': 'BlogPosting', headline: p.title, description: m.description,
      image: m.image ? [m.image] : undefined, datePublished: p.date, dateModified: doc?.updatedAt || p.date,
      author: person, publisher: person, mainEntityOfPage: m.canonical, url: m.canonical,
    });
    m.rootHtml = `<article><h1>${esc(p.title)}</h1><p>${esc(m.description)}</p></article>`;
    return m;
  }
  if (STATIC[path]) return m;
  return { ...m, status: 404, noindex: true, title: `Not found · ${name}` };
}

function tags(m, site, base) {
  const name = site.name || DEFAULTS.name;
  const seo = site.seo || {};
  const out = [];
  out.push(`<link rel="canonical" href="${esc(m.canonical)}">`);
  out.push(`<meta name="description" content="${esc(m.description)}">`);
  out.push(`<meta name="robots" content="${m.noindex ? 'noindex, nofollow' : 'index, follow, max-image-preview:large'}">`);
  out.push(`<meta property="og:site_name" content="${esc(name)}">`);
  out.push(`<meta property="og:type" content="${m.type}">`);
  out.push(`<meta property="og:title" content="${esc(m.title || site.name)}">`);
  out.push(`<meta property="og:description" content="${esc(m.description)}">`);
  out.push(`<meta property="og:url" content="${esc(m.canonical)}">`);
  if (m.image) out.push(`<meta property="og:image" content="${esc(m.image)}">`);
  if (m.article?.published) out.push(`<meta property="article:published_time" content="${esc(m.article.published)}">`);
  out.push(`<meta name="twitter:card" content="${m.image ? 'summary_large_image' : 'summary'}">`);
  out.push(`<meta name="twitter:title" content="${esc(m.title || site.name)}">`);
  out.push(`<meta name="twitter:description" content="${esc(m.description)}">`);
  if (m.image) out.push(`<meta name="twitter:image" content="${esc(m.image)}">`);
  out.push(`<link rel="alternate" type="application/rss+xml" title="${esc(name)} Journal" href="${esc(base)}/rss.xml">`);
  if (seo.googleVerification) out.push(`<meta name="google-site-verification" content="${esc(seo.googleVerification)}">`);
  if (seo.bingVerification) out.push(`<meta name="msvalidate.01" content="${esc(seo.bingVerification)}">`);
  for (const ld of m.ld) out.push(`<script type="application/ld+json">${jsonLd(ld)}</script>`);
  return out.join('\n');
}

async function handle(ctx) {
  const { request, env } = ctx;
  let res;
  try {
    res = await ctx.next();
  } catch (e) {
    return new URL(request.url).pathname.startsWith('/api/') ? describeError(e) : new Response('Something went wrong.', { status: 500 });
  }
  const url = new URL(request.url);
  const path = url.pathname.length > 1 ? url.pathname.replace(/\/+$/, '') : url.pathname;

  if (request.method !== 'GET' || !(res.headers.get('Content-Type') || '').includes('text/html')) return res;

  if (path.startsWith('/admin') || path.startsWith('/preview')) {
    const r = new Response(res.body, res);
    r.headers.set('X-Robots-Tag', 'noindex, nofollow');
    return r;
  }

  const doc = await loadDoc(ctx);
  const site = { ...DEFAULTS, ...(doc?.site || {}) };
  const base = baseUrl(env, request, doc);
  const m = describe(path, doc, base);

  return new HTMLRewriter()
    .on('title', { element(e) { if (m.title) e.setInnerContent(m.title); } })
    .on('meta[name="description"]', { element(e) { e.remove(); } })
    .on('head', { element(e) { e.append(tags(m, site, base), { html: true }); } })
    .on('div#root', {
      element(e) {
        if (m.rootHtml) e.setInnerContent(m.rootHtml, { html: true });
        // Hand the page its data now, so it needs no extra requests to show your content.
        if (doc && m.status === 200) {
          const post = path.startsWith('/journal/') ? publicPost(doc, path.slice(9)) : null;
          e.after(`<script type="application/json" id="lv-data">${embed({ content: publicContent(doc), post })}</script>`, { html: true });
        }
      },
    })
    .transform(new Response(res.body, { status: m.status, headers: res.headers }));
}

export async function onRequest(ctx) {
  return secure(await handle(ctx), ctx.request);
}
