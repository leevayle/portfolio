import { useCallback, useEffect, useState } from 'react';
import { NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { ExternalLink, FileText, FolderOpen, Images, LayoutDashboard, LogOut, Inbox, PenLine, Settings as Cog, Sparkles, User, BarChart3 } from 'lucide-react';
import { api } from '../lib/api.js';
import { useTitle } from '../lib/useTitle.js';
import { formatBytes } from '../lib/util.js';
import { ThemeSwitch } from '../site/parts.jsx';
import { AdminProvider, useAdmin } from './store.jsx';
import { Notice, ToastProvider } from './ui.jsx';
import { normalizeRole } from '../../functions/_lib/roles.js';
import Overview from './overview.jsx';
import { Cvs, Journal, Projects, Services } from './collections.jsx';
import { About, Settings } from './profile.jsx';
import Messages, { MessagesProvider, useMessages } from './inbox.jsx';
import MessageDetail from './MessageDetail.jsx';
import PostEditor from './PostEditor.jsx';
import Media from './media.jsx';
import Analytics from './analytics.jsx';
import '../styles/admin.css';

function Login({ onDone, notice }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useTitle('Admin sign in');

  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    if (!password) return setError('Enter your password.');
    setBusy(true);
    setError('');
    try {
      await api.login(email.trim(), password);
      onDone();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <main className="login">
      <form onSubmit={submit} noValidate>
        <h1>Welcome back</h1>
        <p className="login-lead">Sign in to manage your portfolio, journal and messages.</p>
        {notice}
        <div className="field">
          <label htmlFor="email">Email</label>
          <input
            id="email"
            className="input"
            type="email"
            autoComplete="username"
            autoFocus
            placeholder="you@example.com"
            value={email}
            onChange={(e) => { setEmail(e.target.value); setError(''); }}
          />
        </div>
        <div className="field" data-invalid={Boolean(error)}>
          <label htmlFor="pw">Password</label>
          <div className="pw-wrap">
            <input
              id="pw"
              className="input"
              type={showPw ? 'text' : 'password'}
              autoComplete="current-password"
              value={password}
              onChange={(e) => { setPassword(e.target.value); setError(''); }}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? 'pw-err' : undefined}
            />
            <button
              type="button"
              className="pw-toggle"
              onClick={() => setShowPw((v) => !v)}
              aria-label={showPw ? 'Hide password' : 'Show password'}
            >
              {showPw ? 'Hide' : 'Show'}
            </button>
          </div>
          {error && <p id="pw-err" className="field-error" role="alert">{error}</p>}
        </div>
        <button className="btn-a primary block" type="submit" disabled={busy}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
        <p className="login-foot"><a href="/">Back to the site</a> <ThemeSwitch /></p>
      </form>
    </main>
  );
}

const NAV = [
  ['/admin', 'Overview', LayoutDashboard, true],
  ['/admin/projects', 'Projects', FolderOpen],
  ['/admin/services', 'Services', Sparkles],
  ['/admin/about', 'About', User],
  ['/admin/cv', 'CV', FileText],
  ['/admin/journal', 'Journal', PenLine],
  ['/admin/messages', 'Messages', Inbox],
  ['/admin/media', 'Media', Images],
  ['/admin/analytics', 'Analytics', BarChart3],
  ['/admin/settings', 'Settings', Cog],
];

const FREE_KV_BYTES = 1024 * 1024 * 1024;

function Shell({ onSignOut, user }) {
  const { status, error, reload } = useAdmin();
  const messages = useMessages();
  const { pathname } = useLocation();
  const role = normalizeRole(user?.role);
  const journalOnly = role === 'journal';
  const contentOnly = role === 'content';
  const messagesOnly = role === 'messages';
  const unread = messages.items.filter((m) => !m.read).length;
  const wide = /^\/admin\/journal\/.+/.test(pathname);
  const [mediaBytes, setMediaBytes] = useState(null);

  useEffect(() => {
    document.title = `${unread ? `(${unread}) ` : ''}Admin · Leevayle`;
  }, [unread]);

  useEffect(() => {
    if (status !== 'ready' || journalOnly || messagesOnly) return;
    api.listMedia().then(
      ({ items }) => setMediaBytes((items || []).reduce((sum, m) => sum + (m.size || 0), 0)),
      () => setMediaBytes(0)
    );
  }, [status, journalOnly, messagesOnly]);

  const usedPct = mediaBytes == null ? 0 : Math.max(1, Math.min(100, (mediaBytes / FREE_KV_BYTES) * 100));
  const visibleNav = NAV.filter(([to]) => {
    if (journalOnly) return to === '/admin/journal';
    if (messagesOnly) return to === '/admin/messages';
    if (contentOnly) return ['/admin/projects', '/admin/services', '/admin/about', '/admin/cv', '/admin/media'].includes(to);
    return true;
  });
  const home = journalOnly ? '/admin/journal' : messagesOnly ? '/admin/messages' : contentOnly ? '/admin/projects' : '/admin';

  return (
    <div className="admin">
      <aside className="side">
        <div className="side-top">
          <strong className="side-brand">Admin</strong>
          <ThemeSwitch />
        </div>
        <nav aria-label="Admin">
          <ul>
            {visibleNav.map(([to, label, Icon, end]) => (
              <li key={to}>
                <NavLink to={to} end={end}>
                  <Icon size={18} aria-hidden="true" /> {label}
                  {to === '/admin/messages' && unread > 0 && (
                    <span className="nav-badge" aria-hidden="true">{unread > 99 ? '99+' : unread}</span>
                  )}
                  {to === '/admin/messages' && unread > 0 && <span className="sr-only">, {unread} unread</span>}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className="side-foot">
          {!journalOnly && !messagesOnly && (
            <div className="side-storage" aria-label="Storage usage">
              <div className="meter" role="img" aria-label={mediaBytes == null ? 'Loading storage' : `Images use ${formatBytes(mediaBytes)} of 1 GB`}>
                <span style={{ width: `${usedPct}%` }} />
              </div>
              <p className="side-storage-label">
                {mediaBytes == null ? 'Storage…' : `${formatBytes(mediaBytes) || '0 KB'} / 1 GB`}
              </p>
            </div>
          )}
          <a href="/" target="_blank" rel="noopener noreferrer"><ExternalLink size={16} aria-hidden="true" /> View site<span className="sr-only"> (opens in a new tab)</span></a>
          <button type="button" onClick={onSignOut}><LogOut size={16} aria-hidden="true" /> Sign out</button>
        </div>
      </aside>

      <main className={`content${wide ? ' wide' : ''}`} id="main">
        {status === 'loading' && <p role="status">Loading your content…</p>}
        {status === 'error' && (
          <Notice kind="error" action={<button className="btn-a secondary" style={{ marginTop: 10 }} onClick={reload}>Try again</button>}>
            <p><strong>Your content could not load.</strong> {error?.message}</p>
          </Notice>
        )}
        {status === 'ready' && (
          <Routes>
            {journalOnly ? (
              <>
                <Route path="journal" element={<Journal />} />
                <Route path="journal/:id" element={<PostEditor />} />
                <Route path="*" element={<Navigate to={home} replace />} />
              </>
            ) : messagesOnly ? (
              <>
                <Route path="messages" element={<Messages />} />
                <Route path="messages/:id" element={<MessageDetail />} />
                <Route path="*" element={<Navigate to={home} replace />} />
              </>
            ) : contentOnly ? (
              <>
                <Route index element={<Navigate to={home} replace />} />
                <Route path="projects" element={<Projects />} />
                <Route path="services" element={<Services />} />
                <Route path="about" element={<About />} />
                <Route path="cv" element={<Cvs />} />
                <Route path="media" element={<Media />} />
                <Route path="*" element={<Navigate to={home} replace />} />
              </>
            ) : (
              <>
                <Route index element={<Overview />} />
                <Route path="projects" element={<Projects />} />
                <Route path="services" element={<Services />} />
                <Route path="about" element={<About />} />
                <Route path="cv" element={<Cvs />} />
                <Route path="journal" element={<Journal />} />
                <Route path="journal/:id" element={<PostEditor />} />
                <Route path="messages" element={<Messages />} />
                <Route path="messages/:id" element={<MessageDetail />} />
                <Route path="media" element={<Media />} />
                <Route path="analytics" element={<Analytics />} />
                <Route path="analytics/views" element={<Analytics section="views" />} />
                <Route path="analytics/views/:ip" element={<Analytics section="device" />} />
                <Route path="analytics/downloads" element={<Analytics section="downloads" />} />
                <Route path="analytics/countries" element={<Analytics section="countries" />} />
                <Route path="settings" element={<Settings />} />
                <Route path="*" element={<Navigate to="/admin" replace />} />
              </>
            )}
          </Routes>
        )}
      </main>
    </div>
  );
}

export default function AdminApp() {
  const [auth, setAuth] = useState({ status: 'checking' }); // checking | out | in | problem
  const [lost, setLost] = useState(false);

  const check = useCallback(async () => {
    try {
      const result = await api.session();
      setAuth({ status: 'in', user: result.user });
    } catch (e) {
      if (e.status === 401) setAuth({ status: 'out' });
      else setAuth({ status: 'problem', error: e });
    }
  }, []);
  useEffect(() => { check(); }, [check]);

  const signedOut = useCallback(() => { setLost(true); setAuth({ status: 'out' }); }, []);
  const signOut = async () => { await api.logout().catch(() => {}); setLost(false); setAuth({ status: 'out' }); };

  if (auth.status === 'checking') return <main className="login"><p role="status">Checking your session…</p></main>;

  if (auth.status === 'problem') {
    const e = auth.error;
    const noBackend = e.code === 'no_backend';
    return (
      <main className="login">
        <div className="login-card">
          <h1>Admin isn't connected yet</h1>
          <Notice kind="warn">
            <p>{noBackend ? 'The API is not running. The admin only works on Cloudflare Pages or with “npm run dev:full”.' : e.message}</p>
          </Notice>
          <p>Follow the setup steps in README.md (step 4), then reload this page.</p>
          <button className="btn-a primary" onClick={check}>Try again</button>
        </div>
      </main>
    );
  }

  if (auth.status === 'out') {
    return (
      <Login
        onDone={check}
        notice={lost ? <Notice kind="warn"><p>Your session ended. Sign in again to keep editing. Unsaved changes in the last panel were not saved.</p></Notice> : null}
      />
    );
  }

  return (
    <ToastProvider>
      <AdminProvider onSignedOut={signedOut} user={auth.user}>
        <MessagesProvider enabled={['owner', 'admin', 'superadmin', 'messages'].includes(normalizeRole(auth.user?.role))}>
          <Shell onSignOut={signOut} user={auth.user} />
        </MessagesProvider>
      </AdminProvider>
    </ToastProvider>
  );
}
