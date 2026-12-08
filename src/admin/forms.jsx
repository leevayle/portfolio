import { useEffect, useRef, useState } from 'react';
import { FileText } from 'lucide-react';
import { api } from '../lib/api.js';
import { ICONS, ServiceIcon } from '../lib/icons.jsx';
import { formatBytes, slugify } from '../lib/util.js';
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

/* ---------- CV ---------- */
const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const cvType = (f) => (f.type === 'application/pdf' || /\.pdf$/i.test(f.name) ? 'application/pdf' : /\.docx$/i.test(f.name) ? DOCX : '');

export function CvForm({ item, onSave, onDirty }) {
  const validate = (v) => ({
    title: v.title.trim() ? '' : 'Name this version, for example Digital marketing.',
    fileId: v.status === 'draft' || v.fileId ? '' : 'Upload the CV file, or set this version to Draft until it is ready.',
  });
  const uploaded = useRef([]); // files uploaded in this panel
  const trash = useRef([]); // files that were replaced and can be deleted after saving
  const input = useRef(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');

  const f = useItemForm(item, validate, async (v) => {
    await onSave(v);
    trash.current.forEach((id) => api.deleteCv(id).catch(() => {}));
  }, onDirty);
  const { d, set, errors, blur } = f;

  const dropOld = () => {
    if (!d.fileId) return;
    if (uploaded.current.includes(d.fileId)) api.deleteCv(d.fileId).catch(() => {});
    else if (d.fileId === item.fileId) trash.current.push(d.fileId);
  };

  async function pick(file) {
    setProblem('');
    const type = cvType(file);
    if (!type) return setProblem('Choose a PDF or Word (.docx) file.');
    setBusy(true);
    try {
      const { file: up } = await api.uploadCv(new File([file], file.name, { type }));
      dropOld();
      uploaded.current.push(up.id);
      set('size')(up.size);
      set('fileName')(up.name);
      set('fileId')(up.id);
    } catch (e) {
      setProblem(e.message);
    } finally {
      setBusy(false);
    }
  }
  const remove = () => {
    dropOld();
    f.set('fileId')('');
    f.set('fileName')('');
    f.set('size')(0);
  };

  const msg = problem || errors.fileId;
  return (
    <form className="drawer-form" onSubmit={f.submit} noValidate>
      <div className="drawer-body">
        <ErrorSummary errors={errors} labels={{ title: 'Name', fileId: 'CV file' }} />
        <Field label="Name" error={errors.title} hint="Visitors choose between your CVs by this name.">
          {(p) => <input {...p} data-autofocus className="input" value={d.title} onChange={(e) => set('title')(e.target.value)} onBlur={blur('title')} />}
        </Field>
        <Field label="Short description" optional hint="Shown under the name in the download menu.">
          {(p) => <input {...p} className="input" value={d.description} onChange={(e) => set('description')(e.target.value)} />}
        </Field>
        <div className="field" data-invalid={Boolean(msg)}>
          <span className="label">CV file</span>
          {d.fileId ? (
            <div className="file-chip">
              <FileText size={22} aria-hidden="true" />
              <div><strong>{d.fileName}</strong><span>{formatBytes(d.size)}</span></div>
            </div>
          ) : (
            <p className="field-hint">No file uploaded yet.</p>
          )}
          <div className="row wrap">
            <button type="button" className="btn-a secondary" disabled={busy} onClick={() => input.current.click()}>
              {busy ? 'Uploading…' : d.fileId ? 'Replace file' : 'Upload file'}
            </button>
            {d.fileId && <button type="button" className="btn-a ghost" onClick={remove}>Remove file</button>}
          </div>
          <input ref={input} type="file" accept=".pdf,.docx,application/pdf" hidden onChange={(e) => { const file = e.target.files[0]; e.target.value = ''; if (file) pick(file); }} />
          <p className="field-hint">PDF or Word (.docx), up to 10 MB.</p>
          {msg && <p className="field-error" role="alert">{msg}</p>}
        </div>
        <StatusSelect value={d.status} onChange={set('status')} />
        <Failure message={f.fail} />
      </div>
      <Actions busy={f.busy || busy} label="Save CV" />
    </form>
  );
}
