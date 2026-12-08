import { useContent } from '../lib/content.jsx';
import { useTitle } from '../lib/useTitle.js';
import { paragraphs } from '../lib/util.js';
import { Cta, CvDownload, PageSkeleton, SkillBar } from './parts.jsx';

export default function About() {
  const { content, loading } = useContent();
  useTitle('About');
  if (loading) return <PageSkeleton />;
  const { about, site } = content;

  return (
    <>
      <section className="section" style={{ paddingBottom: 'clamp(40px, 6vw, 80px)' }}>
        <div className="container">
          <div className="about-photo">
            {about.photo ? (
              <img src={about.photo} alt={`Portrait of ${about.name}`} />
            ) : (
              <div className="monogram" aria-hidden="true">
                {(about.name || site.name || 'L').trim().charAt(0).toUpperCase()}
              </div>
            )}
          </div>
          <div className="about-top">
            <div>
              <h1 style={{ fontSize: 'clamp(2rem, 3vw + 1rem, 2.75rem)' }}>{about.name}</h1>
              <p className="lead">{about.headline}</p>
              {paragraphs(about.bio).map((p, i) => (
                <p key={i}>{p}</p>
              ))}
              <div className="banner-actions" style={{ marginTop: 28 }}>
                <CvDownload cvs={content.cvs} />
              </div>
            </div>
            {about.focus?.length > 0 && (
              <div>
                <h2 style={{ fontSize: '1.25rem' }}>What I do</h2>
                <ul className="focus-list">
                  {about.focus.map((f) => (
                    <li key={f}>{f}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      </section>

      {about.experience?.length > 0 && (
        <section className="section section-alt" aria-labelledby="exp-title">
          <div className="container split">
            <h2 id="exp-title" style={{ fontSize: '1.5rem' }}>
              Work experience
            </h2>
            <div className="experience">
              {about.experience.map((e) => (
                <div key={e.id}>
                  <time>{e.period}</time>
                  <h4>{e.title}</h4>
                  <p>{e.description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {about.skills?.length > 0 && (
        <section className="section" aria-labelledby="skills-title">
          <div className="container split">
            <h2 id="skills-title" style={{ fontSize: '1.5rem' }}>
              Skills
            </h2>
            <div>
              {about.skills.map((s) => (
                <SkillBar key={s.id} skill={s} />
              ))}
            </div>
          </div>
        </section>
      )}

      <Cta title={site.ctaTitle} />
    </>
  );
}
