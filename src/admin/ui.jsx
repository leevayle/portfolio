import { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from 'react';
import { ImagePlus, Images, Trash2, X, ArrowLeft, ArrowRight } from 'lucide-react';
import { api } from '../lib/api.js';
import { formatBytes } from '../lib/util.js';
import { uploadImage } from './upload.js';

/* ---------- Toasts ---------- */
const ToastContext = createContext(() => {});
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const [said, setSaid] = useState('');

  const dismiss = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), []);
  const toast = useCallback(
    ({ kind = 'success', message, action, duration }) => {
      const id = Math.random().toString(36).slice(2);
      const ms = duration ?? (action ? 10000 : kind === 'error' ? 0 : 5000); // undo gets 10 s
      setToasts((t) => [...t, { id, kind, message, action }]);
      if (ms) setTimeout(() => dismiss(id), ms);
      return id;
    },
    [dismiss]
  );
  toast.announce = (m) => {
    setSaid('');
    setTimeout(() => setSaid(m), 50);
  };

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div className="sr-only" role="status" aria-live="polite">{said}</div>
      <div className="toasts" role="region" aria-label="Notifications">
        {toasts.map((t) => (
          <div key={t.id} className="toast" data-kind={t.kind} role={t.kind === 'error' ? 'alert' : 'status'}>
            <span>{t.message}</span>
            {t.action && (
              <button
                type="button"
                className="toast-action"
                onClick={() => {
                  t.action.onClick();
                  dismiss(t.id);
                }}
              >
                {t.action.label}
              </button>
            )}
            <button type="button" className="toast-close" aria-label="Dismiss" onClick={() => dismiss(t.id)}>
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

/* ---------- Form pieces ---------- */
export function Field({ label, hint, optional, error, children, className = '' }) {
  const id = useId();
  const describedBy = [hint && `${id}-hint`, error && `${id}-err`].filter(Boolean).join(' ') || undefined;
  return (
    <div className={`field ${className}`} data-invalid={Boolean(error)}>
      <label htmlFor={id}>
        {label}
        {optional && <span className="hint"> (optional)</span>}
      </label>
      {children({ id, 'aria-invalid': Boolean(error) || undefined, 'aria-describedby': describedBy })}
      {hint && <p className="field-hint" id={`${id}-hint`}>{hint}</p>}
      {error && <p className="field-error" id={`${id}-err`}>{error}</p>}
    </div>
  );
}

export function ErrorSummary({ errors, labels }) {
  const ref = useRef(null);
  const keys = Object.keys(errors).filter((k) => errors[k]);
  useEffect(() => {
    if (keys.length) ref.current?.focus();
  }, [keys.length]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!keys.length) return null;
  return (
    <div className="notice" data-kind="error" role="alert" tabIndex={-1} ref={ref}>
      <p><strong>Fix {keys.length === 1 ? 'this field' : 'these fields'} to save</strong></p>
      <ul>
        {keys.map((k) => (
          <li key={k}>{labels[k] || errors[k]}</li>
        ))}
      </ul>
    </div>
  );
}

export function Notice({ kind = 'info', children, action }) {
  return (
    <div className="notice" data-kind={kind} role={kind === 'error' ? 'alert' : undefined}>
      {children}
      {action}
    </div>
  );
}

export function Status({ value }) {
  const published = value !== 'draft';
  return <span className="badge" data-kind={published ? 'live' : 'draft'}>{published ? 'Published' : 'Draft'}</span>;
}

export function StatusSelect({ value, onChange }) {
  return (
    <Field
      label="Status"
      hint={value === 'draft' ? 'Draft items are hidden from the public site.' : 'Published items show on the public site.'}
    >
      {(p) => (
        <select {...p} className="select" value={value || 'published'} onChange={(e) => onChange(e.target.value)}>
          <option value="published">Published</option>
          <option value="draft">Draft</option>
        </select>
      )}
    </Field>
  );
}

/* ---------- Drawer (side panel) ---------- */
const DrawerContext = createContext(() => {});
export const useDrawerClose = () => useContext(DrawerContext);

export function Drawer({ open, title, onClose, dirty, children }) {
  const ref = useRef(null);
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      d.showModal();
      d.querySelector('[data-autofocus]')?.focus();
    }
    if (!open && d.open) d.close();
    if (!open) setAsking(false);
  }, [open]);

  const request = () => (dirty ? setAsking(true) : onClose());

  return (
    <dialog
      ref={ref}
      className="drawer"
      aria-labelledby="drawer-title"
      onCancel={(e) => {
        e.preventDefault();
        request();
      }}
    >
      {open && (
        <div className="drawer-inner">
          <header className="drawer-head">
            <h2 id="drawer-title">{title}</h2>
            <button type="button" className="icon-btn" aria-label="Close panel" onClick={request}>
              <X size={18} aria-hidden="true" />
            </button>
          </header>
          {asking && (
            <div className="notice" data-kind="warn" role="alert">
              <p><strong>Discard your changes?</strong> Edits in this panel haven't been saved.</p>
              <div className="row" style={{ marginTop: 10 }}>
                <button type="button" className="btn-a secondary" onClick={() => setAsking(false)} autoFocus>Keep editing</button>
                <button type="button" className="btn-a danger" onClick={onClose}>Discard changes</button>
              </div>
            </div>
          )}
          <DrawerContext.Provider value={request}>{children}</DrawerContext.Provider>
        </div>
      )}
    </dialog>
  );
}

/* ---------- Confirm dialog (only for things that can't be undone) ---------- */
export function ConfirmDialog({ open, title, children, confirmLabel, cancelLabel = 'Keep it', pendingLabel = 'Deleting…', onConfirm, onCancel, pending }) {
  const ref = useRef(null);
  useEffect(() => {
    const d = ref.current;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} className="modal" aria-labelledby="confirm-title" onCancel={(e) => { e.preventDefault(); onCancel(); }}>
      {open && (
        <div className="modal-inner">
          <h2 id="confirm-title">{title}</h2>
          <div>{children}</div>
          <div className="row end">
            <button type="button" className="btn-a secondary" onClick={onCancel} autoFocus>{cancelLabel}</button>
            <button type="button" className="btn-a danger" disabled={pending} onClick={onConfirm}>
              {pending ? pendingLabel : confirmLabel}
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}

/* ---------- Images ---------- */
export function MediaPicker({ open, onPick, onClose }) {
  const ref = useRef(null);
  const [state, setState] = useState({ status: 'loading', items: [], error: '' });
  const [busy, setBusy] = useState(false);
  const input = useRef(null);

  const load = useCallback(() => {
    setState((s) => ({ ...s, status: 'loading' }));
    api.listMedia().then(
      ({ items }) => setState({ status: 'ready', items, error: '' }),
      (e) => setState({ status: 'error', items: [], error: e.message })
    );
  }, []);

  useEffect(() => {
    const d = ref.current;
    if (open && !d.open) {
      d.showModal();
      load();
    }
    if (!open && d.open) d.close();
  }, [open, load]);

  async function upload(files) {
    setBusy(true);
    try {
      const item = await uploadImage(files[0]);
      onPick(item.url);
    } catch (e) {
      setState((s) => ({ ...s, error: e.message }));
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog ref={ref} className="modal wide" aria-labelledby="picker-title" onCancel={(e) => { e.preventDefault(); onClose(); }}>
      {open && (
        <div className="modal-inner">
          <div className="row between">
            <h2 id="picker-title">Choose an image</h2>
            <button type="button" className="icon-btn" aria-label="Close" onClick={onClose}><X size={18} aria-hidden="true" /></button>
          </div>
          <div className="row">
            <button type="button" className="btn-a primary" disabled={busy} onClick={() => input.current.click()}>
              <ImagePlus size={16} aria-hidden="true" /> {busy ? 'Uploading…' : 'Upload new image'}
            </button>
            <input ref={input} type="file" accept="image/*" hidden onChange={(e) => e.target.files[0] && upload(e.target.files)} />
          </div>
          {state.error && <Notice kind="error"><p>{state.error}</p></Notice>}
          {state.status === 'loading' && <p>Loading your library…</p>}
          {state.status === 'ready' && state.items.length === 0 && (
            <p>Your library is empty. Upload an image to get started.</p>
          )}
          <ul className="media-grid pick">
            {state.items.map((m) => (
              <li key={m.id}>
                <button type="button" onClick={() => onPick(m.url)}>
                  <img src={m.url} alt="" loading="lazy" />
                  <span>{m.name}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </dialog>
  );
}

export function ImageField({ label, value, onChange, optional, error, hint }) {
  const input = useRef(null);
  const [picker, setPicker] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const id = useId();

  async function upload(file) {
    setBusy(true);
    setProblem('');
    try {
      const item = await uploadImage(file);
      onChange(item.url);
    } catch (e) {
      setProblem(e.message);
    } finally {
      setBusy(false);
    }
  }

  const msg = error || problem;
  return (
    <div className="field" data-invalid={Boolean(msg)}>
      <span className="label" id={`${id}-l`}>
        {label}
        {optional && <span className="hint"> (optional)</span>}
      </span>
      <div className="image-field">
        {value ? <img src={value} alt="" /> : <div className="image-empty">No image</div>}
        <div className="row wrap">
          <button type="button" className="btn-a secondary" disabled={busy} onClick={() => input.current.click()} aria-describedby={`${id}-l`}>
            <ImagePlus size={16} aria-hidden="true" /> {busy ? 'Uploading…' : value ? 'Replace image' : 'Upload image'}
          </button>
          <button type="button" className="btn-a secondary" onClick={() => setPicker(true)}>
            <Images size={16} aria-hidden="true" /> Choose from library
          </button>
          {value && (
            <button type="button" className="btn-a ghost" onClick={() => onChange('')}>Remove image</button>
          )}
        </div>
        <input ref={input} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files[0]; e.target.value = ''; if (f) upload(f); }} />
      </div>
      {hint && <p className="field-hint">{hint}</p>}
      {msg && <p className="field-error" role="alert">{msg}</p>}
      <MediaPicker open={picker} onClose={() => setPicker(false)} onPick={(url) => { onChange(url); setPicker(false); }} />
    </div>
  );
}

export function GalleryField({ label, value = [], onChange, hint }) {
  const input = useRef(null);
  const [picker, setPicker] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');

  async function upload(files) {
    setBusy(true);
    setProblem('');
    const added = [];
    for (const f of files) {
      try {
        added.push((await uploadImage(f)).url);
      } catch (e) {
        setProblem(e.message);
      }
    }
    if (added.length) onChange([...value, ...added]);
    setBusy(false);
  }
  const swap = (i, j) => {
    if (j < 0 || j >= value.length) return;
    const n = [...value];
    [n[i], n[j]] = [n[j], n[i]];
    onChange(n);
  };

  return (
    <div className="field">
      <span className="label">{label} <span className="hint">(optional)</span></span>
      {value.length > 0 && (
        <ul className="gallery-edit">
          {value.map((src, i) => (
            <li key={src + i}>
              <img src={src} alt="" />
              <div className="row">
                <button type="button" className="icon-btn" aria-label={`Move image ${i + 1} earlier`} disabled={i === 0} onClick={() => swap(i, i - 1)}><ArrowLeft size={16} aria-hidden="true" /></button>
                <button type="button" className="icon-btn" aria-label={`Move image ${i + 1} later`} disabled={i === value.length - 1} onClick={() => swap(i, i + 1)}><ArrowRight size={16} aria-hidden="true" /></button>
                <button type="button" className="icon-btn" aria-label={`Remove image ${i + 1}`} onClick={() => onChange(value.filter((_, k) => k !== i))}><Trash2 size={16} aria-hidden="true" /></button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <div className="row wrap">
        <button type="button" className="btn-a secondary" disabled={busy} onClick={() => input.current.click()}>
          <ImagePlus size={16} aria-hidden="true" /> {busy ? 'Uploading…' : 'Upload images'}
        </button>
        <button type="button" className="btn-a secondary" onClick={() => setPicker(true)}>
          <Images size={16} aria-hidden="true" /> Choose from library
        </button>
      </div>
      <input ref={input} type="file" accept="image/*" multiple hidden onChange={(e) => { const f = [...e.target.files]; e.target.value = ''; if (f.length) upload(f); }} />
      {hint && <p className="field-hint">{hint}</p>}
      {problem && <p className="field-error" role="alert">{problem}</p>}
      <MediaPicker open={picker} onClose={() => setPicker(false)} onPick={(url) => { onChange([...value, url]); setPicker(false); }} />
    </div>
  );
}

export { formatBytes };
