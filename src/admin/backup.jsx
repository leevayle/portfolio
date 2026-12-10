import { useEffect, useRef, useState } from 'react';
import { Download, Upload } from 'lucide-react';
import { api } from '../lib/api.js';
import { formatDate } from '../lib/util.js';
import { useAdmin } from './store.jsx';
import { ConfirmDialog, Notice, useToast } from './ui.jsx';

// Download a copy of everything you've written, or go back to an earlier version.
export default function BackupPanel() {
  const { doc, restore } = useAdmin();
  const toast = useToast();
  const input = useRef(null);
  const [snapshots, setSnapshots] = useState({ status: 'loading', items: [] });
  const [pending, setPending] = useState(null); // { label, content }
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');

  useEffect(() => {
    api.listBackups().then(({ items }) => setSnapshots({ status: 'ready', items }), () => setSnapshots({ status: 'error', items: [] }));
  }, []);

  function download() {
    const blob = new Blob([JSON.stringify(doc, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `portfolio-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  async function chooseFile(file) {
    setProblem('');
    try {
      const content = JSON.parse(await file.text());
      if (!content || typeof content !== 'object' || !Array.isArray(content.projects) || !content.site) throw new Error('bad');
      setPending({ label: file.name, content });
    } catch {
      setProblem('That file is not a backup from this site. Choose a .json file you downloaded here.');
    }
  }
  async function chooseSnapshot(date) {
    setProblem('');
    try {
      const { content } = await api.getBackup(date);
      setPending({ label: formatDate(date), content });
    } catch (e) {
      setProblem(e.message);
    }
  }
  async function confirm() {
    setBusy(true);
    try {
      await restore(pending.content);
      toast({ message: `Restored from ${pending.label}.` });
      setPending(null);
    } catch (e) {
      setProblem(e.message || 'The backup could not be restored.');
      setPending(null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel wide" aria-labelledby="backup-title">
      <div className="panel-head">
        <div>
          <h2 id="backup-title">Backup and restore</h2>
          <p className="field-hint">A copy of your pages, projects, posts and settings. Images, CV files and videos are stored separately and aren't in the file. A daily copy is also kept automatically for 30 days.</p>
        </div>
        <div className="row wrap">
          <button type="button" className="btn-a secondary" onClick={download}><Download size={16} aria-hidden="true" /> Download backup</button>
          <button type="button" className="btn-a secondary" onClick={() => input.current.click()}><Upload size={16} aria-hidden="true" /> Restore from a file</button>
          <input ref={input} type="file" accept="application/json,.json" hidden onChange={(e) => { const f = e.target.files[0]; e.target.value = ''; if (f) chooseFile(f); }} />
        </div>
      </div>
      {problem && <Notice kind="error"><p><strong>Not restored.</strong> {problem}</p></Notice>}
      {snapshots.status === 'ready' && snapshots.items.length > 0 && (
        <ul className="sessions">
          {snapshots.items.map((b) => (
            <li key={b.date} style={{ gridTemplateColumns: '1fr auto' }}>
              <div className="session-main"><strong>{formatDate(b.date)}</strong><span>Automatic daily copy</span></div>
              <button type="button" className="btn-a secondary sm" onClick={() => chooseSnapshot(b.date)}>Restore this version</button>
            </li>
          ))}
        </ul>
      )}
      <ConfirmDialog
        open={Boolean(pending)}
        title="Replace your content with this backup?"
        confirmLabel="Replace my content"
        cancelLabel="Keep current content"
        pendingLabel="Restoring…"
        pending={busy}
        onCancel={() => setPending(null)}
        onConfirm={confirm}
      >
        <p>Your current projects, posts, services and settings will be replaced with the version from <strong>{pending?.label}</strong>. Download a backup first if you might want today's version back.</p>
      </ConfirmDialog>
    </section>
  );
}
