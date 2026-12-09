import { useEffect, useRef, useState } from 'react';
import { Link, useBlocker, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Eye } from 'lucide-react';
import { useAdmin } from './store.jsx';
import { ConfirmDialog, ErrorSummary, Field, ImageField, Notice, Status, StatusSelect, useToast } from './ui.jsx';
import RichEditor from './editor/RichEditor.jsx';
import PreviewDialog from './PreviewDialog.jsx';
import { slugify, uid } from '../lib/util.js';

const hasContent = (html) => /<(img|video|iframe|div class="embed")/.test(html) || html.replace(/<[^>]*>/g, '').trim().length > 0;
const today = () => new Date().toISOString().slice(0, 10);

export default function PostEditor() {
  const { id } = useParams();
  const { doc, save } = useAdmin();
  const toast = useToast();
  const navigate = useNavigate();
  const existing = id === 'new' ? null : doc.posts.find((p) => p.id === id);

  const [post, setPost] = useState(
    () => (existing ? structuredClone(existing) : { id: `new-${uid()}`, title: '', date: today(), cover: '', excerpt: '', body: '', status: 'published' })
  );
  const base = useRef(JSON.stringify(post));
  const leaving = useRef(false);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [fail, setFail] = useState('');
  const [preview, setPreview] = useState(false);

  const dirty = JSON.stringify(post) !== base.current;
  const blocker = useBlocker(({ currentLocation, nextLocation }) => !leaving.current && dirty && currentLocation.pathname !== nextLocation.pathname);

  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (e) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  if (id !== 'new' && !existing) {
    return (
      <Notice kind="error" action={<p style={{ marginTop: 10 }}><Link to="/admin/journal">Back to the Journal</Link></p>}>
        <p><strong>That post no longer exists.</strong> It may have been deleted.</p>
      </Notice>
    );
  }

  const set = (k) => (v) => setPost((p) => ({ ...p, [k]: v }));
  const isNew = post.id.startsWith('new-');

  const validate = (p) => {
    const e = {};
    if (!p.title.trim()) e.title = 'Add a title for this post.';
    if (p.status !== 'draft' && !hasContent(p.body)) e.body = 'Write the post, or set it to Draft and finish later.';
    return e;
  };

  async function submit(e) {
    e?.preventDefault();
    if (busy) return;
    const found = validate(post);
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    setFail('');
    const final = { ...post, id: isNew ? slugify(post.title) : post.id, title: post.title.trim() };
    try {
      await save((d) => {
        const i = d.posts.findIndex((x) => x.id === post.id);
        if (i >= 0) d.posts[i] = final;
        else d.posts.unshift(final);
      });
      base.current = JSON.stringify(final);
      setPost(final);
      toast({ message: 'Post saved.' });
      if (isNew) {
        leaving.current = true;
        navigate(`/admin/journal/${final.id}`, { replace: true });
        setTimeout(() => (leaving.current = false), 0);
      }
    } catch (err) {
      setFail(err.message || 'The post could not be saved.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="post-editor" onSubmit={submit} noValidate>
      <div className="editor-bar">
        <Link className="btn-a ghost" to="/admin/journal"><ArrowLeft size={16} aria-hidden="true" /> Journal</Link>
        <div className="editor-state">
          <Status value={post.status} />
          <span role="status">{dirty ? 'Unsaved changes' : isNew ? 'New post' : 'All changes saved'}</span>
        </div>
        <div className="row">
          <button type="button" className="btn-a secondary" onClick={() => setPreview(true)}><Eye size={16} aria-hidden="true" /> Preview</button>
          <button type="submit" className="btn-a primary" disabled={busy}>{busy ? 'Saving…' : 'Save post'}</button>
        </div>
      </div>

      <div className="editor-layout">
        <div className="editor-main">
          <ErrorSummary errors={errors} labels={{ title: 'Title', body: 'Post' }} />
          {fail && <Notice kind="error"><p><strong>Not saved.</strong> {fail} Your post is still here.</p></Notice>}
          <Field label="Title" error={errors.title}>
            {(p) => (
              <input {...p} className="input title-input" placeholder="Post title" value={post.title}
                onChange={(e) => { set('title')(e.target.value); if (errors.title) setErrors((x) => ({ ...x, title: '' })); }} />
            )}
          </Field>
          <div className="field" data-invalid={Boolean(errors.body)}>
            <span className="label">Post</span>
            <RichEditor
              value={post.body}
              invalid={Boolean(errors.body)}
              onReady={(html) => {
                // The editor tidies the HTML it loads; treat that tidy version as the starting point.
                base.current = JSON.stringify({ ...post, body: html });
                setPost((p) => ({ ...p, body: html }));
              }}
              onChange={(html) => { set('body')(html); if (errors.body) setErrors((x) => ({ ...x, body: '' })); }}
            />
            {errors.body && <p className="field-error" role="alert">{errors.body}</p>}
          </div>
        </div>

        <aside className="editor-side" aria-label="Post settings">
          <section className="panel">
            <h2>Publishing</h2>
            <StatusSelect value={post.status} onChange={set('status')} />
            <Field label="Date">
              {(p) => <input {...p} className="input" type="date" value={post.date} onChange={(e) => set('date')(e.target.value)} />}
            </Field>
            {!isNew && <p className="field-hint">Web address: <code>/journal/{post.id}</code></p>}
          </section>
          <section className="panel">
            <h2>Cover and summary</h2>
            <ImageField label="Cover image" optional value={post.cover} onChange={set('cover')} hint="Shown on the Journal page and at the top of the post." />
            <Field label="Summary" optional hint="One or two sentences shown on the Journal page.">
              {(p) => <textarea {...p} className="textarea" rows={4} value={post.excerpt} onChange={(e) => set('excerpt')(e.target.value)} />}
            </Field>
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
        <p>This post has changes that haven't been saved. If you leave now they will be lost.</p>
      </ConfirmDialog>
    </form>
  );
}
