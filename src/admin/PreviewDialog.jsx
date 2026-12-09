import { useCallback, useEffect, useRef, useState } from 'react';
import { Monitor, Smartphone, X } from 'lucide-react';
import { useTheme } from '../lib/theme.jsx';

const SIZES = { desktop: { w: 1280 }, mobile: { w: 390, h: 800 } };

// A pop-up window that shows the post the way visitors will see it, on a computer or a phone.
// It loads the real site page inside a frame, so fonts, spacing and breakpoints are the real thing.
export default function PreviewDialog({ open, post, onClose }) {
  const dialog = useRef(null);
  const frame = useRef(null);
  const stage = useRef(null);
  const ready = useRef(false);
  const { theme: siteTheme } = useTheme();
  const [mode, setMode] = useState('desktop');
  const [theme, setTheme] = useState(siteTheme);
  const [box, setBox] = useState({ w: 1000, h: 600 });
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const d = dialog.current;
    if (open && !d.open) { d.showModal(); setTheme(siteTheme); setLoaded(false); ready.current = false; }
    if (!open && d.open) d.close();
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const send = useCallback(() => {
    if (!ready.current) return;
    frame.current?.contentWindow?.postMessage({ type: 'preview', post, theme }, location.origin);
  }, [post, theme]);

  // The frame tells us when it can receive the post.
  useEffect(() => {
    if (!open) return undefined;
    const onMessage = (e) => {
      if (e.origin !== location.origin || e.source !== frame.current?.contentWindow) return;
      if (e.data?.type === 'preview-ready') { ready.current = true; setLoaded(true); send(); }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [open, send]);

  useEffect(send, [send]); // keep the frame in step with edits and theme changes

  useEffect(() => {
    if (!open || !stage.current) return undefined;
    const ro = new ResizeObserver(([e]) => setBox({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(stage.current);
    return () => ro.disconnect();
  }, [open]);

  const size = SIZES[mode];
  // The phone has a 10px border on every side, so leave room for it and some breathing space.
  const scale = mode === 'desktop' ? Math.min(1, box.w / size.w) : Math.min(1, (box.h - 40) / (size.h + 20), (box.w - 40) / (size.w + 20));
  const logicalH = mode === 'desktop' ? box.h / scale : size.h;
  const width = size.w * scale;
  const height = logicalH * scale;

  return (
    <dialog ref={dialog} className="preview" aria-label="Post preview" onCancel={(e) => { e.preventDefault(); onClose(); }}>
      {open && (
        <div className="preview-inner">
          <header className="preview-head">
            <h2>Preview</h2>
            <div className="seg" role="group" aria-label="Device">
              <button type="button" aria-pressed={mode === 'desktop'} onClick={() => setMode('desktop')}><Monitor size={16} aria-hidden="true" /> Desktop</button>
              <button type="button" aria-pressed={mode === 'mobile'} onClick={() => setMode('mobile')}><Smartphone size={16} aria-hidden="true" /> Mobile</button>
            </div>
            <div className="seg" role="group" aria-label="Theme">
              <button type="button" aria-pressed={theme === 'light'} onClick={() => setTheme('light')}>Light</button>
              <button type="button" aria-pressed={theme === 'dark'} onClick={() => setTheme('dark')}>Dark</button>
            </div>
            <button type="button" className="btn-a secondary" onClick={onClose}><X size={16} aria-hidden="true" /> Close preview</button>
          </header>
          <div className="preview-stage" ref={stage} data-mode={mode}>
            {!loaded && <p className="preview-loading" role="status">Loading preview…</p>}
            <div className="preview-device" data-mode={mode} style={{ width, height }}>
              <iframe
                ref={frame}
                title={`Post preview on ${mode}`}
                src="/preview/post"
                style={{ width: size.w, height: logicalH, transform: `scale(${scale})` }}
              />
            </div>
          </div>
          <p className="preview-note">This is how the post looks to visitors once it is published. Nothing here is saved or live.</p>
        </div>
      )}
    </dialog>
  );
}
