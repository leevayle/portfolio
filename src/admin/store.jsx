import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { api } from '../lib/api.js';
import { defaultContent } from '../data/defaultContent.js';
import { withDefaults } from '../lib/util.js';

const AdminContext = createContext(null);

// Holds the full content document. Every change goes through save(), which sends
// the whole document to the server and queues saves so they never overlap.
export function AdminProvider({ onSignedOut, children }) {
  const [state, setState] = useState({ status: 'loading', doc: null, error: null });
  const docRef = useRef(null);
  const queue = useRef(Promise.resolve());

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
    (mutate) => {
      const run = async () => {
        const next = structuredClone(docRef.current);
        mutate(next);
        try {
          const { content } = await api.saveContent(next);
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

  return <AdminContext.Provider value={{ ...state, save, reload: load }}>{children}</AdminContext.Provider>;
}

export const useAdmin = () => useContext(AdminContext);
