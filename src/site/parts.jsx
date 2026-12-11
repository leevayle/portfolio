import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, Download, FileDown, Moon, Sun } from 'lucide-react';
import { useTheme } from '../lib/theme.jsx';
import { ServiceIcon } from '../lib/icons.jsx';
import { api } from '../lib/api.js';
import { formatBytes, getDeviceId } from '../lib/util.js';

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

// "Download CV" button. Hover or focus expands the list of CV versions, each with its own
// download button. Tap or Enter toggles it on touch screens and keyboards.
export function CvDownload({ cvs }) {
  const list = cvs.filter((c) => c.fileId && c.status !== 'draft');
  const [open, setOpen] = useState(false);
  const wrap = useRef(null);
  const timer = useRef(0);

  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => !wrap.current?.contains(e.target) && setOpen(false);
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [open]);

  if (!list.length) return null;

  const canHover = () => matchMedia('(hover: hover)').matches;
  const enter = () => {
    clearTimeout(timer.current);
    if (canHover()) setOpen(true);
  };
  const leave = () => {
    if (!canHover()) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpen(false), 160);
  };

  const trackDownload = (c) => {
    api.track({
      type: 'download',
      path: typeof window !== 'undefined' ? window.location.pathname : '/',
      ua: typeof navigator !== 'undefined' ? navigator.userAgent : '',
      cvId: c.fileId || c.id,
      cvLabel: c.title || 'CV',
      deviceId: getDeviceId(),
    });
  };

  // One CV: no menu needed, the button downloads it directly.
  if (list.length === 1) {
    return (
      <a
        className="btn btn-main cv-single"
        href={`/api/cv/${list[0].fileId}`}
        download
        onClick={() => trackDownload(list[0])}
      >
        <FileDown size={18} aria-hidden="true" /> Download CV
      </a>
    );
  }

  return (
    <div
      className="cv"
      ref={wrap}
      data-open={open}
      onMouseEnter={enter}
      onMouseLeave={leave}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          setOpen(false);
          wrap.current?.querySelector('button')?.focus();
        }
      }}
      onBlur={(e) => !wrap.current.contains(e.relatedTarget) && setOpen(false)}
    >
      <button
        type="button"
        className="btn btn-main cv-trigger"
        aria-expanded={open}
        aria-controls="cv-menu"
        onClick={() => setOpen((o) => !o)}
      >
        <FileDown size={18} aria-hidden="true" /> Download CV
        <ChevronDown size={18} aria-hidden="true" className="cv-chevron" />
      </button>
      <div className="cv-panel" id="cv-menu" role="group" aria-label="Choose a CV to download">
        <div className="cv-card">
        <p className="cv-hint">Choose the CV that fits what you need</p>
        <ul>
          {list.map((c) => (
            <li key={c.id}>
              <div className="cv-info">
                <strong>{c.title}</strong>
                {c.description && <span>{c.description}</span>}
                <span className="cv-meta">{/\.docx$/i.test(c.fileName) ? 'Word' : 'PDF'} · {formatBytes(c.size)}</span>
              </div>
              <a
                className="cv-get"
                href={`/api/cv/${c.fileId}`}
                download
                aria-label={`Download CV: ${c.title}`}
                onClick={() => trackDownload(c)}
              >
                <Download size={16} aria-hidden="true" /> Download
              </a>
            </li>
          ))}
        </ul>
        </div>
      </div>
    </div>
  );
}
