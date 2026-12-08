import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../lib/theme.jsx';
import { ServiceIcon } from '../lib/icons.jsx';

export function ThemeSwitch() {
  const { theme, toggle } = useTheme();
  const next = theme === 'dark' ? 'light' : 'dark';
  return (
    <button type="button" className="theme-switch" onClick={toggle} aria-label={`Switch to ${next} theme`} title={`Switch to ${next} theme`}>
      {theme === 'dark' ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
    </button>
  );
}

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// The headline's rotating phrase. Screen readers get the full list once, not every change.
export function RotatingWords({ words }) {
  const list = useMemo(() => words.filter(Boolean), [words]);
  const [i, setI] = useState(0);
  const still = reducedMotion();

  useEffect(() => {
    if (still || list.length < 2) return undefined;
    const t = setInterval(() => setI((n) => (n + 1) % list.length), 3600);
    return () => clearInterval(t);
  }, [list, still]);

  if (!list.length) return null;
  return (
    <>
      <span className="sr-only">{list.join(' ')}</span>
      <span key={i} className="rotating" data-animate={!still && list.length > 1} aria-hidden="true">
        {list[i % list.length]}
      </span>
    </>
  );
}

export function ProjectGrid({ projects, categories }) {
  const [filter, setFilter] = useState('all');
  // Only offer filters that have at least one project.
  const used = categories.filter((c) => projects.some((p) => p.categories?.includes(c.id)));
  const shown = filter === 'all' ? projects : projects.filter((p) => p.categories?.includes(filter));

  if (!projects.length) {
    return (
      <div className="empty">
        <h3>Projects are on the way</h3>
        <p>New work will appear here soon.</p>
      </div>
    );
  }

  return (
    <>
      {used.length > 0 && (
        <div className="filters" role="group" aria-label="Filter projects">
          <button type="button" aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>
            All projects
          </button>
          {used.map((c) => (
            <button key={c.id} type="button" aria-pressed={filter === c.id} onClick={() => setFilter(c.id)}>
              {c.label}
            </button>
          ))}
        </div>
      )}
      <ul className="grid">
        {shown.map((p) => (
          <li key={p.id} className="tile">
            <img src={p.image} alt="" loading="lazy" />
            <Link className="tile-link" to={`/portfolio/${p.id}`}>
              <span className="tile-caption">
                <strong>{p.title}</strong>
                {p.subtitle && <span>{p.subtitle}</span>}
              </span>
              <span className="sr-only">View project</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}

export function Services({ services }) {
  if (!services.length) return null;
  return (
    <div className="services">
      {services.map((s) => (
        <div key={s.id} className="service">
          <ServiceIcon name={s.icon} />
          <h4>{s.title}</h4>
          <p>{s.description}</p>
        </div>
      ))}
    </div>
  );
}

export function Cta({ title }) {
  return (
    <section className="cta">
      <div className="container">
        <div className="cta-band">
          <h3>{title}</h3>
          <Link className="btn btn-light" to="/contact">
            Contact me
          </Link>
        </div>
      </div>
    </section>
  );
}

export function SkillBar({ skill }) {
  const ref = useRef(null);
  const [seen, setSeen] = useState(reducedMotion());
  useEffect(() => {
    if (seen || !ref.current) return undefined;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) {
        setSeen(true);
        io.disconnect();
      }
    });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [seen]);
  const pct = Math.max(0, Math.min(100, Number(skill.percent) || 0));
  return (
    <div className="skill" ref={ref}>
      <div className="skill-head">
        <span>{skill.label}</span>
        <span>{pct}%</span>
      </div>
      <div className="bar" data-in={seen} style={{ '--w': `${pct}%` }} role="img" aria-label={`${skill.label}: ${pct} percent`}>
        <span />
      </div>
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div className="container skeleton" role="status" aria-label="Loading">
      <i />
      <i />
      <i />
    </div>
  );
}
