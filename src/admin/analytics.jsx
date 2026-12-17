import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Monitor, Smartphone, Globe, Download, Eye, MapPin, RefreshCw, ArrowLeft, Users, ScrollText } from 'lucide-react';
import { api } from '../lib/api.js';
import { formatDate, timeAgo } from '../lib/util.js';
import { ConfirmDialog, Notice, useToast } from './ui.jsx';
import { useTitle } from '../lib/useTitle.js';

function describeDevice(ua = '') {
  const browser = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox'
    : /Chrome\//.test(ua) || /CriOS\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Browser';
  const os = /Windows/.test(ua) ? 'Windows' : /Android/.test(ua) ? 'Android' : /iPhone|iPad|iPod/.test(ua) ? 'iOS'
    : /Mac OS X|Macintosh/.test(ua) ? 'macOS' : /CrOS/.test(ua) ? 'ChromeOS' : /Linux/.test(ua) ? 'Linux' : 'Unknown';
  const mobile = /Android|iPhone|iPad|iPod|Mobile/.test(ua);
  return { label: `${browser} on ${os}`, mobile, browser, os };
}

function pathLabel(path) {
  if (!path || path === '/') return '/root';
  return path;
}

/** Group events by stable deviceId (fallback to IP when older events lack deviceId). */
function groupByDevice(events) {
  const map = new Map();
  for (const e of events || []) {
    const key = e.deviceId || `ip:${e.ip || 'unknown'}`;
    if (!map.has(key)) {
      map.set(key, {
        id: key,
        deviceId: e.deviceId || '',
        ip: e.ip || '',
        ips: new Set(),
        country: e.country || '',
        city: e.city || '',
        ua: e.ua || '',
        device: e.device || describeDevice(e.ua).label,
        paths: [],
        events: [],
        firstAt: e.at,
        lastAt: e.at,
        downloads: 0,
        views: 0,
      });
    }
    const g = map.get(key);
    g.events.push(e);
    g.paths.push(pathLabel(e.path));
    if (e.ip) g.ips.add(e.ip);
    if (e.at < g.firstAt) g.firstAt = e.at;
    if (e.at > g.lastAt) g.lastAt = e.at;
    if (e.type === 'download') g.downloads += 1;
    if (e.type === 'view' || e.type === 'project') g.views += 1;
    if (e.country) g.country = e.country;
    if (e.city) g.city = e.city;
    if (e.ua) g.ua = e.ua;
    if (e.ip) g.ip = e.ip;
    if (e.deviceId) g.deviceId = e.deviceId;
  }
  return [...map.values()]
    .map((g) => ({ ...g, ips: [...g.ips] }))
    .sort((a, b) => (b.lastAt || '').localeCompare(a.lastAt || ''));
}

function durationLabel(firstAt, lastAt) {
  if (!firstAt || !lastAt) return '—';
  const ms = new Date(lastAt) - new Date(firstAt);
  if (ms < 0 || Number.isNaN(ms)) return '—';
  if (ms < 60_000) return `${Math.max(1, Math.round(ms / 1000))}s`;
  if (ms < 3_600_000) return `${Math.round(ms / 60_000)}m`;
  return `${(ms / 3_600_000).toFixed(1)}h`;
}

function useAnalyticsData() {
  const [state, setState] = useState({ status: 'loading', data: null, error: '' });
  const load = useCallback(() => {
    setState((s) => ({ ...s, status: s.data ? 'ready' : 'loading' }));
    api.getAnalytics().then(
      (data) => setState({ status: 'ready', data, error: '' }),
      (e) => setState({ status: 'error', data: null, error: e.message })
    );
  }, []);
  useEffect(load, [load]);
  return { ...state, load };
}

function Card({ to, icon: Icon, label, value, detail }) {
  return (
    <Link to={to} className="analytics-card">
      <span className="ac-icon"><Icon size={20} aria-hidden="true" /></span>
      <span className="ac-label">{label}</span>
      <strong className="ac-value">{value}</strong>
      {detail && <span className="ac-detail">{detail}</span>}
    </Link>
  );
}

// ---- Audit log: who did what, newest first -----------------------------------------------------
const AUDIT_LABELS = {
  'auth.login': 'Security', 'account.password': 'Security', 'session.revoke': 'Security',
  'content.publish': 'Content', 'content.unpublish': 'Content', 'content.update': 'Content', 'content.delete': 'Content',
  'settings.update': 'Settings', 'backup.restore': 'Backup',
  'team.add': 'Team', 'team.remove': 'Team', 'team.role': 'Team', 'team.suspend': 'Team', 'team.password': 'Team',
  'media.delete': 'Media', 'cv.delete': 'Media', 'video.delete': 'Media',
  'message.delete': 'Messages', 'message.reply': 'Messages', 'analytics.clear': 'Analytics',
};
const auditWho = (e) => e.actor?.name || e.actor?.email || 'Someone';

function AuditRows({ items }) {
  return (
    <ul className="audit">
      {items.map((e, i) => (
        <li key={`${e.at}-${i}`}>
          <time dateTime={e.at} title={new Date(e.at).toLocaleString()}>{timeAgo(e.at)}</time>
          <span className="audit-what"><span className="audit-tag">{AUDIT_LABELS[e.action] || 'Action'}</span> {e.detail}</span>
          <span className="audit-who">{auditWho(e)}{e.ip ? ` · ${e.ip}` : ''}</span>
        </li>
      ))}
    </ul>
  );
}

function AuditCard({ items, total }) {
  return (
    <section className="panel analytics-audit" aria-labelledby="audit-title">
      <div className="panel-head">
        <h2 id="audit-title"><ScrollText size={18} aria-hidden="true" style={{ verticalAlign: '-3px', marginRight: 8 }} />Recent audit log</h2>
        <Link to="/admin/analytics/audit">{total > items.length ? `See all ${total}` : 'See more'}</Link>
      </div>
      {items.length === 0 ? <p className="field-hint">Nothing has been logged yet. Sign-ins, publishing, deleting and team changes will appear here.</p> : <AuditRows items={items} />}
    </section>
  );
}

function AuditPage() {
  useTitle('Audit log · Analytics');
  const [state, setState] = useState({ status: 'loading', items: [], total: 0, error: '' });
  const load = useCallback(() => {
    setState((s) => ({ ...s, status: 'loading' }));
    api.getAudit(300).then(
      ({ items, total }) => setState({ status: 'ready', items, total, error: '' }),
      (e) => setState((s) => ({ ...s, status: 'error', error: e.message }))
    );
  }, []);
  useEffect(load, [load]);
  return (
    <>
      <div className="page-title">
        <div>
          <p style={{ margin: '0 0 6px' }}><Link to="/admin/analytics" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, textDecoration: 'none', color: 'var(--text)', fontWeight: 700 }}><ArrowLeft size={16} /> Analytics</Link></p>
          <h1>Audit log</h1>
          <p>Who signed in, published, changed or deleted something. The latest 300 entries are kept. Autosaves and drafts aren't logged.</p>
        </div>
        <button type="button" className="btn-a secondary" onClick={load}><RefreshCw size={16} aria-hidden="true" /> Refresh</button>
      </div>
      {state.status === 'loading' && <p role="status">Loading the audit log…</p>}
      {state.status === 'error' && <Notice kind="error"><p><strong>Could not load the audit log.</strong> {state.error}</p></Notice>}
      {state.status === 'ready' && (
        <section className="panel">{state.items.length ? <AuditRows items={state.items} /> : <p>Nothing has been logged yet.</p>}</section>
      )}
    </>
  );
}

function Dashboard({ data, onRefresh, onClear, busy, canClear }) {
  useTitle('Analytics · Admin');
  const totals = data.totals || { visits: 0, uniqueIps: 0, uniqueDevices: 0, downloads: 0, projectViews: 0 };
  const byPath = data.byPath || {};
  const byCountry = data.byCountry || {};
  const byDevice = data.byDevice || {};
  const downloads = data.downloads || [];
  const devices = useMemo(() => groupByDevice(data.events || []), [data.events]);

  return (
    <>
      <div className="page-title">
        <div>
          <h1>Analytics</h1>
          <p>Quick overview of visits, devices and downloads. Open a card for the full list.</p>
        </div>
        <div className="row">
          <button type="button" className="btn-a secondary" onClick={onRefresh} disabled={busy}>
            <RefreshCw size={16} aria-hidden="true" /> Refresh
          </button>
          {canClear && <button type="button" className="btn-a ghost" onClick={onClear} disabled={busy}>Clear data</button>}
        </div>
      </div>

      {data.recording?.limited && (
        <Notice kind="warn"><p><strong>Today's recording limit was reached.</strong> To protect your free Cloudflare storage allowance, up to {data.recording.dailyLimit} visits are recorded each day. Recording continues tomorrow. For unlimited traffic numbers, switch on Cloudflare Web Analytics (free).</p></Notice>
      )}

      <div className="analytics-cards">
        <Card to="/admin/analytics/views" icon={Eye} label="Page views" value={totals.visits} detail="All recorded views" />
        <Card to="/admin/analytics/views" icon={Users} label="Devices" value={totals.uniqueDevices || totals.uniqueIps || 0} detail={`${totals.uniqueIps || 0} unique IPs`} />
        <Card to="/admin/analytics/downloads" icon={Download} label="CV downloads" value={totals.downloads} detail="All CV types" />
        <Card to="/admin/analytics/views" icon={MapPin} label="Project views" value={totals.projectViews} detail="Portfolio projects" />
        <Card to="/admin/analytics/countries" icon={Globe} label="Countries" value={Object.keys(byCountry).length} detail="Distinct countries" />
      </div>

      <div className="dash" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))', gap: 20 }}>
        <section className="panel">
          <div className="panel-head">
            <h2>Top pages</h2>
            <Link to="/admin/analytics/views">All views</Link>
          </div>
          {Object.keys(byPath).length === 0 ? (
            <p className="field-hint">No page views yet.</p>
          ) : (
            <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
              {Object.entries(byPath).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([path, n]) => (
                <li key={path} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '6px 0', borderBottom: '1px solid var(--border)' }}>
                  <span style={{ wordBreak: 'break-all' }}>{pathLabel(path)}</span>
                  <strong>{n}</strong>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel">
          <div className="panel-head">
            <h2>Recent devices</h2>
            <Link to="/admin/analytics/views">View all</Link>
          </div>
          {devices.length === 0 ? (
            <p className="field-hint">No devices yet.</p>
          ) : (
            <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
              {devices.slice(0, 8).map((d) => {
                const dev = describeDevice(d.ua);
                return (
                  <li key={d.ip} style={{ padding: '8px 0', borderBottom: '1px solid var(--border)' }}>
                    <Link to={`/admin/analytics/views/${encodeURIComponent(d.id)}`} style={{ color: 'inherit', textDecoration: 'none' }}>
                      <strong style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        {dev.mobile ? <Smartphone size={14} /> : <Monitor size={14} />}
                        {d.ip}
                      </strong>
                      <span className="field-hint" style={{ display: 'block', margin: 0 }}>
                        {dev.label} · {d.country || '—'} · {d.views} views · {timeAgo(d.lastAt)}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="panel">
          <div className="panel-head">
            <h2>Devices</h2>
          </div>
          {Object.keys(byDevice).length === 0 ? (
            <p className="field-hint">No device data yet.</p>
          ) : (
            <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
              {Object.entries(byDevice).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([label, n]) => (
                <li key={label} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '6px 0', borderBottom: '1px solid var(--border)' }}>
                  <span>{label}</span>
                  <strong>{n}</strong>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel">
          <div className="panel-head">
            <h2>Recent CV downloads</h2>
            <Link to="/admin/analytics/downloads">All</Link>
          </div>
          {downloads.length === 0 ? (
            <p className="field-hint">No downloads yet.</p>
          ) : (
            <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
              {downloads.slice(0, 6).map((dl, i) => (
                <li key={i} style={{ padding: '8px 0', borderBottom: '1px solid var(--border)' }}>
                  <strong>{dl.cvLabel || 'CV'}</strong>
                  <span className="field-hint" style={{ display: 'block', margin: 0 }}>
                    {dl.device || '—'} · {dl.ip || '—'} · {timeAgo(dl.at)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <AuditCard items={data.audit || []} total={data.auditTotal || 0} />
    </>
  );
}

function ViewsList({ data }) {
  useTitle('Page views · Analytics');
  const devices = useMemo(() => groupByDevice(data.events || []), [data.events]);

  return (
    <>
      <div className="page-title">
        <div>
          <p style={{ margin: '0 0 6px' }}><Link to="/admin/analytics" className="row" style={{ gap: 6, displayDecoration: 'none', color: 'var(--text)', fontWeight: 700 }}><ArrowLeft size={16} /> Analytics</Link></p>
          <h1>Page views by device</h1>
          <p>Each IP is treated as one device. Open a row for the full path list and activity.</p>
        </div>
      </div>

      {devices.length === 0 ? (
        <p className="field-hint">No views recorded yet. Visit the public site to collect data.</p>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table className="data-table" style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.9rem' }}>
            <thead>
              <tr style={{ textAlign: 'left', borderBottom: '2px solid var(--border)' }}>
                <th style={{ padding: '10px 8px' }}>Device</th>
                <th style={{ padding: '10px 8px' }}>OS / browser</th>
                <th style={{ padding: '10px 8px' }}>IP</th>
                <th style={{ padding: '10px 8px' }}>Country</th>
                <th style={{ padding: '10px 8px' }}>Time on site</th>
                <th style={{ padding: '10px 8px' }}>Views</th>
                <th style={{ padding: '10px 8px' }}>Downloaded?</th>
                <th style={{ padding: '10px 8px' }}>Last seen</th>
              </tr>
            </thead>
            <tbody>
              {devices.map((d) => {
                const dev = describeDevice(d.ua);
                return (
                  <tr key={d.ip} style={{ borderBottom: '1px solid var(--border)' }}>
                    <td style={{ padding: '10px 8px' }}>
                      <Link to={`/admin/analytics/views/${encodeURIComponent(d.id)}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 700, color: 'var(--heading)' }}>
                        {dev.mobile ? <Smartphone size={16} /> : <Monitor size={16} />}
                        {dev.mobile ? 'Mobile' : 'Desktop'}
                      </Link>
                    </td>
                    <td style={{ padding: '10px 8px' }}>{dev.label}</td>
                    <td style={{ padding: '10px 8px', fontFamily: 'monospace', fontSize: '0.85em' }}>
                      <Link to={`/admin/analytics/views/${encodeURIComponent(d.id)}`}>{d.ip || d.deviceId?.slice(0, 12) || '—'}</Link>
                      {d.ips && d.ips.length > 1 && <span className="field-hint" style={{ display: 'block', margin: 0 }}>{d.ips.length} IPs</span>}
                    </td>
                    <td style={{ padding: '10px 8px' }}>{d.country || '—'}{d.city ? ` · ${d.city}` : ''}</td>
                    <td style={{ padding: '10px 8px' }}>{durationLabel(d.firstAt, d.lastAt)}</td>
                    <td style={{ padding: '10px 8px' }}>{d.views}</td>
                    <td style={{ padding: '10px 8px' }}>{d.downloads > 0 ? `Yes (${d.downloads})` : 'No'}</td>
                    <td style={{ padding: '10px 8px', whiteSpace: 'nowrap' }}>{timeAgo(d.lastAt) || formatDate(d.lastAt)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

function DeviceDetail({ data, ip }) {
  useTitle(`${ip} · Analytics`);
  const devices = useMemo(() => groupByDevice(data.events || []), [data.events]);
  const device = devices.find((d) => d.id === ip || d.deviceId === ip || d.ip === ip);

  if (!device) {
    return (
      <>
        <p><Link to="/admin/analytics/views"><ArrowLeft size={16} style={{ verticalAlign: 'middle' }} /> Back to views</Link></p>
        <Notice kind="warn"><p>No activity found for IP <strong>{ip}</strong>.</p></Notice>
      </>
    );
  }

  const dev = describeDevice(device.ua);
  const uniquePaths = [...new Set(device.paths)];

  return (
    <>
      <div className="page-title">
        <div>
          <p style={{ margin: '0 0 6px' }}>
            <Link to="/admin/analytics/views" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, textDecoration: 'none', color: 'var(--text)', fontWeight: 700 }}>
              <ArrowLeft size={16} /> All views
            </Link>
          </p>
          <h1 style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            {dev.mobile ? <Smartphone size={28} /> : <Monitor size={28} />}
            {device.ip}
          </h1>
          <p>{dev.label} · {device.country || 'Unknown country'}{device.city ? ` · ${device.city}` : ''}</p>
        </div>
      </div>

      <div className="analytics-cards" style={{ marginBottom: 20 }}>
        <div className="analytics-card" style={{ cursor: 'default' }}>
          <span className="ac-label">Views</span>
          <strong className="ac-value">{device.views}</strong>
        </div>
        <div className="analytics-card" style={{ cursor: 'default' }}>
          <span className="ac-label">Time on site</span>
          <strong className="ac-value">{durationLabel(device.firstAt, device.lastAt)}</strong>
        </div>
        <div className="analytics-card" style={{ cursor: 'default' }}>
          <span className="ac-label">CV downloads</span>
          <strong className="ac-value">{device.downloads}</strong>
        </div>
        <div className="analytics-card" style={{ cursor: 'default' }}>
          <span className="ac-label">Pages</span>
          <strong className="ac-value">{uniquePaths.length}</strong>
        </div>
      </div>

      <section className="panel">
        <h2>Endpoints visited</h2>
        <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
          {uniquePaths.map((p) => (
            <li key={p} style={{ padding: '8px 0', borderBottom: '1px solid var(--border)', fontFamily: 'monospace' }}>{p}</li>
          ))}
        </ul>
      </section>

      <section className="panel" style={{ marginTop: 20 }}>
        <h2>Activity timeline</h2>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.9rem' }}>
            <thead>
              <tr style={{ textAlign: 'left', borderBottom: '2px solid var(--border)' }}>
                <th style={{ padding: '8px 6px' }}>When</th>
                <th style={{ padding: '8px 6px' }}>Path</th>
                <th style={{ padding: '8px 6px' }}>Type</th>
                <th style={{ padding: '8px 6px' }}>Referrer</th>
              </tr>
            </thead>
            <tbody>
              {[...device.events].sort((a, b) => (b.at || '').localeCompare(a.at || '')).map((e, i) => (
                <tr key={i} style={{ borderBottom: '1px solid var(--border)' }}>
                  <td style={{ padding: '8px 6px', whiteSpace: 'nowrap' }}>{timeAgo(e.at) || formatDate(e.at)}</td>
                  <td style={{ padding: '8px 6px', fontFamily: 'monospace' }}>{pathLabel(e.path)}</td>
                  <td style={{ padding: '8px 6px' }}>{e.type || 'view'}{e.cvLabel ? ` · ${e.cvLabel}` : ''}</td>
                  <td style={{ padding: '8px 6px', maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis' }}>{e.referrer || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}

function DownloadsList({ data }) {
  useTitle('CV downloads · Analytics');
  const downloads = data.downloads || [];
  return (
    <>
      <div className="page-title">
        <div>
          <p style={{ margin: '0 0 6px' }}><Link to="/admin/analytics" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, textDecoration: 'none', color: 'var(--text)', fontWeight: 700 }}><ArrowLeft size={16} /> Analytics</Link></p>
          <h1>CV downloads</h1>
        </div>
      </div>
      {downloads.length === 0 ? (
        <p className="field-hint">No downloads yet.</p>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.9rem' }}>
            <thead>
              <tr style={{ textAlign: 'left', borderBottom: '2px solid var(--border)' }}>
                <th style={{ padding: '10px 8px' }}>CV</th>
                <th style={{ padding: '10px 8px' }}>Device</th>
                <th style={{ padding: '10px 8px' }}>IP</th>
                <th style={{ padding: '10px 8px' }}>Country</th>
                <th style={{ padding: '10px 8px' }}>When</th>
              </tr>
            </thead>
            <tbody>
              {downloads.map((dl, i) => (
                <tr key={i} style={{ borderBottom: '1px solid var(--border)' }}>
                  <td style={{ padding: '10px 8px' }}><strong>{dl.cvLabel || 'CV'}</strong></td>
                  <td style={{ padding: '10px 8px' }}>{dl.device || '—'}</td>
                  <td style={{ padding: '10px 8px', fontFamily: 'monospace' }}>
                    {dl.ip ? <Link to={`/admin/analytics/views/${encodeURIComponent(dl.ip)}`}>{dl.ip}</Link> : '—'}
                  </td>
                  <td style={{ padding: '10px 8px' }}>{dl.country || '—'}</td>
                  <td style={{ padding: '10px 8px' }}>{timeAgo(dl.at) || formatDate(dl.at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

function CountriesList({ data }) {
  useTitle('Countries · Analytics');
  const byCountry = data.byCountry || {};
  const entries = Object.entries(byCountry).sort((a, b) => b[1] - a[1]);
  return (
    <>
      <div className="page-title">
        <div>
          <p style={{ margin: '0 0 6px' }}><Link to="/admin/analytics" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, textDecoration: 'none', color: 'var(--text)', fontWeight: 700 }}><ArrowLeft size={16} /> Analytics</Link></p>
          <h1>Countries</h1>
        </div>
      </div>
      {entries.length === 0 ? (
        <p className="field-hint">No country data yet (requires Cloudflare edge headers).</p>
      ) : (
        <section className="panel">
          <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
            {entries.map(([code, n]) => (
              <li key={code} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid var(--border)' }}>
                <span>{code || 'Unknown'}</span>
                <strong>{n}</strong>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

export default function Analytics({ section, role }) {
  const toast = useToast();
  const { ip } = useParams();
  const { status, data, error, load } = useAnalyticsData();
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  const decodedIp = ip ? decodeURIComponent(ip) : '';

  async function clearAll() {
    setBusy(true);
    try {
      await api.clearAnalytics();
      toast({ message: 'Analytics data cleared.' });
      setAsking(false);
      load();
    } catch (e) {
      toast({ kind: 'error', message: e.message || 'Could not clear analytics.' });
    } finally {
      setBusy(false);
    }
  }

  if (status === 'loading') return <p role="status">Loading analytics…</p>;
  if (status === 'error') {
    return (
      <Notice kind="error" action={<button className="btn-a secondary" onClick={load}>Try again</button>}>
        <p><strong>Could not load analytics.</strong> {error}</p>
      </Notice>
    );
  }

  if (section === 'audit') return <AuditPage />;
  if (section === 'device' && decodedIp) return <DeviceDetail data={data} ip={decodedIp} />;
  if (section === 'views') return <ViewsList data={data} />;
  if (section === 'downloads') return <DownloadsList data={data} />;
  if (section === 'countries') return <CountriesList data={data} />;
  return (
    <>
      <Dashboard data={data} onRefresh={load} onClear={() => setAsking(true)} busy={busy} canClear={role === 'owner' || role === 'superadmin'} />
      <ConfirmDialog open={asking} title="Clear all visitor statistics?" confirmLabel="Clear statistics" cancelLabel="Keep them" pendingLabel="Clearing…" pending={busy} onCancel={() => setAsking(false)} onConfirm={clearAll}>
        <p>Page views, devices and CV download records are removed for good. This can't be undone.</p>
      </ConfirmDialog>
    </>
  );
}
