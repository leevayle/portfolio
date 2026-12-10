import { useCallback, useEffect, useRef, useState } from 'react';
import { FileText, Film, ImagePlus, Trash2 } from 'lucide-react';
import { api } from '../lib/api.js';
import { formatBytes } from '../lib/util.js';
import { useAdmin } from './store.jsx';
import { ConfirmDialog, Notice, useToast } from './ui.jsx';
import { uploadImage } from './upload.js';

// Videos and CV files can be orphaned (replaced or removed from a post). This lists them so unused ones can be deleted.
function OtherFiles({ used }) {
  const toast = useToast();
  const [state, setState] = useState({ status: 'loading', videos: [], cvs: [] });
  const [del, setDel] = useState(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    Promise.all([api.listVideos(), api.listCvFiles()]).then(
      ([v, c]) => setState({ status: 'ready', videos: v.items, cvs: c.items }),
      () => setState({ status: 'error', videos: [], cvs: [] })
    );
  }, []);

  async function remove() {
    setPending(true);
    try {
      await (del.kind === 'video' ? api.deleteVideo(del.item.id) : api.deleteCv(del.item.id));
      setState((s) => ({ ...s, [del.kind === 'video' ? 'videos' : 'cvs']: s[del.kind === 'video' ? 'videos' : 'cvs'].filter((x) => x.id !== del.item.id) }));
      toast({ message: `“${del.item.name}” deleted.` });
      setDel(null);
    } catch (e) {
      toast({ kind: 'error', message: `Could not delete it. ${e.message}` });
    } finally {
      setPending(false);
    }
  }

  const rows = [
    ...state.videos.map((item) => ({ kind: 'video', item, Icon: Film, inUse: used.includes(item.url) })),
    ...state.cvs.map((item) => ({ kind: 'cv', item, Icon: FileText, inUse: used.includes(`"fileId":"${item.id}"`) })),
  ];
  if (state.status !== 'ready' || rows.length === 0) return null;

  return (
    <section className="panel" style={{ marginTop: 24 }} aria-labelledby="files-title">
      <h2 id="files-title">Videos and CV files</h2>
      <p className="field-hint">Unused files still take up storage. Files in use can't be deleted.</p>
      <ul className="sessions">
        {rows.map(({ kind, item, Icon, inUse }) => (
          <li key={`${kind}-${item.id}`} style={{ gridTemplateColumns: 'auto 1fr auto' }}>
            <Icon size={22} aria-hidden="true" className="session-icon" />
            <div className="session-main"><strong>{item.name || item.id}</strong><span>{kind === 'video' ? 'Video' : 'CV file'} · {formatBytes(item.size)}</span></div>
            {inUse ? <span className="badge" data-kind="live">In use</span> : (
              <button type="button" className="btn-a ghost danger sm" onClick={() => setDel({ kind, item })}><Trash2 size={14} aria-hidden="true" /> Delete<span className="sr-only"> {item.name}</span></button>
            )}
          </li>
        ))}
      </ul>
      <ConfirmDialog open={Boolean(del)} title={del ? `Delete “${del.item.name}”?` : ''} confirmLabel="Delete file" pending={pending} onCancel={() => setDel(null)} onConfirm={remove}>
        <p>This file isn't used anywhere on your site. Deleting it can't be undone.</p>
      </ConfirmDialog>
    </section>
  );
}

export default function Media() {
  const { doc } = useAdmin();
  const toast = useToast();
  const [state, setState] = useState({ status: 'loading', items: [], error: '' });
  const [busy, setBusy] = useState(false);
  const [del, setDel] = useState(null);
  const [pending, setPending] = useState(false);
  const input = useRef(null);

  const load = useCallback(() => {
    setState((s) => ({ ...s, status: 'loading' }));
    api.listMedia().then(
      ({ items }) => setState({ status: 'ready', items, error: '' }),
      (e) => setState({ status: 'error', items: [], error: e.message })
    );
  }, []);
  useEffect(load, [load]);

  const used = JSON.stringify(doc);
  const inUse = (m) => used.includes(m.url);

  async function upload(files) {
    setBusy(true);
    let ok = 0;
    for (const f of files) {
      try {
        const item = await uploadImage(f);
        setState((s) => ({ ...s, items: [item, ...s.items] }));
        ok++;
      } catch (e) {
        toast({ kind: 'error', message: `${f.name} was not uploaded. ${e.message}` });
      }
    }
    setBusy(false);
    if (ok) toast({ message: ok === 1 ? 'Image uploaded.' : `${ok} images uploaded.` });
  }

  async function remove() {
    setPending(true);
    try {
      await api.deleteMedia(del.id);
      setState((s) => ({ ...s, items: s.items.filter((x) => x.id !== del.id) }));
      toast({ message: `Image “${del.name}” deleted.` });
      setDel(null);
    } catch (e) {
      toast({ kind: 'error', message: `Could not delete the image. ${e.message}` });
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <div className="page-title">
        <div>
          <h1>Media</h1>
          <p>Every image you have uploaded. Large photos are resized to fit before upload.</p>
        </div>
        <button type="button" className="btn-a primary" disabled={busy} onClick={() => input.current.click()}>
          <ImagePlus size={16} aria-hidden="true" /> {busy ? 'Uploading…' : 'Upload images'}
        </button>
        <input ref={input} type="file" accept="image/*" multiple hidden onChange={(e) => { const f = [...e.target.files]; e.target.value = ''; if (f.length) upload(f); }} />
      </div>

      {state.status === 'loading' && <p role="status">Loading your library…</p>}
      {state.status === 'error' && (
        <Notice kind="error" action={<button className="btn-a secondary" style={{ marginTop: 10 }} onClick={load}>Try again</button>}>
          <p><strong>Your library could not load.</strong> {state.error}</p>
        </Notice>
      )}
      {state.status === 'ready' && state.items.length === 0 && (
        <div className="empty-state">
          <h2>No uploads yet</h2>
          <p>Images you upload for projects, posts and your About page appear here.</p>
          <button type="button" className="btn-a primary" onClick={() => input.current.click()}>Upload images</button>
        </div>
      )}
      {state.items.length > 0 && (
        <ul className="media-grid">
          {state.items.map((m) => {
            const busyUse = inUse(m);
            return (
              <li key={m.id}>
                <img src={m.url} alt="" loading="lazy" />
                <div className="media-info">
                  <strong title={m.name}>{m.name}</strong>
                  <span>{formatBytes(m.size)}</span>
                  {busyUse ? (
                    <span className="badge" data-kind="live">In use</span>
                  ) : (
                    <button type="button" className="btn-a ghost danger sm" onClick={() => setDel(m)}>
                      <Trash2 size={14} aria-hidden="true" /> Delete<span className="sr-only"> {m.name}</span>
                    </button>
                  )}
                </div>
                {busyUse && <p className="field-hint">Remove it from your content to delete it.</p>}
              </li>
            );
          })}
        </ul>
      )}

      <OtherFiles used={used} />

      <ConfirmDialog
        open={Boolean(del)}
        title={del ? `Delete “${del.name}”?` : ''}
        confirmLabel="Delete image"
        pending={pending}
        onCancel={() => setDel(null)}
        onConfirm={remove}
      >
        <p>This image isn't used anywhere on your site. Deleting it can't be undone.</p>
      </ConfirmDialog>
    </>
  );
}
