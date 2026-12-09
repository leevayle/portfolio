import { Link } from 'react-router-dom';
import { useContent } from '../lib/content.jsx';
import { useTitle } from '../lib/useTitle.js';
import { formatDate } from '../lib/util.js';
import { PageSkeleton } from './parts.jsx';

export default function Journal() {
  const { content, loading } = useContent();
  useTitle('Journal');
  if (loading) return <PageSkeleton />;
  const posts = [...content.posts].sort((a, b) => (b.date || '').localeCompare(a.date || ''));

  return (
    <>
      <section className="page-head">
        <div className="container">
          <h1>Journal</h1>
          <p>Notes and tips on design, marketing, video, code and photography.</p>
        </div>
      </section>
      <section style={{ paddingBottom: 'clamp(56px, 8vw, 100px)' }}>
        <div className="container">
          {posts.length === 0 ? (
            <div className="empty">
              <h3>No posts yet</h3>
              <p>Check back soon.</p>
            </div>
          ) : (
            <ul className="posts">
              {posts.map((p) => (
                <li key={p.id} className="post-card">
                  <Link to={`/journal/${p.id}`}>
                    {p.cover ? <img src={p.cover} alt="" loading="lazy" /> : <div className="cover-empty" />}
                    <time dateTime={p.date}>{formatDate(p.date)}</time>
                    <h4>{p.title}</h4>
                  </Link>
                  <p>{p.excerpt}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </>
  );
}
