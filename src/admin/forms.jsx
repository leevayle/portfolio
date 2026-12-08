import { useEffect, useRef, useState } from 'react';
import { ICONS, ServiceIcon } from '../lib/icons.jsx';
import { slugify } from '../lib/util.js';
import { ErrorSummary, Field, GalleryField, ImageField, Notice, StatusSelect, useDrawerClose } from './ui.jsx';

// Shared behaviour for every edit panel: late validation, errors at the field,
// input kept on failure, and a dirty flag for the discard prompt.
function useItemForm(item, validate, onSave, onDirty) {
  const [d, setD] = useState(item);
  const initial = useRef(JSON.stringify(item));
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [fail, setFail] = useState('');

  useEffect(() => {
    onDirty(JSON.stringify(d) !== initial.current);
  }, [d]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (k) => (v) => {
    setD((s) => ({ ...s, [k]: v }));
    if (errors[k]) setErrors((e) => ({ ...e, [k]: validate({ ...d, [k]: v })[k] || '' }));
  };
  const blur = (k) => () => setErrors((e) => ({ ...e, [k]: validate(d)[k] || '' }));

  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    const found = validate(d);
    setErrors(found);
    if (Object.values(found).some(Boolean)) return;
    setBusy(true);
    setFail('');
    try {
      await onSave(d);
    } catch (err) {
      setFail(err.message || 'The change could not be saved.');
      setBusy(false);
    }
  }
  return { d, set, errors, blur, submit, busy, fail };
}

function Actions({ busy, label }) {
  const close = useDrawerClose();
  return (
    <div className="drawer-foot">
      <button type="button" className="btn-a secondary" onClick={close}>Cancel</button>
      <button type="submit" className="btn-a primary" disabled={busy}>{busy ? 'Saving…' : label}</button>
    </div>
  );
}

const Failure = ({ message }) =>
  message ? (
    <Notice kind="error"><p><strong>Not saved.</strong> {message} Your changes are still in this panel.</p></Notice>
  ) : null;

/* ---------- Project ---------- */
export function ProjectForm({ item, categories, onSave, onDirty }) {
  const validate = (v) => ({
    title: v.title.trim() ? '' : 'Add a title so visitors know what this project is.',
    image: v.image ? '' : 'Add a cover image. It is the picture shown in the portfolio grid.',
  });
  const f = useItemForm(item, validate, onSave, onDirty);
  const { d, set, errors, blur } = f;
  const toggle = (id) =>
    set('categories')(d.categories.includes(id) ? d.categories.filter((c) => c !== id) : [...d.categories, id]);

  return (
    <form className="drawer-form" onSubmit={f.submit} noValidate>
      <div className="drawer-body">
        <ErrorSummary errors={errors} labels={{ title: 'Title', image: 'Cover image' }} />
        <Field label="Title" error={errors.title}>
          {(p) => <input {...p} data-autofocus className="input" value={d.title} onChange={(e) => set('title')(e.target.value)} onBlur={blur('title')} />}
        </Field>
        <Field label="Type of work" optional hint="Shown under the title on hover, for example Branding or Video.">
          {(p) => <input {...p} className="input" value={d.subtitle} onChange={(e) => set('subtitle')(e.target.value)} />}
        </Field>
        <ImageField label="Cover image" value={d.image} onChange={set('image')} error={errors.image} />
        <fieldset className="field">
          <legend>Categories <span className="hint">(optional)</span></legend>
          {categories.length === 0 ? (
            <p className="field-hint">No categories yet. Use “Manage categories” on the Projects page.</p>
          ) : (
            <div className="checks">
              {categories.map((c) => (
                <label key={c.id} className="check">
                  <input type="checkbox" checked={d.categories.includes(c.id)} onChange={() => toggle(c.id)} /> {c.label}
                </label>
              ))}
            </div>
          )}
        </fieldset>
        <Field label="Description" optional hint="Separate paragraphs with a blank line.">
          {(p) => <textarea {...p} className="textarea" rows={5} value={d.summary} onChange={(e) => set('summary')(e.target.value)} />}
        </Field>
        <div className="two">
          <Field label="Client" optional>
            {(p) => <input {...p} className="input" value={d.client} onChange={(e) => set('client')(e.target.value)} />}
          </Field>
          <Field label="Year" optional>
            {(p) => <input {...p} className="input" inputMode="numeric" maxLength={4} value={d.year} onChange={(e) => set('year')(e.target.value)} />}
          </Field>
        </div>
        <Field label="Project link" optional hint="Where visitors can see the live project.">
          {(p) => <input {...p} className="input" type="url" placeholder="https://" value={d.link} onChange={(e) => set('link')(e.target.value)} />}
        </Field>
        <GalleryField label="More images" value={d.images} onChange={set('images')} hint="Shown as a gallery on the project page." />
        <StatusSelect value={d.status} onChange={set('status')} />
        <Failure message={f.fail} />
      </div>
      <Actions busy={f.busy} label="Save project" />
    </form>
  );
}

/* ---------- Service ---------- */
export function ServiceForm({ item, onSave, onDirty }) {
  const validate = (v) => ({
    title: v.title.trim() ? '' : 'Add a name for this service.',
    description: v.description.trim() ? '' : 'Add one or two sentences about what you deliver.',
  });
  const f = useItemForm(item, validate, onSave, onDirty);
  const { d, set, errors, blur } = f;

  return (
    <form className="drawer-form" onSubmit={f.submit} noValidate>
      <div className="drawer-body">
        <ErrorSummary errors={errors} labels={{ title: 'Name', description: 'Description' }} />
        <Field label="Name" error={errors.title}>
          {(p) => <input {...p} data-autofocus className="input" value={d.title} onChange={(e) => set('title')(e.target.value)} onBlur={blur('title')} />}
        </Field>
        <Field label="Description" error={errors.description}>
          {(p) => <textarea {...p} className="textarea" rows={4} value={d.description} onChange={(e) => set('description')(e.target.value)} onBlur={blur('description')} />}
        </Field>
        <fieldset className="field">
          <legend>Icon</legend>
          <div className="icon-grid">
            {Object.entries(ICONS).map(([key, { label }]) => (
              <label key={key} className="icon-choice" title={label}>
                <input type="radio" name="icon" checked={d.icon === key} onChange={() => set('icon')(key)} />
                <span><ServiceIcon name={key} size={22} /><span className="sr-only">{label}</span></span>
              </label>
            ))}
          </div>
        </fieldset>
        <StatusSelect value={d.status} onChange={set('status')} />
        <Failure message={f.fail} />
      </div>
      <Actions busy={f.busy} label="Save service" />
    </form>
  );
}

/* ---------- Journal post ---------- */
export function PostForm({ item, onSave, onDirty }) {
  const validate = (v) => ({
    title: v.title.trim() ? '' : 'Add a title for this post.',
    body: v.body.trim() ? '' : 'Write the post, or set it to Draft and finish later.',
  });
  const f = useItemForm(item, (v) => (v.status === 'draft' ? { title: validate(v).title } : validate(v)), onSave, onDirty);
  const { d, set, errors, blur } = f;

  return (
    <form className="drawer-form" onSubmit={f.submit} noValidate>
      <div className="drawer-body">
        <ErrorSummary errors={errors} labels={{ title: 'Title', body: 'Post' }} />
        <Field label="Title" error={errors.title}>
          {(p) => <input {...p} data-autofocus className="input" value={d.title} onChange={(e) => set('title')(e.target.value)} onBlur={blur('title')} />}
        </Field>
        <Field label="Date">
          {(p) => <input {...p} className="input" type="date" value={d.date} onChange={(e) => set('date')(e.target.value)} />}
        </Field>
        <ImageField label="Cover image" optional value={d.cover} onChange={set('cover')} />
        <Field label="Summary" optional hint="One or two sentences shown on the Journal page.">
          {(p) => <textarea {...p} className="textarea" rows={3} value={d.excerpt} onChange={(e) => set('excerpt')(e.target.value)} />}
        </Field>
        <Field label="Post" error={errors.body} hint="Separate paragraphs with a blank line.">
          {(p) => <textarea {...p} className="textarea" rows={12} value={d.body} onChange={(e) => set('body')(e.target.value)} onBlur={blur('body')} />}
        </Field>
        <StatusSelect value={d.status} onChange={set('status')} />
        <Failure message={f.fail} />
      </div>
      <Actions busy={f.busy} label="Save post" />
    </form>
  );
}

/* ---------- Categories ---------- */
export function CategoriesForm({ categories, usage, onSave, onDirty }) {
  const [rows, setRows] = useState(categories);
  const initial = useRef(JSON.stringify(categories));
  const [busy, setBusy] = useState(false);
  const [fail, setFail] = useState('');
  const [empty, setEmpty] = useState(false);

  useEffect(() => onDirty(JSON.stringify(rows) !== initial.current), [rows]); // eslint-disable-line react-hooks/exhaustive-deps

  async function submit(e) {
    e.preventDefault();
    if (rows.some((r) => !r.label.trim())) return setEmpty(true);
    setBusy(true);
    setFail('');
    try {
      await onSave(rows.map((r) => ({ ...r, label: r.label.trim() })));
    } catch (err) {
      setFail(err.message);
      setBusy(false);
    }
  }

  return (
    <form className="drawer-form" onSubmit={submit} noValidate>
      <div className="drawer-body">
        <p>Categories become the filter buttons above your portfolio grid. A category only appears there once a project uses it.</p>
        {empty && <Notice kind="error"><p>Give every category a name, or remove the empty ones.</p></Notice>}
        <ul className="repeat">
          {rows.map((r, i) => {
            const used = usage[r.id] || 0;
            return (
              <li key={r.id}>
                <Field label={`Category ${i + 1}`} className="grow" error={empty && !r.label.trim() ? 'Add a name.' : ''}>
                  {(p) => (
                    <input {...p} className="input" value={r.label} onChange={(e) => setRows(rows.map((x) => (x.id === r.id ? { ...x, label: e.target.value } : x)))} />
                  )}
                </Field>
                <button
                  type="button"
                  className="btn-a ghost"
                  disabled={used > 0}
                  aria-label={`Remove category ${r.label || i + 1}`}
                  onClick={() => setRows(rows.filter((x) => x.id !== r.id))}
                >
                  Remove
                </button>
                {used > 0 && <p className="field-hint full">Used by {used} {used === 1 ? 'project' : 'projects'}. Remove it from those projects first.</p>}
              </li>
            );
          })}
        </ul>
        <button type="button" className="btn-a secondary" onClick={() => setRows([...rows, { id: slugify('category'), label: '' }])}>
          Add category
        </button>
        <Failure message={fail} />
      </div>
      <Actions busy={busy} label="Save categories" />
    </form>
  );
}
