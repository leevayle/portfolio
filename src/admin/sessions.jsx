import { useCallback, useEffect, useState } from 'react';
import { Monitor, Smartphone } from 'lucide-react';
import { api } from '../lib/api.js';
import { formatDate, timeAgo } from '../lib/util.js';
import { Notice, useToast } from './ui.jsx';
import { roleLabel } from '../../functions/_lib/roles.js';

function describeDevice(ua = '') {
  const browser = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox'
    : /Chrome\//.test(ua) || /CriOS\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Browser';
  const os = /Windows/.test(ua) ? 'Windows' : /Android/.test(ua) ? 'Android' : /iPhone|iPad|iPod/.test(ua) ? 'iOS'
    : /Mac OS X|Macintosh/.test(ua) ? 'macOS' : /CrOS/.test(ua) ? 'ChromeOS' : /Linux/.test(ua) ? 'Linux' : 'an unknown system';
  return { label: `${browser} on ${os}`, mobile: /Android|iPhone|iPad|iPod/.test(ua) };
}

// Everywhere you are signed in. Revoking a session signs that device out.
export default function SessionsPanel() {
  const toast = useToast();
  const [state, setState] = useState({ status: 'loading', items: [], error: '' });
  const [busy, setBusy] = useState('');

  const load = useCallback(() => {
    api.listSessions().then(
      ({ items }) => setState({ status: 'ready', items, error: '' }),
      (e) => setState({ status: 'error', items: [], error: e.message })
    );
  }, []);
  useEffect(load, [load]);

  async function revoke(item) {
    setBusy(item.id);
    try {
      await api.revokeSession(item.id);
      setState((s) => ({ ...s, items: s.items.filter((x) => x.id !== item.id) }));
      toast({ message: `${describeDevice(item.ua).label} was signed out. It can take up to a minute to take effect everywhere.` });
    } catch (e) {
      toast({ kind: 'error', message: `Could not sign that device out. ${e.message}` });
    } finally {
      setBusy('');
    }
  }
  async function revokeMany(scope) {
    setBusy(scope);
    try {
      const { revoked } = await api.revokeSessions(scope);
      if (scope === 'all') return window.location.reload(); // this session is gone too, so back to sign in
      setState((s) => ({ ...s, items: s.items.filter((x) => x.current) }));
      toast({ message: revoked ? `Signed out ${revoked} other ${revoked === 1 ? 'device' : 'devices'}.` : 'There were no other devices.' });
    } catch (e) {
      toast({ kind: 'error', message: `Could not sign devices out. ${e.message}` });
    } finally {
      setBusy('');
    }
  }

  const others = state.items.filter((s) => !s.current).length;

  return (
    <section className="panel wide" aria-labelledby="sessions-title">
      <div className="panel-head">
        <div>
          <h2 id="sessions-title">Active sessions</h2>
          <p className="field-hint">Everyone who is signed in to this admin, and on which device. Sessions end by themselves after 7 days. If you don't recognise one, sign it out and change that password.</p>
        </div>
        <div className="row wrap">
          <button type="button" className="btn-a secondary" disabled={!others || Boolean(busy)} onClick={() => revokeMany('others')}>
            {busy === 'others' ? 'Signing out…' : 'Sign out everyone else'}
          </button>
          <button type="button" className="btn-a ghost danger" disabled={Boolean(busy)} onClick={() => revokeMany('all')}>
            {busy === 'all' ? 'Signing out…' : 'Sign out everyone, including me'}
          </button>
        </div>
      </div>

      {state.status === 'loading' && <p role="status">Loading sessions…</p>}
      {state.status === 'error' && (
        <Notice kind="error" action={<button type="button" className="btn-a secondary" style={{ marginTop: 10 }} onClick={load}>Try again</button>}>
          <p><strong>Sessions could not load.</strong> {state.error}</p>
        </Notice>
      )}
      {state.status === 'ready' && (
        <ul className="sessions">
          {state.items.map((s) => {
            const d = describeDevice(s.ua);
            const place = [s.city, s.country].filter(Boolean).join(', ') || 'Location unknown';
            const Icon = d.mobile ? Smartphone : Monitor;
            return (
              <li key={s.id} data-current={s.current}>
                <Icon size={22} aria-hidden="true" className="session-icon" />
                <div className="session-main">
                  <strong>{s.name || 'Owner'} <span className="who-role">{roleLabel(s.role)}</span> {s.current && <span className="badge" data-kind="live">This device</span>}</strong>
                  <span>{d.label} · {place}{s.ip ? ` · ${s.ip}` : ''}</span>
                  <span>Signed in {formatDate(s.createdAt)} · Active {timeAgo(s.lastSeen)}</span>
                </div>
                {s.current ? (
                  <span className="field-hint">Use Sign out in the menu to leave this one.</span>
                ) : (
                  <button type="button" className="btn-a secondary sm" disabled={Boolean(busy)} onClick={() => revoke(s)}>
                    {busy === s.id ? 'Signing out…' : 'Sign out'}<span className="sr-only"> {d.label}</span>
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
