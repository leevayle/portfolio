import { createContext, useContext, useEffect, useState } from 'react';
import { api } from './api.js';
import { defaultContent } from '../data/defaultContent.js';
import { withDefaults } from './util.js';

const ContentContext = createContext({ content: defaultContent, loading: true });

// The server puts the site's content inside the page it sends, so no extra request is needed to show it.
let embedded;
function readEmbedded() {
  if (embedded !== undefined) return embedded;
  try {
    const el = document.getElementById('lv-data');
    embedded = el ? JSON.parse(el.textContent) : null;
  } catch {
    embedded = null;
  }
  return embedded;
}
export const embeddedPost = () => readEmbedded()?.post || null;

// Loads the published site content once. If the backend is not available
// (plain `npm run dev`, or KV not set up yet) the built-in defaults are shown.
export function ContentProvider({ children }) {
  const first = readEmbedded()?.content;
  const [state, setState] = useState(first ? { content: withDefaults(first, defaultContent), loading: false } : { content: defaultContent, loading: true });

  useEffect(() => {
    if (first) return undefined; // already have it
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
