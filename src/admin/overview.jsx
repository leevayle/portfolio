import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, Circle, ExternalLink, FileText, FolderOpen, Images, Inbox, PenLine, Plus, ShieldCheck, Sparkles } from 'lucide-react';
import { api } from '../lib/api.js';
import { formatBytes, formatDate, timeAgo } from '../lib/util.js';
import { useAdmin } from './store.jsx';
import { useMessages } from './inbox.jsx';

const count = (list) => ({ live: list.filter((i) => i.status !== 'draft').length, draft: list.filter((i) => i.status === 'draft').length });
const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
};
const FREE_KV_BYTES = 1024 * 1024 * 1024;

function Stat({ to, icon: Icon, label, value, detail, tone }) {
  return (
    <Link to={to} className="stat" data-tone={tone}>
      <span className="stat-icon"><Icon size={20} aria-hidden="true" /></span>
      <span className="stat-label">{label}</span>
      <strong className="stat-value">{value}</strong>
      <span className="stat-detail">{detail}</span>
    </Link>
  );
}

function Checklist({ items }) {
  return (
    <ul className="checklist">
      {items.map(([done, text, to, cta]) => (
        <li key={text} data-done={done}>
          {done ? <Check size={16} aria-hidden="true" /> : <Circle size={16} aria-hidden="true" />}
          <span><span className="sr-only">{done ? 'Done: ' : 'To do: '}</span>{text}</span>
          {!done && to && <Link to={to}>{cta}<ArrowRight size={14} aria-hidden="true" /></Link>}
        </li>
      ))}
    </ul>
  );
}

export default function Overview() {
  const { doc } = useAdmin();
  const { status: msgStatus, items: messages } = useMessages();
  const [media, setMedia] = useState(null);
  const [sessions, setSessions] = useState(null);

  useEffect(() => {
    api.listMedia().then(({ items }) => setMedia(items), () => setMedia([]));
    api.listSessions().then(({ items }) => setSessions(items), () => setSessions([]));
  }, []);

  const projects = count(doc.projects);
  const services = count(doc.services);
  const posts = count(doc.posts);
  const pendingPosts = doc.posts.filter((p) => p.pending);
  const cvsReady = doc.cvs.filter((c) => c.fileId && c.status !== 'draft').length;
  const unread = messages.filter((m) => !m.read).length;
  const seo = doc.site.seo || {};
  const publishedPosts = doc.posts.filter((p) => p.status !== 'draft');
  const postsMissingDescription = publishedPosts.filter((p) => !(p.seoDescription || p.excerpt)).length;
  const mediaBytes = (media || []).reduce((sum, m) => sum + (m.size || 0), 0);

  const setup = [
    [Boolean(doc.site.email), 'Add your email so visitors can reach you', '/admin/settings', 'Settings'],
    [Boolean(doc.about.photo), 'Add your photo to the About page', '/admin/about', 'About'],
    [!doc.projects.some((p) => p.image.startsWith('/images/')), 'Replace the sample projects with your own work', '/admin/projects', 'Projects'],
    [doc.cvs.some((c) => c.fileId), 'Upload your CV', '/admin/cv', 'CV'],
    [doc.site.socials.length > 0, 'Add your social links', '/admin/settings', 'Settings'],
    [publishedPosts.length > 0, 'Publish your first Journal post', '/admin/journal/new', 'Write'],
  ];
  const doneCount = setup.filter(([d]) => d).length;

  const visibility = [
    [!seo.noindex, 'Search engines are allowed to list your site', '/admin/settings', 'Settings'],
    [Boolean(seo.url), 'Your site address is set', '/admin/settings', 'Settings'],
    [Boolean(seo.description), 'Home page description is written', '/admin/settings', 'Settings'],
    [Boolean(seo.image), 'A share image is set for social media', '/admin/settings', 'Settings'],
    [Boolean(seo.googleVerification), 'Connected to Google Search Console', '/admin/settings', 'Settings'],
    [postsMissingDescription === 0, postsMissingDescription ? `${postsMissingDescription} published ${postsMissingDescription === 1 ? 'post has' : 'posts have'} no summary` : 'Every published post has a summary', '/admin/journal', 'Journal'],
  ];

  const recentPosts = [...doc.posts].sort((a, b) => (b.date || '').localeCompare(a.date || '')).slice(0, 5);
  const attention = [
    unread > 0 && [`${unread} unread ${unread === 1 ? 'message' : 'messages'}`, '/admin/messages', 'Read'],
    pendingPosts.length > 0 && [`${pendingPosts.length} ${pendingPosts.length === 1 ? 'post has' : 'posts have'} changes that aren't live`, '/admin/journal', 'Review'],
    posts.draft > 0 && [`${posts.draft} Journal ${posts.draft === 1 ? 'draft' : 'drafts'} to finish`, '/admin/journal', 'Open'],
    projects.draft > 0 && [`${projects.draft} project ${projects.draft === 1 ? 'draft' : 'drafts'} not published`, '/admin/projects', 'Open'],
    doc.cvs.some((c) => c.status !== 'draft' && !c.fileId) && ['A CV version is published without a file', '/admin/cv', 'Fix'],
  ].filter(Boolean);

  return (
    <>
      <div className="page-title">
        <div>
          <h1>{greeting()}, {doc.site.name}</h1>
          <p>
            {new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}
            {doc.updatedAt && <> · Content last saved {timeAgo(doc.updatedAt)}</>}
          </p>
        </div>
        <div className="row wrap">
          <Link className="btn-a primary" to="/admin/journal/new"><Plus size={16} aria-hidden="true" /> New post</Link>
          <Link className="btn-a secondary" to="/admin/projects"><Plus size={16} aria-hidden="true" /> Add project</Link>
          <a className="btn-a secondary" href="/" target="_blank" rel="noopener noreferrer">
            <ExternalLink size={16} aria-hidden="true" /> View site<span className="sr-only"> (opens in a new tab)</span>
          </a>
        </div>
      </div>

      <div className="dash-stats">
        <Stat to="/admin/messages" icon={Inbox} label="Unread messages" value={msgStatus === 'ready' ? unread : '…'} detail={msgStatus === 'ready' ? `${messages.length} received in total` : 'Loading'} tone={unread > 0 ? 'alert' : undefined} />
        <Stat to="/admin/projects" icon={FolderOpen} label="Projects" value={projects.live} detail={projects.draft ? `${projects.draft} in draft` : 'All published'} />
        <Stat to="/admin/journal" icon={PenLine} label="Journal posts" value={posts.live} detail={posts.draft ? `${posts.draft} in draft` : posts.live ? 'All published' : 'None yet'} />
        <Stat to="/admin/services" icon={Sparkles} label="Services" value={services.live} detail={services.draft ? `${services.draft} in draft` : 'All published'} />
        <Stat to="/admin/cv" icon={FileText} label="CVs ready to download" value={cvsReady} detail={`${doc.cvs.length} ${doc.cvs.length === 1 ? 'version' : 'versions'} in total`} />
        <Stat to="/admin/media" icon={Images} label="Images" value={media ? media.length : '…'} detail={media ? formatBytes(mediaBytes) || '0 KB' : 'Loading'} />
      </div>

      <div className="dash-grid">
        <div className="dash-col">
          <section className="panel" aria-labelledby="att-title">
            <h2 id="att-title">Needs your attention</h2>
            {attention.length === 0 ? (
              <p className="all-clear"><Check size={18} aria-hidden="true" /> Nothing waiting. You're all caught up.</p>
            ) : (
              <ul className="attention">
                {attention.map(([text, to, cta]) => (
                  <li key={text}><span>{text}</span><Link to={to}>{cta}<ArrowRight size={14} aria-hidden="true" /></Link></li>
                ))}
              </ul>
            )}
          </section>

          <section className="panel" aria-labelledby="msg-title">
            <div className="panel-head"><h2 id="msg-title">Latest messages</h2><Link to="/admin/messages">View all</Link></div>
            {msgStatus === 'loading' && <p role="status">Loading messages…</p>}
            {msgStatus === 'error' && <p>Messages could not load.</p>}
            {msgStatus === 'ready' && messages.length === 0 && <p>No messages yet. They'll show up here when someone uses your contact form.</p>}
            {msgStatus === 'ready' && messages.length > 0 && (
              <ul className="feed">
                {messages.slice(0, 4).map((m) => (
                  <li key={m.id}>
                    <Link to="/admin/messages">
                      <span className="feed-main">
                        {!m.read && <span className="badge" data-kind="live">New</span>}
                        <strong>{m.name}</strong>
                        <span className="feed-text">{m.subject || m.message}</span>
                      </span>
                      <time dateTime={m.createdAt}>{timeAgo(m.createdAt)}</time>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="panel" aria-labelledby="jr-title">
            <div className="panel-head"><h2 id="jr-title">Journal</h2><Link to="/admin/journal">Manage</Link></div>
            {recentPosts.length === 0 ? (
              <p>You haven't written anything yet. <Link to="/admin/journal/new">Write your first post</Link>.</p>
            ) : (
              <ul className="feed">
                {recentPosts.map((p) => (
                  <li key={p.id}>
                    <Link to={`/admin/journal/${p.id}`}>
                      <span className="feed-main">
                        <span className="badge" data-kind={p.status === 'draft' ? 'draft' : 'live'}>{p.status === 'draft' ? 'Draft' : 'Published'}</span>
                        <strong>{p.title || 'Untitled post'}</strong>
                        {p.pending && <span className="feed-text">Unpublished changes</span>}
                      </span>
                      <time dateTime={p.date}>{formatDate(p.date)}</time>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <div className="dash-col">
          <section className="panel" aria-labelledby="setup-title">
            <h2 id="setup-title">Site setup</h2>
            <div className="meter" role="img" aria-label={`${doneCount} of ${setup.length} steps done`}>
              <span style={{ width: `${(doneCount / setup.length) * 100}%` }} />
            </div>
            <p className="field-hint">{doneCount} of {setup.length} steps done</p>
            <Checklist items={setup} />
          </section>

          <section className="panel" aria-labelledby="seo-title">
            <h2 id="seo-title">Search visibility</h2>
            <Checklist items={visibility} />
            <p className="field-hint">Sitemap: <a href="/sitemap.xml" target="_blank" rel="noopener noreferrer">/sitemap.xml</a> · Feed: <a href="/rss.xml" target="_blank" rel="noopener noreferrer">/rss.xml</a></p>
          </section>

          <section className="panel" aria-labelledby="store-title">
            <h2 id="store-title">Storage</h2>
            <div className="meter" role="img" aria-label={`Images use ${formatBytes(mediaBytes)} of 1 GB`}>
              <span style={{ width: `${Math.max(1, Math.min(100, (mediaBytes / FREE_KV_BYTES) * 100))}%` }} />
            </div>
            <p className="field-hint">{media ? `Images use ${formatBytes(mediaBytes) || '0 KB'} of the 1 GB free storage. CVs and videos count too.` : 'Loading…'}</p>
          </section>

          <section className="panel" aria-labelledby="sec-title">
            <div className="panel-head"><h2 id="sec-title">Security</h2><Link to="/admin/settings">Manage</Link></div>
            <p className="sec-line"><ShieldCheck size={18} aria-hidden="true" />
              {sessions ? `${sessions.length} active ${sessions.length === 1 ? 'session' : 'sessions'}` : 'Loading…'}
              {sessions && sessions.length > 1 && ` · ${sessions.length - 1} on other devices`}
            </p>
          </section>
        </div>
      </div>
    </>
  );
}
