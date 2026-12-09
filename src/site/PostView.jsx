import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { cleanHtml, readMinutes, toHtml } from '../lib/sanitize.js';
import { formatDate } from '../lib/util.js';

// The journal post exactly as visitors see it. Also used by the admin preview.
export default function PostView({ post }) {
  const html = useMemo(() => cleanHtml(toHtml(post.body)), [post.body]);
  const mins = useMemo(() => readMinutes(post.body), [post.body]);
  const hasBody = html.replace(/<[^>]*>/g, '').trim() || /<(img|video|iframe)/.test(html);

  return (
    <article className="section" style={{ paddingTop: 48 }}>
      <div className="container">
        <Link className="back" to="/journal">
          <ArrowLeft size={18} aria-hidden="true" /> All posts
        </Link>
        <div className="article">
          <p className="post-meta">
            <time dateTime={post.date}>{formatDate(post.date)}</time> · {mins} min read
          </p>
          <h1 style={{ fontSize: 'clamp(2rem, 3vw + 1rem, 2.75rem)' }}>{post.title || 'Untitled post'}</h1>
        </div>
        {post.cover && <img className="project-hero" src={post.cover} alt="" style={{ margin: '24px 0 40px' }} />}
        <div className="article">
          {hasBody ? (
            <div className="prose" dangerouslySetInnerHTML={{ __html: html }} />
          ) : (
            <p>Nothing written yet.</p>
          )}
        </div>
      </div>
    </article>
  );
}
