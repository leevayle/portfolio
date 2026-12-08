import { Link } from 'react-router-dom';
import { ExternalLink } from 'lucide-react';
import { useAdmin } from './store.jsx';
import { useMessages } from './inbox.jsx';

const count = (list) => ({
  live: list.filter((i) => i.status !== 'draft').length,
  draft: list.filter((i) => i.status === 'draft').length,
});

export default function Overview() {
  const { doc } = useAdmin();
  const { status, items } = useMessages();
  const unread = items.filter((m) => !m.read).length;

  const rows = [
    ['Projects', '/admin/projects', count(doc.projects)],
    ['Services', '/admin/services', count(doc.services)],
    ['CV versions', '/admin/cv', count(doc.cvs)],
    ['Journal posts', '/admin/journal', count(doc.posts)],
  ];

  const todo = [];
  if (!doc.site.email) todo.push(['Add your email so visitors can reach you.', '/admin/settings', 'Open settings']);
  if (!doc.cvs.some((c) => c.fileId)) todo.push(['Upload your CV so visitors can download it.', '/admin/cv', 'Open CV']);
  if (!doc.about.photo) todo.push(['Add your photo to the About page.', '/admin/about', 'Open About']);
  if (doc.projects.some((p) => p.image.startsWith('/images/'))) {
    todo.push(['Replace the sample projects with your own work.', '/admin/projects', 'Open projects']);
  }
  if (!doc.site.socials.length) todo.push(['Add your social links to the footer.', '/admin/settings', 'Open settings']);

  return (
    <>
      <div className="page-title">
        <div>
          <h1>Overview</h1>
          <p>What's on {doc.site.name}'s site right now.</p>
        </div>
        <a className="btn-a secondary" href="/" target="_blank" rel="noopener noreferrer">
          <ExternalLink size={16} aria-hidden="true" /> View site<span className="sr-only"> (opens in a new tab)</span>
        </a>
      </div>

      <section className="panel">
        <h2>Content</h2>
        <table className="list simple">
          <thead>
            <tr><th scope="col">Section</th><th scope="col">Published</th><th scope="col">Drafts</th><th scope="col"><span className="sr-only">Open</span></th></tr>
          </thead>
          <tbody>
            {rows.map(([name, to, c]) => (
              <tr key={name}>
                <th scope="row">{name}</th>
                <td data-label="Published">{c.live}</td>
                <td data-label="Drafts">{c.draft}</td>
                <td><Link to={to}>Manage<span className="sr-only"> {name}</span></Link></td>
              </tr>
            ))}
            <tr>
              <th scope="row">Messages</th>
              <td data-label="Unread" colSpan={2}>{status === 'ready' ? `${unread} unread of ${items.length}` : status === 'loading' ? 'Loading…' : 'Could not load'}</td>
              <td><Link to="/admin/messages">Open messages</Link></td>
            </tr>
          </tbody>
        </table>
      </section>

      {todo.length > 0 && (
        <section className="panel">
          <h2>Finish setting up</h2>
          <ul className="todo">
            {todo.map(([text, to, label]) => (
              <li key={text}><span>{text}</span> <Link to={to}>{label}</Link></li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
