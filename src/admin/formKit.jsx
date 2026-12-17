import { useEffect, useRef, useState } from 'react';
import { useToast } from './ui.jsx';

// Keeps an editable copy of some saved data, and knows whether (and where) it differs from what is saved.
export function useDraft(source) {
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
    // Has any of these top-level fields changed? Used to mark the tab that holds unsaved edits.
    changed: (keys) => {
      const saved = JSON.parse(base.current);
      return keys.some((k) => JSON.stringify(saved[k]) !== JSON.stringify(draft[k]));
    },
    discard: () => setDraft(JSON.parse(base.current)),
    markSaved: (v) => (base.current = JSON.stringify(v)),
  };
}

// The Save button stays available (it is only busy while saving). The text beside it says what state things are in.
export function SaveBar({ dirty, busy, onDiscard, saved }) {
  return (
    <div className="savebar">
      <p role="status">{dirty ? 'You have unsaved changes.' : saved ? 'All changes saved.' : 'No changes yet.'}</p>
      <div className="row">
        <button type="button" className="btn-a secondary" disabled={!dirty || busy} onClick={onDiscard}>Discard changes</button>
        <button type="submit" className="btn-a primary" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button>
      </div>
    </div>
  );
}

export function usePageSave() {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [fail, setFail] = useState('');
  const [saved, setSaved] = useState(false);
  return {
    busy,
    fail,
    saved,
    nothing: () => toast({ message: 'No changes to save.' }),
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
