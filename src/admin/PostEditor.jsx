import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useBlocker, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Check, Eye, ExternalLink, TriangleAlert } from 'lucide-react';
import { useAdmin } from './store.jsx';
import { ConfirmDialog, ErrorSummary, Field, ImageField, Notice, useToast } from './ui.jsx';
import RichEditor from './editor/RichEditor.jsx';
import PreviewDialog from './PreviewDialog.jsx';
import { slugify } from '../lib/util.js';

const FIELDS = ['title', 'date', 'cover', 'excerpt', 'body', 'seoDescription'];
const pick = (p) => Object.fromEntries(FIELDS.map((k) => [k, p[k] ?? '']));
const today = () => new Date().toISOString().slice(0, 10);
const plain = (html) => String(html || '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
const hasContent = (html) => /<(img|video|iframe|div class="embed")/.test(html) || plain(html).length > 0;
const clip = (t, n) => (t.length <= n ? t : t.slice(0, n - 1).replace(/\s+\S*$/, '') + '…');
const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);
const KEYS = isMac ? { save: '⌘ S', publish: '⌘ ⌥ P' } : { save: 'Ctrl S', publish: 'Ctrl Alt P' };
const at = (d) => d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

export default function PostEditor() {
  const { id } = useParams();
  const { doc, save } = useAdmin();
  const toast = useToast();
  const navigate = useNavigate();
  const record = id === 'new' ? null : doc.posts.find((p) => p.id === id);

  const [post, setPost] = useState(() => ({ ...pick({ date: today() }), ...(record ? pick({ ...record, ...(record.pending || {}) }) : {}) }));
  const [saveState, setSaveState] = useState({ kind: 'idle', at: null, message: '' });
  const [errors, setErrors] = useState({});
  const [preview, setPreview] = useState(false);
  const [discardAsk, setDiscardAsk] = useState(false);

  const postRef = useRef(post);
  postRef.current = post;
  const idRef = useRef(record?.id || '');
  const base = useRef(JSON.stringify(pick(post)));
  const leaving = useRef(false);
  const timer = useRef(0);
  const inflight = useRef(false);

  const live = record?.status === 'published';
  const pending = Boolean(record?.pending);
  const dirty = JSON.stringify(pick(post)) !== base.current;
  const blocker = useBlocker(({ currentLocation, nextLocation }) => !leaving.current && dirty && currentLocation.pathname !== nextLocation.pathname);

  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (e) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  /* Writes the post. "draft" never changes what visitors see; "publish" makes the post live. */
  const persist = useCallback(async (kind, { auto = false } = {}) => {
    if (inflight.current) return false;
    const working = pick(postRef.current);
    const snapshot = JSON.stringify(working);
    if (kind === 'draft' && !working.title.trim() && !plain(working.body)) return false;
    if (kind === 'draft' && snapshot === base.current) return true; // nothing new to save
    inflight.current = true;
    setSaveState((s) => ({ ...s, kind: 'saving' }));
    const wasNew = !idRef.current;
    if (wasNew) idRef.current = slugify(working.title.trim() || 'untitled');
    const pid = idRef.current;
    try {
      await save((d) => {
        let rec = d.posts.find((x) => x.id === pid);
        if (!rec) {
          rec = { id: pid, status: 'draft', ...pick({}) };
          d.posts.unshift(rec);
        }
        if (kind === 'publish') {
          Object.assign(rec, working, { status: 'published' });
          delete rec.pending;
        } else if (rec.status === 'published') {
          rec.pending = { ...working, savedAt: new Date().toISOString() };
        } else {
          Object.assign(rec, working);
          delete rec.pending;
        }
      });
      base.current = snapshot;
      setSaveState({ kind: 'saved', at: new Date(), message: '' });
      if (!auto) toast({ message: kind === 'publish' ? 'Post published.' : 'Draft saved.' });
      if (wasNew) {
        leaving.current = true;
        navigate(`/admin/journal/${pid}`, { replace: true });
        setTimeout(() => (leaving.current = false), 50);
      }
      return true;
    } catch (e) {
      if (wasNew) idRef.current = '';
      setSaveState({ kind: 'error', at: null, message: e.message || 'Could not save.' });
      return false;
    } finally {
      inflight.current = false;
    }
  }, [save, navigate, toast]);

  const saveDraft = useCallback(() => persist('draft'), [persist]);

  const publish = useCallback(async () => {
    const p = postRef.current;
    const e = {};
    if (!p.title.trim()) e.title = 'Add a title before publishing.';
    if (!hasContent(p.body)) e.body = 'Write the post before publishing, or keep saving it as a draft.';
    setErrors(e);
    if (Object.keys(e).length) return false;
    return persist('publish');
  }, [persist]);

  // Autosave as a draft a couple of seconds after you stop typing.
  useEffect(() => {
    if (!dirty) return undefined;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => persist('draft', { auto: true }), 2500);
    return () => clearTimeout(timer.current);
  }, [post]); // eslint-disable-line react-hooks/exhaustive-deps

  // Keyboard shortcuts: Ctrl/Cmd+S saves a draft, Ctrl/Cmd+Alt+P publishes.
  const actions = useRef({});
  actions.current = { saveDraft, publish };
  useEffect(() => {
    const onKey = (e) => {
      const mod = e.ctrlKey || e.metaKey;
      if (mod && !e.altKey && e.code === 'KeyS') { e.preventDefault(); actions.current.saveDraft(); }
      if (mod && e.altKey && e.code === 'KeyP') { e.preventDefault(); actions.current.publish(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const search = useMemo(() => {
    const text = plain(post.body);
    const description = post.seoDescription.trim() || post.excerpt.trim() || clip(text, 160);
    const words = text ? text.split(/\s+/).length : 0;
    const imgsNoAlt = (post.body.match(/<img(?![^>]*\balt="[^"]+")[^>]*>/g) || []).length;
    const t = post.title.trim().length;
    const d = description.length;
    return {
      description,
      checks: [
        [t >= 20 && t <= 60, `Title is ${t} characters. Aim for 20 to 60 so it isn't cut off in results.`],
        [d >= 70 && d <= 160, `Description is ${d} characters. Aim for 70 to 160.`],
        [words >= 300, `${words} words. Posts of 300 words or more tend to rank better.`],
        [Boolean(post.cover), post.cover ? 'A cover image is set. It appears when the post is shared.' : 'Add a cover image. It appears when the post is shared.'],
        [imgsNoAlt === 0, imgsNoAlt ? `${imgsNoAlt} ${imgsNoAlt === 1 ? 'image has' : 'images have'} no description. Edit the image to add one.` : 'Every image has a description.'],
      ],
    };
  }, [post]);

  if (id !== 'new' && !record) {
    return (
      <Notice kind="error" action={<p style={{ marginTop: 10 }}><Link to="/admin/journal">Back to the Journal</Link></p>}>
        <p><strong>That post no longer exists.</strong> It may have been deleted.</p>
      </Notice>
    );
  }

  const set = (k) => (v) => {
    setPost((p) => ({ ...p, [k]: v }));
    if (errors[k]) setErrors((x) => ({ ...x, [k]: '' }));
  };

  async function unpublish() {
    const working = pick(postRef.current);
    try {
      await save((d) => {
        const rec = d.posts.find((x) => x.id === idRef.current);
        Object.assign(rec, working, { status: 'draft' });
        delete rec.pending;
      });
      base.current = JSON.stringify(working);
      setSaveState({ kind: 'saved', at: new Date(), message: '' });
      toast({ message: 'Post unpublished. It is now a draft.' });
    } catch (e) {
      toast({ kind: 'error', message: `Could not unpublish. ${e.message}` });
    }
  }
  async function discardPending() {
    try {
      await save((d) => { delete d.posts.find((x) => x.id === idRef.current).pending; });
      const liveCopy = pick(record);
      base.current = JSON.stringify(liveCopy);
      setPost(liveCopy);
      toast({ message: 'Draft changes discarded. The live post is unchanged.' });
    } catch (e) {
      toast({ kind: 'error', message: `Could not discard the draft. ${e.message}` });
    } finally {
      setDiscardAsk(false);
    }
  }

  const stateText =
    saveState.kind === 'saving' ? 'Saving…'
    : saveState.kind === 'error' ? 'Not saved'
    : dirty ? 'Unsaved changes. Autosaves in a moment.'
    : pending ? 'Draft changes saved. Not live yet.'
    : live ? 'Published and up to date'
    : saveState.kind === 'saved' ? `Draft saved at ${at(saveState.at)}`
    : record ? 'Draft' : 'New post';

  const origin = (doc.site.seo?.url || location.origin).replace(/^https?:\/\//, '');
  const serpTitle = clip(post.title.trim() || 'Post title', 60);

  return (
    <div className="post-editor">
      <div className="editor-bar">
        <Link className="btn-a ghost" to="/admin/journal"><ArrowLeft size={16} aria-hidden="true" /> Journal</Link>
        <div className="editor-state">
          <span className="badge" data-kind={live ? 'live' : 'draft'}>{live ? 'Published' : 'Draft'}</span>
          <span role="status">{stateText}</span>
          {saveState.kind === 'error' && <button type="button" className="btn-a ghost sm" onClick={saveDraft}>Try again</button>}
        </div>
        <div className="row wrap">
          <button type="button" className="btn-a secondary" onClick={() => setPreview(true)}><Eye size={16} aria-hidden="true" /> Preview</button>
          <button type="button" className="btn-a secondary" disabled={!dirty || saveState.kind === 'saving'} onClick={saveDraft} aria-keyshortcuts="Control+S" title={`Save draft (${KEYS.save})`}>
            Save draft <kbd>{KEYS.save}</kbd>
          </button>
          <button type="button" className="btn-a primary" disabled={saveState.kind === 'saving' || (live && !dirty && !pending)} onClick={publish} aria-keyshortcuts="Control+Alt+P" title={`${live ? 'Publish changes' : 'Publish'} (${KEYS.publish})`}>
            {live ? 'Publish changes' : 'Publish'} <kbd>{KEYS.publish}</kbd>
          </button>
        </div>
      </div>

      <div className="editor-layout">
        <div className="editor-main">
          <ErrorSummary errors={errors} labels={{ title: 'Title', body: 'Post' }} />
          {saveState.kind === 'error' && <Notice kind="error"><p><strong>Not saved.</strong> {saveState.message} Your writing is still here.</p></Notice>}
          {live && pending && (
            <Notice kind="warn">
              <p><strong>You have changes that aren't live.</strong> Visitors still see the published version. Press Publish changes when you're ready.</p>
              <button type="button" className="btn-a secondary sm" style={{ marginTop: 10 }} onClick={() => setDiscardAsk(true)}>Discard draft changes</button>
            </Notice>
          )}
          <Field label="Title" error={errors.title}>
            {(p) => <input {...p} className="input title-input" placeholder="Post title" value={post.title} onChange={(e) => set('title')(e.target.value)} />}
          </Field>
          <div className="field" data-invalid={Boolean(errors.body)}>
            <span className="label">Post</span>
            <RichEditor
              value={post.body}
              invalid={Boolean(errors.body)}
              onReady={(html) => {
                // The editor tidies the HTML it loads; treat that tidy version as the starting point.
                base.current = JSON.stringify(pick({ ...postRef.current, body: html }));
                setPost((p) => ({ ...p, body: html }));
              }}
              onChange={set('body')}
            />
            {errors.body && <p className="field-error" role="alert">{errors.body}</p>}
          </div>
        </div>

        <aside className="editor-side" aria-label="Post settings">
          <section className="panel">
            <h2>Publishing</h2>
            <Field label="Date">
              {(p) => <input {...p} className="input" type="date" value={post.date} onChange={(e) => set('date')(e.target.value)} />}
            </Field>
            {record && <p className="field-hint">Web address: <code>/journal/{record.id}</code></p>}
            {live && (
              <div className="row wrap">
                <a className="btn-a secondary sm" href={`/journal/${record.id}`} target="_blank" rel="noopener noreferrer"><ExternalLink size={14} aria-hidden="true" /> View live post<span className="sr-only"> (opens in a new tab)</span></a>
                <button type="button" className="btn-a ghost sm" onClick={unpublish}>Unpublish</button>
              </div>
            )}
            {!live && <p className="field-hint">Save draft keeps this private. Publish makes it visible on your site.</p>}
          </section>

          <section className="panel">
            <h2>Cover and summary</h2>
            <ImageField label="Cover image" optional value={post.cover} onChange={set('cover')} hint="Shown on the Journal page, at the top of the post and when it's shared." />
            <Field label="Summary" optional hint="One or two sentences shown on the Journal page.">
              {(p) => <textarea {...p} className="textarea" rows={3} value={post.excerpt} onChange={(e) => set('excerpt')(e.target.value)} />}
            </Field>
          </section>

          <section className="panel">
            <h2>Search and sharing</h2>
            <div className="serp" aria-label="Preview of the Google result">
              <span className="serp-url">{origin} › journal › {record?.id || 'your-post'}</span>
              <p className="serp-title">{serpTitle}</p>
              <p className="serp-desc">{search.description || 'Add a summary or description. This is the text shown under your title in search results.'}</p>
            </div>
            <Field label="Search description" optional hint={`${post.seoDescription.length} of 160 characters. Leave empty to use the summary.`}>
              {(p) => <textarea {...p} className="textarea" rows={3} maxLength={300} value={post.seoDescription} onChange={(e) => set('seoDescription')(e.target.value)} />}
            </Field>
            <ul className="seo-checks" aria-label="Search checks">
              {search.checks.map(([ok, text]) => (
                <li key={text} data-ok={ok}>
                  {ok ? <Check size={16} aria-hidden="true" /> : <TriangleAlert size={16} aria-hidden="true" />}
                  <span><span className="sr-only">{ok ? 'Good: ' : 'Improve: '}</span>{text}</span>
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>

      <PreviewDialog open={preview} post={post} onClose={() => setPreview(false)} />

      <ConfirmDialog
        open={blocker.state === 'blocked'}
        title="Leave without saving?"
        confirmLabel="Discard changes"
        cancelLabel="Keep editing"
        onCancel={() => blocker.reset?.()}
        onConfirm={() => blocker.proceed?.()}
      >
        <p>This post has changes that haven't been saved yet. If you leave now they will be lost.</p>
      </ConfirmDialog>

      <ConfirmDialog
        open={discardAsk}
        title="Discard your draft changes?"
        confirmLabel="Discard draft changes"
        cancelLabel="Keep draft"
        onCancel={() => setDiscardAsk(false)}
        onConfirm={discardPending}
      >
        <p>The published post stays exactly as it is. Your unpublished edits will be lost.</p>
      </ConfirmDialog>
    </div>
  );
}
