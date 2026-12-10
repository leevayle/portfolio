import { useContent } from '../lib/content.jsx';
import { useTitle } from '../lib/useTitle.js';
import { Cta, CvDownload, PageSkeleton, ProjectGrid, RotatingWords, Services } from './parts.jsx';

export default function Home() {
  const { content, loading } = useContent();
  useTitle('');
  if (loading) return <PageSkeleton />;
  const { site, projects, categories, services } = content;

  return (
    <>
      <section className="banner">
        <div className="container">
          {site.availability?.show && (
            <p className="avail"><span className="avail-dot" aria-hidden="true" />{site.availability.text}</p>
          )}
          <h1>
            I handle <br />
            <RotatingWords words={site.rotatingWords} />
          </h1>
          <p className="lead">{site.intro}</p>
          <div className="banner-actions">
            <CvDownload cvs={content.cvs} />
          </div>
        </div>
      </section>

      <section aria-labelledby="work-title" style={{ paddingBottom: 'clamp(56px, 8vw, 100px)' }}>
        <div className="container">
          <h2 id="work-title" className="sr-only">
            Selected work
          </h2>
          <ProjectGrid projects={projects} categories={categories} />
        </div>
      </section>

      {services.length > 0 && (
        <section className="section section-alt" aria-labelledby="services-title">
          <div className="container">
            <div className="section-title">
              <h2 id="services-title">Core services.</h2>
              <p>What I can help you with, from first idea to finished work.</p>
            </div>
            <Services services={services} />
          </div>
        </section>
      )}

      <Cta title={site.ctaTitle} />
    </>
  );
}
