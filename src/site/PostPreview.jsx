import { useEffect, useState } from 'react';
import { PageSkeleton } from './parts.jsx';
import PostView from './PostView.jsx';

// Loaded inside the admin's preview window. It shows whatever post the admin sends it,
// using the real site header, footer and styles, so the preview matches the live page.
export default function PostPreview() {
  const [post, setPost] = useState(null);

  useEffect(() => {
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex';
    document.head.appendChild(meta);

    const onMessage = (e) => {
      if (e.origin !== location.origin || e.source !== window.parent) return;
      if (e.data?.type !== 'preview') return;
      if (e.data.theme) document.documentElement.dataset.theme = e.data.theme;
      setPost(e.data.post);
    };
    window.addEventListener('message', onMessage);
    window.parent.postMessage({ type: 'preview-ready' }, location.origin);
    return () => {
      window.removeEventListener('message', onMessage);
      meta.remove();
    };
  }, []);

  return post ? <PostView post={post} /> : <PageSkeleton />;
}
