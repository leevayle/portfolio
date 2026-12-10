import { useEffect, useRef, useState } from 'react';
import { useContent } from '../lib/content.jsx';
import { useTitle } from '../lib/useTitle.js';
import { api } from '../lib/api.js';
import { safeHref } from '../lib/util.js';
import { PageSkeleton } from './parts.jsx';

// Loads Cloudflare Turnstile once, only when a site key has been set in the admin.
let turnstileLoading;
function loadTurnstile() {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  turnstileLoading ??= new Promise((resolve, reject) => {
    const el = document.createElement('script');
    el.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    el.async = true;
    el.onload = () => resolve(window.turnstile);
    el.onerror = reject;
    document.head.appendChild(el);
  });
  return turnstileLoading;
}

const rules = {
  name: (v) => (v.trim() ? '' : 'Enter your name so I know who to reply to.'),
  email: (v) =>
    /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.trim()) ? '' : 'Enter an email address like name@example.com.',
  message: (v) => (v.trim().length >= 5 ? '' : 'Write a short message so I know how to help.'),
};

export default function Contact() {
  const { content, loading } = useContent();
  useTitle('Contact');
  const [values, setValues] = useState({ name: '', subject: '', email: '', message: '', website: '' });
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState({ kind: 'idle' }); // idle | sending | sent | failed
  const summary = useRef(null);
  const refs = useRef({});
  const opened = useRef(Date.now());
  const widget = useRef(null);
  const widgetId = useRef(null);
  const [token, setToken] = useState('');
  const siteKey = content.site.turnstileSiteKey;

  useEffect(() => {
    if (!siteKey || loading) return undefined;
    let cancelled = false;
    loadTurnstile().then((ts) => {
      if (cancelled || !widget.current) return;
      widgetId.current = ts.render(widget.current, { sitekey: siteKey, callback: setToken, 'expired-callback': () => setToken(''), 'error-callback': () => setToken('') });
    }).catch(() => {});
    return () => {
      cancelled = true;
      if (widgetId.current != null) window.turnstile?.remove(widgetId.current);
      widgetId.current = null;
    };
  }, [siteKey, loading]);

  if (loading) return <PageSkeleton />;
  const { site } = content;
  const phoneHref = site.phone ? `tel:${site.phone.replace(/[^\d+]/g, '')}` : '';

  const set = (k) => (e) => {
    const v = e.target.value;
    setValues((s) => ({ ...s, [k]: v }));
    if (errors[k]) setErrors((er) => ({ ...er, [k]: rules[k]?.(v) || '' })); // clear once fixed
  };
  const blur = (k) => () => rules[k] && setErrors((er) => ({ ...er, [k]: rules[k](values[k]) }));

  async function submit(e) {
    e.preventDefault();
    if (status.kind === 'sending') return;
    const found = Object.fromEntries(Object.keys(rules).map((k) => [k, rules[k](values[k])]));
    setErrors(found);
    if (Object.values(found).some(Boolean)) {
      setTimeout(() => summary.current?.focus(), 0);
      return;
    }
    if (siteKey && !token) {
      setStatus({ kind: 'failed', message: 'Complete the spam check below first.' });
      return;
    }
    setStatus({ kind: 'sending' });
    try {
      await api.sendMessage({ ...values, turnstileToken: token, elapsed: Date.now() - opened.current });
      setValues({ name: '', subject: '', email: '', message: '', website: '' });
      setStatus({ kind: 'sent' });
      if (widgetId.current != null) window.turnstile?.reset(widgetId.current);
      setToken('');
    } catch (err) {
      if (widgetId.current != null) window.turnstile?.reset(widgetId.current);
      setToken('');
      setStatus({
        kind: 'failed',
        message:
          err.code === 'no_backend' || err.code === 'not_configured'
            ? 'The contact form is not connected yet.' + (site.email ? ` Email ${site.email} instead.` : '')
            : err.message,
      });
    }
  }

  const failedFields = Object.keys(rules).filter((k) => errors[k]);
  const labels = { name: 'Name', email: 'Email', message: 'Message' };

  return (
    <>
      <section className="page-head">
        <div className="container">
          <h1>Contact</h1>
          <p>Tell me about your project and I'll get back to you. I promise 😊</p>
        </div>
      </section>

      <section style={{ paddingBottom: 'clamp(56px, 8vw, 100px)' }}>
        <div className="container">
          {(site.email || site.phone || site.location) && (
            <div className="contact-info">
              {site.email && (
                <div>
                  <h4>Email</h4>
                  <p>
                    <a href={`mailto:${site.email}`}>{site.email}</a>
                  </p>
                </div>
              )}
              {site.phone && (
                <div>
                  <h4>Phone</h4>
                  <p>
                    <a href={safeHref(phoneHref)}>{site.phone}</a>
                  </p>
                </div>
              )}
              {site.location && (
                <div>
                  <h4>Location</h4>
                  <p>{site.location}</p>
                </div>
              )}
            </div>
          )}

          <form className="form" onSubmit={submit} noValidate>
            {failedFields.length > 0 && (
              <div className="notice" data-kind="error" tabIndex={-1} ref={summary} role="alert" style={{ marginBottom: 24 }}>
                <p>
                  <strong>Fix these fields to send your message</strong>
                </p>
                <ul>
                  {failedFields.map((k) => (
                    <li key={k}>
                      <a
                        href={`#f-${k}`}
                        onClick={(e) => {
                          e.preventDefault();
                          refs.current[k]?.focus();
                        }}
                      >
                        {labels[k]}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {status.kind === 'sent' && (
              <div className="notice" data-kind="success" role="status" style={{ marginBottom: 24 }}>
                <p>
                  <strong>Message sent.</strong> I'll reply to your email soon.
                </p>
              </div>
            )}
            {status.kind === 'failed' && (
              <div className="notice" data-kind="error" role="alert" style={{ marginBottom: 24 }}>
                <p>
                  <strong>Message not sent.</strong> {status.message} Your text is still here.
                </p>
              </div>
            )}

            <div className="form-grid">
              <div className="field" data-invalid={Boolean(errors.name)}>
                <label htmlFor="f-name">Name</label>
                <input
                  id="f-name" ref={(el) => (refs.current.name = el)} className="input" name="name" autoComplete="name"
                  value={values.name} onChange={set('name')} onBlur={blur('name')}
                  aria-invalid={Boolean(errors.name)} aria-describedby={errors.name ? 'e-name' : undefined}
                />
                {errors.name && <p id="e-name" className="field-error">{errors.name}</p>}
              </div>
              <div className="field">
                <label htmlFor="f-subject">
                  Subject <span className="hint">(optional)</span>
                </label>
                <input id="f-subject" className="input" name="subject" value={values.subject} onChange={set('subject')} />
              </div>
              <div className="field full" data-invalid={Boolean(errors.email)}>
                <label htmlFor="f-email">Email</label>
                <input
                  id="f-email" ref={(el) => (refs.current.email = el)} className="input" type="email" name="email" autoComplete="email"
                  value={values.email} onChange={set('email')} onBlur={blur('email')}
                  aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? 'e-email' : undefined}
                />
                {errors.email && <p id="e-email" className="field-error">{errors.email}</p>}
              </div>
              <div className="field full" data-invalid={Boolean(errors.message)}>
                <label htmlFor="f-message">Message</label>
                <textarea
                  id="f-message" ref={(el) => (refs.current.message = el)} className="textarea" name="message" rows={6}
                  value={values.message} onChange={set('message')} onBlur={blur('message')}
                  aria-invalid={Boolean(errors.message)} aria-describedby={errors.message ? 'e-message' : undefined}
                />
                {errors.message && <p id="e-message" className="field-error">{errors.message}</p>}
              </div>
              <div className="hp" aria-hidden="true">
                <label>
                  Leave this empty
                  <input tabIndex={-1} autoComplete="off" name="website" value={values.website} onChange={set('website')} />
                </label>
              </div>
              {siteKey && <div className="full" ref={widget} />}
              <div className="full">
                <button className="btn btn-main" type="submit" disabled={status.kind === 'sending'}>
                  {status.kind === 'sending' ? 'Sending…' : 'Send message'}
                </button>
              </div>
            </div>
          </form>
        </div>
      </section>
    </>
  );
}
