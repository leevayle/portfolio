import { useCallback, useEffect, useState } from 'react';
import { Monitor, Smartphone, Globe, Download, Eye, MapPin, RefreshCw } from 'lucide-react';
import { api } from '../lib/api.js';
import { formatDate, timeAgo } from '../lib/util.js';
import { Notice, useToast } from './ui.jsx';
import { useTitle } from '../lib/useTitle.js';

function describeDevice(ua = '') {
  const browser = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox'
    : /Chrome\//.test(ua) || /CriOS\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Browser';
  const os = /Windows/.test(ua) ? 'Windows' : /Android/.test(ua) ? 'Android' : /iPhone|iPad|iPod/.test(ua) ? 'iOS'
    : /Mac OS X|Macintosh/.test(ua) ? 'macOS' : /CrOS/.test(ua) ? 'ChromeOS' : /Linux/.test(ua) ? 'Linux' : 'Unknown';
  const mobile = /Android|iPhone|iPad|iPod|Mobile/.test(ua);
  return { label: `${browser} on ${os}`, mobile, browser, os };
}

function StatCard({ icon: Icon, label, value, detail }) {
  return (
    <div className="stat" style={{ cursor: 'default' }}>
      <span className="stat-icon"><Icon size={20} aria-hidden="true" /></span>
      <span className="stat-label">{label}</span>
      <strong className="stat-value">{value}</strong>
      {detail && <span className="stat-detail">{detail}</span>}
    </div>
  );
}

export default function Analytics() {
  useTitle('Analytics · Admin');
  const toast = useToast();
  const [state, setState] = useState({ status: 'loading', data: null, error: '' });
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    setState((s) => ({ ...s, status: s.data ? 'ready' : 'loading' }));
    api.getAnalytics().then(
      (data) => setState({ status: 'ready', data, error: '' }),
      (e) => setState({ status: 'error', data: null, error: e.message })
    );
  }, []);

  useEffect(load, [load]);

  async function clearAll() {
    if (!window.confirm('Clear all analytics data? This cannot be undone.')) return;
    setBusy(true);
    try {
      await api.clearAnalytics();
      toast({ message: 'Analytics data cleared.' });
      load();
    } catch (e) {
      toast({ kind: 'error', message: e.message || 'Could not clear analytics.' });
    } finally {
      setBusy(false);
    }
  }

  if (state.status === 'loading') return <p role="status">Loading analytics…</p>;
  if (state.status === 'error') {
    return (
      <Notice kind="error" action={<button className="btn-a secondary" onClick={load}>Try again</button>}>
        <p><strong>Could not load analytics.</strong> {state.error}</p>
      </Notice>
    );
  }

  const d = state.data || {};
  const events = d.events || [];
  const totals = d.totals || { visits: 0, uniqueIps: 0, downloads: 0, projectViews: 0 };
  const byPath = d.byPath || {};
  const byCountry = d.byCountry || {};
  const byDevice = d.byDevice || {};
  const downloads = d.downloads || [];

  return (
    <>
      <div className="page-title">
        <div>
          <h1>Analytics</h1>
          <p>Visitor activity, page views, CV downloads, and device info. Data is stored on your Cloudflare KV and kept to recent activity so storage stays light.</p>
        </div>
        <div className="row">
          <button type="button" className="btn-a secondary" onClick={load} disabled={busy}>
            <RefreshCw size={16} aria-hidden="true" /> Refresh
          </button>
          <button type="button" className="btn-a ghost" onClick={clearAll} disabled={busy}>Clear data</button>
        </div>
      </div>

      <div className="stats" style={{ marginBottom: 24 }}>
        <StatCard icon={Eye} label="Page views" value={totals.visits} detail="Recorded visits" />
        <StatCard icon={Globe} label="Unique IPs" value={totals.uniqueIps} detail="Distinct addresses" />
        <StatCard icon={Download} label="CV downloads" value={totals.downloads} detail="All CV types" />
        <StatCard icon={MapPin} label="Project views" value={totals.projectViews} detail="Portfolio projects" />
      </div>

      <div className="dash" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
        <section className="panel">
          <h2>Top pages</h2>
          {Object.keys(byPath).length === 0 ? (
            <p className="field-hint">No page views recorded yet. Visit the public site to start collecting data.</p>
          ) : (
            <ul className="checklist" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
              {Object.entries(byPath)
                .sort((a, b) => b[1] - a[1])
                .slice(0, 12)
                .map(([path, n]) => (
                  <li key={path} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '6px 0', borderBottom: '1px solid var(--border)' }}>
                    <span style={{ wordBreak: 'break-all' }}>{path || '/'}</span>
                    <strong>{n}</strong>
                  </li>
                ))}
            </ul>
          )}
        </section>

        <section className="panel">
          <h2>Countries</h2>
          {Object.keys(byCountry).length === 0 ? (
            <p className="field-hint">Country is taken from Cloudflare when available (CF-IPCountry).</p>
          ) : (
            <ul className="checklist" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
              {Object.entries(byCountry)
                .sort((a, b) => b[1] - a[1])
                .slice(0, 12)
                .map(([code, n]) => (
                  <li key={code} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '6px 0', borderBottom: '1px solid var(--border)' }}>
                    <span>{code || 'Unknown'}</span>
                    <strong>{n}</strong>
                  </li>
                ))}
            </ul>
          )}
        </section>

        <section className="panel">
          <h2>Devices</h2>
          {Object.keys(byDevice).length === 0 ? (
            <p className="field-hint">No device data yet.</p>
          ) : (
            <ul className="checklist" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
              {Object.entries(byDevice)
                .sort((a, b) => b[1] - a[1])
                .map(([label, n]) => (
                  <li key={label} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '6px 0', borderBottom: '1px solid var(--border)' }}>
                    <span>{label}</span>
                    <strong>{n}</strong>
                  </li>
                ))}
            </ul>
          )}
        </section>

        <section className="panel">
          <h2>CV downloads</h2>
          {downloads.length === 0 ? (
            <p className="field-hint">No CV downloads recorded yet.</p>
          ) : (
            <ul className="checklist" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
              {downloads.slice(0, 15).map((dl, i) => (
                <li key={i} style={{ padding: '8px 0', borderBottom: '1px solid var(--border)' }}>
                  <strong>{dl.cvLabel || dl.cvId || 'CV'}</strong>
                  <span className="field-hint" style={{ display: 'block', margin: 0 }}>
                    {dl.device || 'Device unknown'} · {dl.country || '—'} · {dl.ip || '—'} · {timeAgo(dl.at) || formatDate(dl.at)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="panel" style={{ marginTop: 20 }}>
        <h2>Recent activity</h2>
        <p className="field-hint">Latest visits and actions (capped so KV stays within free limits). Includes IP, location when known, path, referrer and device.</p>
        {events.length === 0 ? (
          <p className="field-hint">Nothing recorded yet.</p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table" style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.9rem' }}>
              <thead>
                <tr style={{ textAlign: 'left', borderBottom: '2px solid var(--border)' }}>
                  <th style={{ padding: '8px 6px' }}>When</th>
                  <th style={{ padding: '8px 6px' }}>Path</th>
                  <th style={{ padding: '8px 6px' }}>IP</th>
                  <th style={{ padding: '8px 6px' }}>Country</th>
                  <th style={{ padding: '8px 6px' }}>Device</th>
                  <th style={{ padding: '8px 6px' }}>Type</th>
                </tr>
              </thead>
              <tbody>
                {events.slice(0, 80).map((e, i) => {
                  const dev = describeDevice(e.ua);
                  return (
                    <tr key={i} style={{ borderBottom: '1px solid var(--border)' }}>
                      <td style={{ padding: '8px 6px', whiteSpace: 'nowrap' }}>{timeAgo(e.at) || formatDate(e.at)}</td>
                      <td style={{ padding: '8px 6px', maxWidth: 180, wordBreak: 'break-all' }}>{e.path || '/'}</td>
                      <td style={{ padding: '8px 6px', fontFamily: 'monospace', fontSize: '0.85em' }}>{e.ip || '—'}</td>
                      <td style={{ padding: '8px 6px' }}>{e.country || '—'}</td>
                      <td style={{ padding: '8px 6px' }}>
                        {dev.mobile ? <Smartphone size={14} style={{ verticalAlign: 'middle', marginRight: 4 }} /> : <Monitor size={14} style={{ verticalAlign: 'middle', marginRight: 4 }} />}
                        {dev.label}
                      </td>
                      <td style={{ padding: '8px 6px' }}>{e.type || 'view'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
