import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Mail, Send, Trash2, Eye } from 'lucide-react';
import { api } from '../lib/api.js';
import { useTitle } from '../lib/useTitle.js';
import { Notice, useToast, ConfirmDialog } from './ui.jsx';
import { useMessages } from './inbox.jsx';

const when = (iso) =>
  new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

const TEMPLATES = [
  {
    id: 'thanks',
    label: 'Thanks — will reply soon',
    subject: (m) => `Re: ${m.subject || 'Your message'}`,
    body: (m) =>
      `Hi ${m.name},\n\nThanks for getting in touch. I've received your message and will get back to you shortly.\n\nBest regards`,
  },
  {
    id: 'available',
    label: 'Available for the project',
    subject: (m) => `Re: ${m.subject || 'Your enquiry'}`,
    body: (m) =>
      `Hi ${m.name},\n\nThanks for reaching out. I'd be glad to discuss this further. Could you share a bit more about timeline and budget when you have a moment?\n\nLooking forward to hearing from you.`,
  },
  {
    id: 'portfolio',
    label: 'Share portfolio link',
    subject: (m) => `Re: ${m.subject || 'Portfolio'}`,
    body: (m) =>
      `Hi ${m.name},\n\nThanks for your interest. You can see more of my work on my portfolio — I've included a link below.\n\nHappy to answer any questions.`,
    buttonLabel: 'View portfolio',
    buttonUrl: (siteUrl) => siteUrl || 'https://',
  },
  {
    id: 'blank',
    label: 'Blank reply',
    subject: (m) => `Re: ${m.subject || 'Your message'}`,
    body: (m) => `Hi ${m.name},\n\n`,
  },
];

export default function MessageDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { setItems, reload } = useMessages() || { setItems: () => {}, reload: () => {} };
  const [msg, setMsg] = useState(null);
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState('');
  const [del, setDel] = useState(false);
  const [pending, setPending] = useState(false);

  const [to, setTo] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [buttonLabel, setButtonLabel] = useState('');
  const [buttonUrl, setButtonUrl] = useState('');
  const [includeOriginal, setIncludeOriginal] = useState(true);
  const [preview, setPreview] = useState(false);
  const [sendError, setSendError] = useState('');
  const [sending, setSending] = useState(false);

  useTitle(msg ? `${msg.subject || 'Message'} · Messages` : 'Message · Admin');

  useEffect(() => {
    let cancelled = false;
    setStatus('loading');
    api.getMessage(id).then(
      ({ item }) => {
        if (cancelled) return;
        setMsg(item);
        setTo(item.email || '');
        setSubject(`Re: ${item.subject || 'Your message'}`);
        setBody(`Hi ${item.name},\n\n`);
        setStatus('ready');
        if (!item.read) {
          api.markMessage(id, true).then(
            () => setItems?.((list) => list.map((m) => (m.id === id ? { ...m, read: true } : m))),
            () => {}
          );
        }
      },
      (e) => {
        if (!cancelled) {
          setError(e.message);
          setStatus('error');
        }
      }
    );
    return () => { cancelled = true; };
  }, [id, setItems]);

  function applyTemplate(tpl) {
    if (!msg) return;
    setSubject(tpl.subject(msg));
    setBody(tpl.body(msg));
    if (tpl.buttonLabel) {
      setButtonLabel(tpl.buttonLabel);
      const url = typeof tpl.buttonUrl === 'function' ? tpl.buttonUrl(window.location.origin) : '';
      setButtonUrl(url);
    } else {
      setButtonLabel('');
      setButtonUrl('');
    }
  }

  const previewHtml = useMemo(() => {
    const paras = body
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean)
      .map((p) => `<p style="margin:0 0 14px;line-height:1.6">${p.replace(/</g, '&lt;').replace(/\n/g, '<br>')}</p>`)
      .join('');
    let cta = '';
    if (buttonLabel && buttonUrl) {
      cta = `<p style="margin:24px 0"><a href="${buttonUrl}" style="display:inline-block;background:var(--accent,#d9372b);color:#fff;padding:12px 20px;text-decoration:none;font-weight:700">${buttonLabel}</a></p>`;
    }
    let quote = '';
    if (includeOriginal && msg) {
      quote = `<hr style="margin:24px 0;border:none;border-top:1px solid var(--border)" /><p style="font-size:12px;opacity:0.7">Original from ${msg.name}</p><blockquote style="border-left:3px solid var(--border);padding-left:12px;opacity:0.85">${(msg.message || '').replace(/</g, '&lt;').replace(/\n/g, '<br>')}</blockquote>`;
    }
    return paras + cta + quote;
  }, [body, buttonLabel, buttonUrl, includeOriginal, msg]);

  async function sendReply(e) {
    e.preventDefault();
    setSendError('');
    setSending(true);
    try {
      await api.replyMessage(id, {
        to,
        subject,
        body,
        buttonLabel,
        buttonUrl,
        includeOriginal,
      });
      toast({ message: 'Reply sent.' });
      // refresh message for reply log
      const { item } = await api.getMessage(id);
      setMsg(item);
      setPreview(false);
    } catch (err) {
      setSendError(err.message || 'Could not send reply.');
    } finally {
      setSending(false);
    }
  }

  async function remove() {
    setPending(true);
    try {
      await api.deleteMessage(id);
      setItems?.((list) => list.filter((m) => m.id !== id));
      toast({ message: 'Message deleted.' });
      navigate('/admin/messages');
    } catch (err) {
      toast({ kind: 'error', message: err.message });
    } finally {
      setPending(false);
      setDel(false);
    }
  }

  if (status === 'loading') return <p role="status">Loading message…</p>;
  if (status === 'error') {
    return (
      <Notice kind="error" action={<Link className="btn-a secondary" to="/admin/messages">Back to messages</Link>}>
        <p><strong>Could not load message.</strong> {error}</p>
      </Notice>
    );
  }

  return (
    <>
      <div className="page-title">
        <div>
          <p style={{ margin: '0 0 6px' }}>
            <Link to="/admin/messages" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, textDecoration: 'none', color: 'var(--text)', fontWeight: 700 }}>
              <ArrowLeft size={16} /> Messages
            </Link>
          </p>
          <h1>{msg.subject || 'No subject'}</h1>
          <p>
            From <strong>{msg.name}</strong> · <a href={`mailto:${msg.email}`}>{msg.email}</a> · {when(msg.createdAt)}
          </p>
        </div>
        <div className="row">
          <button type="button" className="btn-a ghost danger" onClick={() => setDel(true)}>
            <Trash2 size={16} /> Delete
          </button>
        </div>
      </div>

      <section className="panel">
        <h2>Message</h2>
        <p className="message-body" style={{ whiteSpace: 'pre-wrap', margin: 0 }}>{msg.message}</p>
      </section>

      {msg.replies?.length > 0 && (
        <section className="panel">
          <h2>Previous replies</h2>
          <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
            {msg.replies.map((r, i) => (
              <li key={i} style={{ padding: '10px 0', borderBottom: '1px solid var(--border)' }}>
                <strong>{r.subject}</strong>
                <span className="field-hint" style={{ display: 'block', margin: 0 }}>
                  To {r.to} · {when(r.at)}
                </span>
                <span className="field-hint" style={{ display: 'block' }}>{r.preview}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="panel">
        <h2>Reply</h2>
        <p className="field-hint">
          Sends via Resend. Set <code>RESEND_API_KEY</code> and preferably <code>NOTIFY_FROM</code> (verified sender) in Cloudflare secrets.
          Optional: <code>NOTIFY_EMAIL</code> is used as reply-to on outbound mail.
        </p>

        <div className="row wrap" style={{ gap: 8, marginBottom: 12 }}>
          {TEMPLATES.map((tpl) => (
            <button key={tpl.id} type="button" className="btn-a secondary sm" onClick={() => applyTemplate(tpl)}>
              {tpl.label}
            </button>
          ))}
        </div>

        <form onSubmit={sendReply} className="page-form settings-form" style={{ display: 'grid', gap: 16 }} noValidate>
          {sendError && <Notice kind="error"><p>{sendError}</p></Notice>}

          <div className="two">
            <label className="field">
              <span>To</span>
              <input className="input" type="email" value={to} onChange={(e) => setTo(e.target.value)} required />
            </label>
            <label className="field">
              <span>Subject</span>
              <input className="input" value={subject} onChange={(e) => setSubject(e.target.value)} required />
            </label>
          </div>

          <label className="field">
            <span>Body</span>
            <textarea className="textarea" rows={10} value={body} onChange={(e) => setBody(e.target.value)} required />
          </label>

          <div className="two">
            <label className="field">
              <span>Button label <span className="field-hint">(optional)</span></span>
              <input className="input" value={buttonLabel} onChange={(e) => setButtonLabel(e.target.value)} placeholder="View portfolio" />
            </label>
            <label className="field">
              <span>Button URL</span>
              <input className="input" type="url" value={buttonUrl} onChange={(e) => setButtonUrl(e.target.value)} placeholder="https://" />
            </label>
          </div>

          <label className="check">
            <input type="checkbox" checked={includeOriginal} onChange={(e) => setIncludeOriginal(e.target.checked)} />
            Quote original message at the bottom
          </label>

          <div className="row wrap">
            <button type="button" className="btn-a secondary" onClick={() => setPreview((v) => !v)}>
              <Eye size={16} /> {preview ? 'Hide preview' : 'Preview'}
            </button>
            <button type="submit" className="btn-a primary" disabled={sending}>
              <Send size={16} /> {sending ? 'Sending…' : 'Send reply'}
            </button>
          </div>

          {preview && (
            <div className="panel" style={{ background: 'var(--bg-alt)', margin: 0 }}>
              <h3 style={{ margin: '0 0 12px', fontSize: '1rem' }}>Preview</h3>
              <p className="field-hint" style={{ marginTop: 0 }}><strong>Subject:</strong> {subject}</p>
              <div
                style={{ background: 'var(--surface)', border: '1px solid var(--border)', padding: 20 }}
                dangerouslySetInnerHTML={{ __html: previewHtml }}
              />
            </div>
          )}
        </form>
      </section>

      <ConfirmDialog
        open={del}
        title={`Delete the message from ${msg.name}?`}
        confirmLabel="Delete message"
        pending={pending}
        onCancel={() => setDel(false)}
        onConfirm={remove}
      >
        <p>This permanently removes the message. It can't be restored.</p>
      </ConfirmDialog>
    </>
  );
}
