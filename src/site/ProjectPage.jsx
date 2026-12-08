import { useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useContent } from '../lib/content.jsx';
import { useTitle } from '../lib/useTitle.js';
import { paragraphs, safeHref } from '../lib/util.js';
import { PageSkeleton } from './parts.jsx';
import NotFound from './NotFound.jsx';

export default function ProjectPage() {
  const { id } = useParams();
  const { content, loading } = useContent();
  const dialog = useRef(null);
  const [shot, setShot] = useState(0);

  const index = content.projects.findIndex((p) => p.id === id);
  const project = content.projects[index];
  useTitle(project?.title);

  if (loading) return <PageSkeleton />;
  if (!project) return <NotFound what="project" />;

  const prev = content.projects[index - 1];
  const next = content.projects[index + 1];
  const gallery = project.images || [];
  const link = safeHref(project.link);
  const meta = [
    ['Category', project.subtitle],
    ['Client', project.client],
    ['Year', project.year],
  ].filter(([, v]) => v);

  const open = (i) => {
    setShot(i);
    dialog.current?.showModal();
  };
  const step = (d) => setShot((s) => (s + d + gallery.length) % gallery.length);

  return (
    <section className="section" style={{ paddingTop: 48 }}>
      <div className="container">
        <Link className="back" to="/portfolio">
          <ArrowLeft size={18} aria-hidden="true" /> All projects
        </Link>
        <h1>{project.title}</h1>
        <img className="project-hero" src={project.image} alt={project.title} style={{ marginTop: 24 }} />

        {(project.summary || meta.length > 0 || link) && (
          <div className="project-body">
            <div>
              {paragraphs(project.summary).map((p, i) => (
                <p key={i} className={i === 0 ? 'lead' : undefined}>
                  {p}
                </p>
              ))}
            </div>
            <div>
              {meta.length > 0 && (
                <dl className="meta">
                  {meta.map(([k, v]) => (
                    <div key={k}>
                      <dt>{k}</dt>
                      <dd>{v}</dd>
                    </div>
                  ))}
                </dl>
              )}
              {link && (
                <a className="btn btn-main" style={{ marginTop: 24 }} href={link} target="_blank" rel="noopener noreferrer">
                  Visit project
                </a>
              )}
            </div>
          </div>
        )}

        {gallery.length > 0 && (
          <div className="gallery">
            {gallery.map((src, i) => (
              <button key={src + i} type="button" onClick={() => open(i)} aria-label={`Open image ${i + 1} of ${gallery.length}`}>
                <img src={src} alt="" loading="lazy" />
              </button>
            ))}
          </div>
        )}

        <nav className="pager" aria-label="More projects">
          {prev ? <Link to={`/portfolio/${prev.id}`}>Previous: {prev.title}</Link> : <span />}
          {next ? <Link to={`/portfolio/${next.id}`}>Next: {next.title}</Link> : <span />}
        </nav>
      </div>

      <dialog
        ref={dialog}
        className="lightbox"
        aria-label={`${project.title} gallery`}
        onClick={(e) => e.target === dialog.current && dialog.current.close()}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft') step(-1);
          if (e.key === 'ArrowRight') step(1);
        }}
      >
        <div className="lightbox-inner">
          {gallery[shot] && <img src={gallery[shot]} alt={`${project.title}, image ${shot + 1} of ${gallery.length}`} />}
          <div className="lightbox-bar">
            {gallery.length > 1 && (
              <>
                <button type="button" onClick={() => step(-1)}>Previous</button>
                <button type="button" onClick={() => step(1)}>Next</button>
              </>
            )}
            <button type="button" onClick={() => dialog.current.close()}>Close</button>
          </div>
        </div>
      </dialog>
    </section>
  );
}
