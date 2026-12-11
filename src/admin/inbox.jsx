import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mail, Trash2 } from 'lucide-react';
import { api } from '../lib/api.js';
import { ConfirmDialog, Drawer, Notice, useToast } from './ui.jsx';

const when = (iso) =>
  new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

const MessagesContext = createContext(null);

// Loads messages once for the whole admin so the sidebar badge, Overview and the
// Messages page always agree. Refreshes every 5 minutes and when the tab regains focus.
export function MessagesProvider({ enabled = true, children }) {
  const [state, setState] = useState({ status: enabled ? 'loading' : 'ready', items: [], error: '' });

  const load = useCallback((quiet = false) => {
    if (!enabled) {
      setState({ status: 'ready', items: [], error: '' });
      return;
    }
    if (!quiet) setState((s) => ({ ...s, status: 'loading' }));
    api.listMessages().then(
      ({ items }) => setState({ status: 'ready', items, error: '' }),
      (e) => setState((s) => (quiet && s.status === 'ready' ? s : { status: 'error', items: [], error: e.message }))
    );
  }, [enabled]);

  useEffect(() => {
    if (!enabled) {
      setState({ status: 'ready', items: [], error: '' });
      return undefined;
    }
    load();
    // Every list call counts against Cloudflare's free daily limit, so check gently and only while the tab is visible.
    const tick = setInterval(() => document.visibilityState === 'visible' && load(true), 5 * 60 * 1000);
    const onVisible = () => document.visibilityState === 'visible' && load(true);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(tick);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [enabled, load]);

  const value = {
    ...state,
    setItems: (fn) => setState((s) => ({ ...s, items: fn(s.items) })),
    reload: () => load(),
  };
  return <MessagesContext.Provider value={value}>{children}</MessagesContext.Provider>;
}

export const useMessages = () => useContext(MessagesContext);

export default function Messages() {
  const { status, items, error, setItems, reload } = useMessages();
  const toast = useToast();
  const [open, setOpen] = useState(null);
  const [del, setDel] = useState(null);
  const [pending, setPending] = useState(false);

  async function view(m) {
    setOpen(m);
    if (m.partial) {
      // The list only carries a preview; fetch the whole message when it is opened.
      api.getMessage(m.id).then(({ item }) => setOpen((cur) => (cur && cur.id === m.id ? { ...cur, ...item, partial: false } : cur)), () => {});
    }
    if (!m.read) {
      setItems((l) => l.map((x) => (x.id === m.id ? { ...x, read: true } : x)));
      api.markMessage(m.id, true).catch(() => {});
    }
  }
  async function markUnread(m) {
    setItems((l) => l.map((x) => (x.id === m.id ? { ...x, read: false } : x)));
    setOpen(null);
    api.markMessage(m.id, false).catch(() => toast({ kind: 'error', message: 'Could not mark the message as unread.' }));
  }
  async function remove() {
    setPending(true);
    try {
      await api.deleteMessage(del.id);
      setItems((l) => l.filter((x) => x.id !== del.id));
      toast({ message: `Message from ${del.name} deleted.` });
      setDel(null);
      setOpen(null);
    } catch (e) {
      toast({ kind: 'error', message: `Could not delete the message. ${e.message}` });
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <div className="page-title">
        <div>
          <h1>Messages</h1>
          <p>Messages sent from the contact form on your site. They are kept for a year.</p>
        </div>
      </div>

      {status === 'loading' && <p role="status">Loading messages…</p>}
      {status === 'error' && (
        <Notice kind="error" action={<button className="btn-a secondary" style={{ marginTop: 10 }} onClick={reload}>Try again</button>}>
          <p><strong>Messages could not load.</strong> {error}</p>
        </Notice>
      )}
      {status === 'ready' && items.length === 0 && (
        <div className="empty-state">
          <h2>No messages yet</h2>
          <p>When someone uses the contact form on your site, their message shows up here.</p>
        </div>
      )}
      {status === 'ready' && items.length > 0 && (
        <ul className="messages">
          {items.map((m) => (
            <li key={m.id} data-unread={!m.read}>
              <Link to={`/admin/messages/${m.id}`}>
                <span className="who">
                  {!m.read && <span className="badge" data-kind="live">New</span>}
                  <strong>{m.name}</strong>
                </span>
                <span className="subject">{m.subject || m.message.slice(0, 90)}</span>
                <time dateTime={m.createdAt}>{when(m.createdAt)}</time>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <Drawer open={Boolean(open)} title={open ? `Message from ${open.name}` : ''} onClose={() => setOpen(null)}>
        {open && (
          <div className="drawer-body">
            <dl className="meta-list">
              <div><dt>From</dt><dd>{open.name} &lt;{open.email}&gt;</dd></div>
              {open.subject && <div><dt>Subject</dt><dd>{open.subject}</dd></div>}
              <div><dt>Received</dt><dd>{when(open.createdAt)}</dd></div>
            </dl>
            <p className="message-body">{open.message}</p>
            <div className="row wrap">
              <Link className="btn-a primary" to={`/admin/messages/${open.id}`}>
                <Mail size={16} aria-hidden="true" /> Open & reply
              </Link>
              <a className="btn-a secondary" href={`mailto:${open.email}?subject=${encodeURIComponent('Re: ' + (open.subject || 'Your message'))}`}>
                Reply in email app
              </a>
              <button type="button" className="btn-a secondary" onClick={() => markUnread(open)}>Mark as unread</button>
              <button type="button" className="btn-a ghost danger" onClick={() => setDel(open)}>
                <Trash2 size={16} aria-hidden="true" /> Delete message
              </button>
            </div>
          </div>
        )}
      </Drawer>

      <ConfirmDialog
        open={Boolean(del)}
        title={del ? `Delete the message from ${del.name}?` : ''}
        confirmLabel="Delete message"
        pending={pending}
        onCancel={() => setDel(null)}
        onConfirm={remove}
      >
        <p>This permanently removes the message. It can't be restored.</p>
      </ConfirmDialog>
    </>
  );
}
