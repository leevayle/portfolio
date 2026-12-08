import { createContext, useContext, useEffect, useState } from 'react';
import { api } from './api.js';
import { defaultContent } from '../data/defaultContent.js';
import { withDefaults } from './util.js';

const ContentContext = createContext({ content: defaultContent, loading: true });

// Loads the published site content once. If the backend is not available
// (plain `npm run dev`, or KV not set up yet) the built-in defaults are shown.
export function ContentProvider({ children }) {
  const [state, setState] = useState({ content: defaultContent, loading: true });

  useEffect(() => {
    let alive = true;
    api
      .publicContent()
      .then((res) => alive && setState({ content: withDefaults(res.content, defaultContent), loading: false }))
      .catch(() => alive && setState({ content: defaultContent, loading: false }));
    return () => {
      alive = false;
    };
  }, []);

  return <ContentContext.Provider value={state}>{children}</ContentContext.Provider>;
}

export const useContent = () => useContext(ContentContext);
