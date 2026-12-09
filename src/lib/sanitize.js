import DOMPurify from 'dompurify';

// Embeds are only allowed from these video sites.
const EMBED_HOSTS = ['www.youtube-nocookie.com', 'www.youtube.com', 'player.vimeo.com'];

DOMPurify.addHook('uponSanitizeElement', (node, data) => {
  if (data.tagName === 'iframe') {
    let ok = false;
    try {
      const u = new URL(node.getAttribute('src') || '', location.origin);
      ok = u.protocol === 'https:' && EMBED_HOSTS.includes(u.hostname);
    } catch {
      ok = false;
    }
    if (!ok) node.parentNode?.removeChild(node);
  }
});
DOMPurify.addHook('afterSanitizeAttributes', (node) => {
  if (node.tagName === 'A' && node.getAttribute('target') === '_blank') {
    node.setAttribute('rel', 'noopener noreferrer');
  }
});

export function cleanHtml(html) {
  return DOMPurify.sanitize(html, {
    ADD_TAGS: ['iframe'],
    ADD_ATTR: ['target', 'allowfullscreen', 'allow', 'frameborder', 'loading', 'data-size', 'controls', 'playsinline', 'preload'],
  });
}

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// Posts written before the editor existed are plain text with blank lines between paragraphs.
export function toHtml(body) {
  const text = String(body || '');
  if (/^\s*</.test(text)) return text;
  return text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`)
    .join('');
}

export function wordCount(html) {
  const text = new DOMParser().parseFromString(toHtml(html), 'text/html').body.textContent || '';
  return text.trim() ? text.trim().split(/\s+/).length : 0;
}

export const readMinutes = (html) => Math.max(1, Math.round(wordCount(html) / 220));
