import { useContent } from '../lib/content.jsx';
import { useTitle } from '../lib/useTitle.js';
import { PageSkeleton, ProjectGrid } from './parts.jsx';

export default function Portfolio() {
  const { content, loading } = useContent();
  useTitle('Portfolio');
  if (loading) return <PageSkeleton />;
  return (
    <>
      <section className="page-head">
        <div className="container">
          <h1>Portfolio</h1>
          <p>A selection of recent work. Choose a project to see more.</p>
        </div>
      </section>
      <section style={{ paddingBottom: 'clamp(56px, 8vw, 100px)' }}>
        <div className="container">
          <ProjectGrid projects={content.projects} categories={content.categories} />
        </div>
      </section>
    </>
  );
}
