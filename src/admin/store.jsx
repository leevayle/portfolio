import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { api } from '../lib/api.js';
import { defaultContent } from '../data/defaultContent.js';
import { withDefaults } from '../lib/util.js';

const AdminContext = createContext(null);

// Holds the full content document. Every change goes through save(), which sends
// the whole document to the server and queues saves so they never overlap.
export function AdminProvider({ onSignedOut, user, children }) {
  const [state, setState] = useState({ status: 'loading', doc: null, error: null });
  const docRef = useRef(null);
  const queue = useRef(Promise.resolve());
  const lastSave = useRef(0);

  const load = useCallback(async () => {
    setState((s) => ({ ...s, status: 'loading', error: null }));
    try {
      const { content } = await api.getContent();
      const doc = withDefaults(content, defaultContent);
      docRef.current = doc;
      setState({ status: 'ready', doc, error: null });
    } catch (error) {
      if (error.status === 401) onSignedOut();
      setState({ status: 'error', doc: null, error });
    }
  }, [onSignedOut]);

  useEffect(() => {
    load();
  }, [load]);

  const save = useCallback(
    (mutate, reason) => {
      const run = async () => {
        // Cloudflare KV allows one write per second to the same key, so never save faster than that.
        const wait = 1100 - (Date.now() - lastSave.current);
        if (wait > 0) await new Promise((r) => setTimeout(r, wait));
        const next = structuredClone(docRef.current);
        mutate(next);
        try {
          const { content } = await api.saveContent(next, reason);
          lastSave.current = Date.now();
          docRef.current = content;
          setState((s) => ({ ...s, doc: content }));
          return content;
        } catch (error) {
          if (error.status === 401) onSignedOut();
          throw error;
        }
      };
      const p = queue.current.then(run, run);
      queue.current = p.catch(() => {});
      return p;
    },
    [onSignedOut]
  );

  // Replaces everything with a backup or an imported file.
  const restore = useCallback((content) => save((d) => {
    const rev = d.rev; // keep the current revision so the server accepts the change
    Object.keys(d).forEach((k) => delete d[k]);
    Object.assign(d, withDefaults(content, defaultContent), { rev });
  }, 'restore'), [save]);

  return <AdminContext.Provider value={{ ...state, user, save, restore, reload: load }}>{children}</AdminContext.Provider>;
}

export const useAdmin = () => useContext(AdminContext);
