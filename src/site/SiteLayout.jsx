import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { useContent } from '../lib/content.jsx';
import { api } from '../lib/api.js';
import { getDeviceId, safeHref } from '../lib/util.js';
import { ThemeSwitch } from './parts.jsx';

export default function SiteLayout() {
  const { content } = useContent();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const { site, posts } = content;

  useEffect(() => {
    setOpen(false);
    window.scrollTo(0, 0);
  }, [pathname]);

  // Lightweight analytics beacon for public pages (admin routes are not under this layout).
  useEffect(() => {
    if (pathname.startsWith('/admin')) return;
    const isProject = pathname.startsWith('/portfolio/') && pathname !== '/portfolio';
    api.track({
      type: isProject ? 'project' : 'view',
      path: pathname,
      referrer: document.referrer || '',
      ua: navigator.userAgent || '',
      projectId: isProject ? pathname.split('/').pop() : '',
      deviceId: getDeviceId(),
    });
  }, [pathname]);

  const links = [
    ['/', 'Home'],
    ['/about', 'About'],
    ['/portfolio', 'Portfolio'],
    ...(posts.length ? [['/journal', 'Journal']] : []),
    ['/contact', 'Contact'],
  ];
  const socials = (site.socials || []).filter((s) => safeHref(s.url));

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="site-header">
        <div className="container nav">
          <Link className="brand" to="/">
            {site.name}
            <span>.</span>
          </Link>
          <nav aria-label="Main" style={{ display: 'contents' }}>
            <ul className="nav-links" id="nav-links" data-open={open}>
              {links.map(([to, label]) => (
                <li key={to}>
                  <NavLink to={to} end={to === '/'}>
                    {label}
                  </NavLink>
                </li>
              ))}
            </ul>
            <div className="nav-tools">
              <ThemeSwitch />
              <button
                type="button"
                className="theme-switch nav-toggle"
                aria-expanded={open}
                aria-controls="nav-links"
                aria-label={open ? 'Close menu' : 'Open menu'}
                onClick={() => setOpen((o) => !o)}
              >
                {open ? <X size={18} aria-hidden="true" /> : <Menu size={18} aria-hidden="true" />}
              </button>
            </div>
          </nav>
        </div>
      </header>

      <main id="main" tabIndex={-1}>
        <Outlet />
      </main>

      <footer className="footer">
        <div className="container">
          <p>
            © {new Date().getFullYear()} {site.name}
          </p>
          {socials.length > 0 && (
            <ul aria-label="Social links">
              {socials.map((s) => (
                <li key={s.id}>
                  <a href={safeHref(s.url)} target="_blank" rel="noopener noreferrer">
                    {s.label}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="container footer-fineprint">
          <p>
            <Link to="/privacy" className="footer-privacy">Privacy Policy</Link>
            {' · '}           
          </p>
        </div>
      </footer>
    </>
  );
}
