import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useContent } from '../lib/content.jsx';
import { useTitle } from '../lib/useTitle.js';
import { formatDate, paragraphs } from '../lib/util.js';
import { PageSkeleton } from './parts.jsx';
import NotFound from './NotFound.jsx';

export default function PostPage() {
  const { id } = useParams();
  const { content, loading } = useContent();
  const post = content.posts.find((p) => p.id === id);
  useTitle(post?.title);
  if (loading) return <PageSkeleton />;
  if (!post) return <NotFound what="post" />;

  return (
    <article className="section" style={{ paddingTop: 48 }}>
      <div className="container">
        <Link className="back" to="/journal">
          <ArrowLeft size={18} aria-hidden="true" /> All posts
        </Link>
        <div className="article">
          <time dateTime={post.date}>{formatDate(post.date)}</time>
          <h1 style={{ fontSize: 'clamp(2rem, 3vw + 1rem, 2.75rem)', marginTop: 8 }}>{post.title}</h1>
        </div>
        {post.cover && <img className="project-hero" src={post.cover} alt="" style={{ margin: '24px 0 40px' }} />}
        <div className="article">
          {paragraphs(post.body).map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </div>
      </div>
    </article>
  );
}
