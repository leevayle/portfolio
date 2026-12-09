import { Node } from '@tiptap/core';
import Image from '@tiptap/extension-image';

// Turns a YouTube or Vimeo link into an address that is safe to embed.
export function toEmbedUrl(input) {
  try {
    const u = new URL(String(input).trim());
    const host = u.hostname.replace(/^www\./, '').replace(/^m\./, '');
    let id = '';
    if (host === 'youtu.be') id = u.pathname.slice(1).split('/')[0];
    else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      if (u.pathname === '/watch') id = u.searchParams.get('v') || '';
      else if (/^\/(embed|shorts|live)\//.test(u.pathname)) id = u.pathname.split('/')[2] || '';
    }
    if (id && /^[\w-]{6,15}$/.test(id)) return `https://www.youtube-nocookie.com/embed/${id}`;
    if (host === 'vimeo.com' || host === 'player.vimeo.com') {
      const m = u.pathname.match(/(\d{5,})/);
      if (m) return `https://player.vimeo.com/video/${m[1]}`;
    }
  } catch {
    /* not a link */
  }
  return null;
}

// A responsive YouTube/Vimeo player.
export const Embed = Node.create({
  name: 'embed',
  group: 'block',
  atom: true,
  draggable: true,
  addAttributes() {
    return { src: { default: null } };
  },
  parseHTML() {
    return [{ tag: 'div.embed', getAttrs: (el) => ({ src: el.querySelector('iframe')?.getAttribute('src') }) }];
  },
  renderHTML({ HTMLAttributes }) {
    return [
      'div',
      { class: 'embed' },
      ['iframe', { src: HTMLAttributes.src, allowfullscreen: 'true', loading: 'lazy', frameborder: '0', allow: 'encrypted-media; picture-in-picture; fullscreen' }],
    ];
  },
});

// An uploaded video file.
export const Video = Node.create({
  name: 'video',
  group: 'block',
  atom: true,
  draggable: true,
  addAttributes() {
    return { src: { default: null } };
  },
  parseHTML() {
    return [{ tag: 'video[src]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return ['video', { src: HTMLAttributes.src, controls: 'true', playsinline: 'true', preload: 'metadata' }];
  },
});

// Image with a size choice (small, medium, full width).
export const SizedImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      size: {
        default: 'full',
        parseHTML: (el) => el.getAttribute('data-size') || 'full',
        renderHTML: (attrs) => ({ 'data-size': attrs.size }),
      },
    };
  },
});
