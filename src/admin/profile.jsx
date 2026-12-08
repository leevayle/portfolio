import { useEffect, useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import { useAdmin } from './store.jsx';
import { ErrorSummary, Field, ImageField, Notice, useToast } from './ui.jsx';
import { safeHref, uid } from '../lib/util.js';

function useDraft(source) {
  const [draft, setDraft] = useState(() => structuredClone(source));
  const base = useRef(JSON.stringify(source));
  const dirty = JSON.stringify(draft) !== base.current;
  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (e) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
  return {
    draft,
    setDraft,
    dirty,
    discard: () => setDraft(JSON.parse(base.current)),
    markSaved: (v) => (base.current = JSON.stringify(v)),
  };
}

function SaveBar({ dirty, busy, onDiscard, saved }) {
  return (
    <div className="savebar">
      <p role="status">{dirty ? 'You have unsaved changes.' : saved ? 'All changes saved.' : 'No changes yet.'}</p>
      <div className="row">
        <button type="button" className="btn-a secondary" disabled={!dirty || busy} onClick={onDiscard}>Discard changes</button>
        <button type="submit" className="btn-a primary" disabled={busy || !dirty}>{busy ? 'Saving…' : 'Save changes'}</button>
      </div>
    </div>
  );
}

const lines = (text) => text.split('\n').map((l) => l.trim()).filter(Boolean);

function usePageSave(onSave) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [fail, setFail] = useState('');
  const [saved, setSaved] = useState(false);
  return {
    busy, fail, saved,
    run: async (fn, msg) => {
      setBusy(true);
      setFail('');
      try {
        await fn();
        setSaved(true);
        toast({ message: msg });
      } catch (e) {
        setFail(e.message || 'The change could not be saved.');
      } finally {
        setBusy(false);
      }
    },
  };
}

/* ---------- About ---------- */
export function About() {
  const { doc, save } = useAdmin();
  const { draft, setDraft, dirty, discard, markSaved } = useDraft(doc.about);
  const [errors, setErrors] = useState({});
  const s = usePageSave();
  const a = draft;
  const set = (k) => (v) => setDraft((d) => ({ ...d, [k]: v }));

  const patch = (key, id, change) => setDraft((d) => ({ ...d, [key]: d[key].map((x) => (x.id === id ? { ...x, ...change } : x)) }));
  const drop = (key, id) => setDraft((d) => ({ ...d, [key]: d[key].filter((x) => x.id !== id) }));

  function validate() {
    const e = {};
    if (!a.name.trim()) e.name = 'Add the name shown on your About page.';
    a.skills.forEach((k, i) => !k.label.trim() && (e[`skill-${k.id}`] = `Skill ${i + 1} needs a name, or remove it.`));
    a.experience.forEach((x, i) => !x.title.trim() && (e[`exp-${x.id}`] = `Experience ${i + 1} needs a title, or remove it.`));
    return e;
  }

  async function submit(ev) {
    ev.preventDefault();
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length) return;
    await s.run(async () => {
      const clean = { ...a, skills: a.skills.map((k) => ({ ...k, percent: Math.max(0, Math.min(100, Number(k.percent) || 0)) })) };
      await save((d) => { d.about = clean; });
      markSaved(clean);
      setDraft(clean);
    }, 'About page saved.');
  }

  return (
    <form onSubmit={submit} noValidate className="page-form">
      <div className="page-title"><div><h1>About</h1><p>Your photo, story, skills and experience.</p></div></div>
      <ErrorSummary errors={errors} labels={{ name: 'Name' }} />
      <section className="panel">
        <h2>Profile</h2>
        <ImageField label="Photo" optional value={a.photo} onChange={set('photo')} hint="Until you add one, your initial is shown instead." />
        <Field label="Name" error={errors.name}>
          {(p) => <input {...p} className="input" value={a.name} onChange={(e) => set('name')(e.target.value)} />}
        </Field>
        <Field label="Headline" optional>
          {(p) => <input {...p} className="input" value={a.headline} onChange={(e) => set('headline')(e.target.value)} />}
        </Field>
        <Field label="Bio" hint="Separate paragraphs with a blank line.">
          {(p) => <textarea {...p} className="textarea" rows={7} value={a.bio} onChange={(e) => set('bio')(e.target.value)} />}
        </Field>
        <Field label="What you do" optional hint="One item per line. Shown as a list beside your bio.">
          {(p) => <textarea {...p} className="textarea" rows={5} value={a.focus.join('\n')} onChange={(e) => set('focus')(e.target.value.split('\n'))} onBlur={() => set('focus')(lines(a.focus.join('\n')))} />}
        </Field>
      </section>

      <section className="panel">
        <h2>Skills</h2>
        <p className="field-hint">The percentage fills the skill bar on your About page.</p>
        {a.skills.length === 0 && <p>No skills yet. Add one to show a skill bar.</p>}
        <ul className="repeat">
          {a.skills.map((k, i) => (
            <li key={k.id}>
              <Field label={`Skill ${i + 1}`} className="grow" error={errors[`skill-${k.id}`]}>
                {(p) => <input {...p} className="input" value={k.label} onChange={(e) => patch('skills', k.id, { label: e.target.value })} />}
              </Field>
              <Field label="Level (0 to 100)" className="narrow">
                {(p) => <input {...p} className="input" type="number" min="0" max="100" value={k.percent} onChange={(e) => patch('skills', k.id, { percent: e.target.value })} />}
              </Field>
              <button type="button" className="btn-a ghost" onClick={() => drop('skills', k.id)} aria-label={`Remove skill ${k.label || i + 1}`}>Remove</button>
            </li>
          ))}
        </ul>
        <button type="button" className="btn-a secondary" onClick={() => setDraft((d) => ({ ...d, skills: [...d.skills, { id: uid(), label: '', percent: 80 }] }))}>
          <Plus size={16} aria-hidden="true" /> Add skill
        </button>
      </section>

      <section className="panel">
        <h2>Work experience</h2>
        <p className="field-hint">Leave this empty and the section stays off your site.</p>
        <ul className="repeat stack">
          {a.experience.map((x, i) => (
            <li key={x.id}>
              <div className="two">
                <Field label={`Title ${i + 1}`} error={errors[`exp-${x.id}`]}>
                  {(p) => <input {...p} className="input" placeholder="Role at company" value={x.title} onChange={(e) => patch('experience', x.id, { title: e.target.value })} />}
                </Field>
                <Field label="Period" optional>
                  {(p) => <input {...p} className="input" placeholder="2021 to 2023" value={x.period} onChange={(e) => patch('experience', x.id, { period: e.target.value })} />}
                </Field>
              </div>
              <Field label="Description" optional>
                {(p) => <textarea {...p} className="textarea" rows={3} value={x.description} onChange={(e) => patch('experience', x.id, { description: e.target.value })} />}
              </Field>
              <div className="row between">
                <Field label="Status" className="narrow-select">
                  {(p) => (
                    <select {...p} className="select" value={x.status || 'published'} onChange={(e) => patch('experience', x.id, { status: e.target.value })}>
                      <option value="published">Published</option>
                      <option value="draft">Draft</option>
                    </select>
                  )}
                </Field>
                <button type="button" className="btn-a ghost" onClick={() => drop('experience', x.id)} aria-label={`Remove experience ${x.title || i + 1}`}>Remove</button>
              </div>
            </li>
          ))}
        </ul>
        <button type="button" className="btn-a secondary" onClick={() => setDraft((d) => ({ ...d, experience: [...d.experience, { id: uid(), title: '', period: '', description: '', status: 'published' }] }))}>
          <Plus size={16} aria-hidden="true" /> Add experience
        </button>
      </section>

      {s.fail && <Notice kind="error"><p><strong>Not saved.</strong> {s.fail} Your changes are still on this page.</p></Notice>}
      <SaveBar dirty={dirty} busy={s.busy} saved={s.saved} onDiscard={() => { discard(); setErrors({}); }} />
    </form>
  );
}

/* ---------- Site settings ---------- */
const NETWORKS = ['Instagram', 'Facebook', 'X', 'LinkedIn', 'GitHub', 'Behance', 'Dribbble', 'YouTube', 'TikTok', 'Pinterest', 'WhatsApp'];

export function Settings() {
  const { doc, save } = useAdmin();
  const { draft, setDraft, dirty, discard, markSaved } = useDraft(doc.site);
  const [errors, setErrors] = useState({});
  const s = usePageSave();
  const v = draft;
  const set = (k) => (val) => setDraft((d) => ({ ...d, [k]: val }));
  const patch = (id, change) => setDraft((d) => ({ ...d, socials: d.socials.map((x) => (x.id === id ? { ...x, ...change } : x)) }));

  function validate() {
    const e = {};
    if (!v.name.trim()) e.name = 'Add the name shown in the header and footer.';
    if (v.email.trim() && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.email.trim())) e.email = 'Enter an address like name@example.com.';
    v.socials.forEach((x, i) => {
      if (!x.label.trim() && !x.url.trim()) return;
      if (!x.label.trim()) e[`s-${x.id}`] = `Link ${i + 1} needs a name, for example Instagram.`;
      else if (!safeHref(x.url)) e[`s-${x.id}`] = `Link ${i + 1} needs a full address like https://instagram.com/yourname.`;
    });
    return e;
  }

  async function submit(ev) {
    ev.preventDefault();
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length) return;
    await s.run(async () => {
      const clean = {
        ...v,
        name: v.name.trim(),
        email: v.email.trim(),
        rotatingWords: v.rotatingWords.map((w) => w.trim()).filter(Boolean),
        socials: v.socials.filter((x) => x.label.trim() && x.url.trim()),
      };
      await save((d) => { d.site = clean; });
      markSaved(clean);
      setDraft(clean);
    }, 'Site settings saved.');
  }

  return (
    <form onSubmit={submit} noValidate className="page-form">
      <div className="page-title"><div><h1>Site settings</h1><p>Your name, home page headline, contact details and social links.</p></div></div>
      <ErrorSummary errors={errors} labels={{ name: 'Name', email: 'Email' }} />

      <section className="panel">
        <h2>Home page</h2>
        <Field label="Name" error={errors.name}>
          {(p) => <input {...p} className="input" value={v.name} onChange={(e) => set('name')(e.target.value)} />}
        </Field>
        <Field label="Headline phrases" hint="One per line. The headline cycles through them after “I provide”.">
          {(p) => <textarea {...p} className="textarea" rows={4} value={v.rotatingWords.join('\n')} onChange={(e) => set('rotatingWords')(e.target.value.split('\n'))} />}
        </Field>
        <Field label="Introduction">
          {(p) => <textarea {...p} className="textarea" rows={4} value={v.intro} onChange={(e) => set('intro')(e.target.value)} />}
        </Field>
        <Field label="Call to action" hint="The line above the Contact me button.">
          {(p) => <input {...p} className="input" value={v.ctaTitle} onChange={(e) => set('ctaTitle')(e.target.value)} />}
        </Field>
      </section>

      <section className="panel">
        <h2>Contact details</h2>
        <p className="field-hint">Shown on the Contact page. Empty fields are left out.</p>
        <div className="two">
          <Field label="Email" optional error={errors.email}>
            {(p) => <input {...p} className="input" type="email" value={v.email} onChange={(e) => set('email')(e.target.value)} />}
          </Field>
          <Field label="Phone" optional>
            {(p) => <input {...p} className="input" type="tel" value={v.phone} onChange={(e) => set('phone')(e.target.value)} />}
          </Field>
        </div>
        <Field label="Location" optional>
          {(p) => <input {...p} className="input" value={v.location} onChange={(e) => set('location')(e.target.value)} />}
        </Field>
      </section>

      <section className="panel">
        <h2>Social links</h2>
        <p className="field-hint">Shown in the site footer.</p>
        <datalist id="networks">{NETWORKS.map((n) => <option key={n} value={n} />)}</datalist>
        <ul className="repeat">
          {v.socials.map((x, i) => (
            <li key={x.id}>
              <Field label={`Link ${i + 1} name`} className="narrow-select" error={errors[`s-${x.id}`]}>
                {(p) => <input {...p} list="networks" className="input" value={x.label} onChange={(e) => patch(x.id, { label: e.target.value })} />}
              </Field>
              <Field label="Address" className="grow">
                {(p) => <input {...p} className="input" type="url" placeholder="https://" value={x.url} onChange={(e) => patch(x.id, { url: e.target.value })} />}
              </Field>
              <button type="button" className="btn-a ghost" onClick={() => setDraft((d) => ({ ...d, socials: d.socials.filter((k) => k.id !== x.id) }))} aria-label={`Remove link ${x.label || i + 1}`}>Remove</button>
            </li>
          ))}
        </ul>
        <button type="button" className="btn-a secondary" onClick={() => setDraft((d) => ({ ...d, socials: [...d.socials, { id: uid(), label: '', url: '' }] }))}>
          <Plus size={16} aria-hidden="true" /> Add link
        </button>
      </section>

      {s.fail && <Notice kind="error"><p><strong>Not saved.</strong> {s.fail} Your changes are still on this page.</p></Notice>}
      <SaveBar dirty={dirty} busy={s.busy} saved={s.saved} onDiscard={() => { discard(); setErrors({}); }} />
    </form>
  );
}
