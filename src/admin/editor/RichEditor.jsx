import { useEffect, useRef, useState } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import Link from '@tiptap/extension-link';
import TextStyle from '@tiptap/extension-text-style';
import Color from '@tiptap/extension-color';
import Highlight from '@tiptap/extension-highlight';
import TextAlign from '@tiptap/extension-text-align';
import Placeholder from '@tiptap/extension-placeholder';
import CharacterCount from '@tiptap/extension-character-count';
import { Markdown } from 'tiptap-markdown';
import {
  AlignCenter, AlignJustify, AlignLeft, AlignRight, Baseline, Bold, CodeXml, Film, Highlighter, ImagePlus, Italic,
  Link as LinkIcon, List, ListOrdered, Minus, Quote, Redo2, RemoveFormatting, SquareCode, Strikethrough, Underline as UnderlineIcon, Undo2,
} from 'lucide-react';
import { api } from '../../lib/api.js';
import { toHtml } from '../../lib/sanitize.js';
import { formatBytes } from '../../lib/util.js';
import { MediaPicker } from '../ui.jsx';
import Modal from './Modal.jsx';
import { Embed, SizedImage, Video, toEmbedUrl } from './extensions.js';

const SWATCHES = [
  ['#d9372b', 'Red'], ['#e8590c', 'Orange'], ['#d9a406', 'Gold'], ['#2f9e44', 'Green'],
  ['#0ca678', 'Teal'], ['#1c7ed6', 'Blue'], ['#7048e8', 'Purple'], ['#c2255c', 'Pink'], ['#868e96', 'Grey'],
];

function Btn({ label, icon: Icon, active, disabled, onClick }) {
  return (
    <button type="button" className="rte-btn" aria-label={label} title={label} aria-pressed={active ?? undefined} disabled={disabled}
      onMouseDown={(e) => e.preventDefault()} onClick={onClick}>
      <Icon size={18} aria-hidden="true" />
    </button>
  );
}

// A toolbar button that opens a small panel (colours).
function Menu({ label, icon: Icon, active, children }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => !ref.current?.contains(e.target) && setOpen(false);
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [open]);
  return (
    <div className="rte-menu" ref={ref} onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}>
      <button type="button" className="rte-btn" aria-label={label} title={label} aria-expanded={open} aria-pressed={active ?? undefined}
        onMouseDown={(e) => e.preventDefault()} onClick={() => setOpen((o) => !o)}>
        <Icon size={18} aria-hidden="true" />
      </button>
      {open && <div className="rte-panel">{children(() => setOpen(false))}</div>}
    </div>
  );
}

// Dialogs live inside the post's own form, so they use plain buttons instead of nested forms.
const onEnter = (fn) => (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    fn();
  }
};

// Adds an image or video after the current selection (never replacing something already there),
// and keeps an empty paragraph at the end so there is always somewhere to keep typing.
function insertBlock(editor, node) {
  const { to } = editor.state.selection;
  editor.chain().focus().insertContentAt(to, node).run();
  const last = editor.state.doc.lastChild;
  if (last && last.type.name !== 'paragraph') {
    editor.chain().insertContentAt(editor.state.doc.content.size, { type: 'paragraph' }).run();
  }
}

const Sep = () => <span className="rte-sep" role="separator" />;

export default function RichEditor({ value, onChange, onReady, invalid }) {
  const [linkOpen, setLinkOpen] = useState(false);
  const [picker, setPicker] = useState(false);
  const [imageDraft, setImageDraft] = useState(null); // { src, alt, size, editing }
  const [videoOpen, setVideoOpen] = useState(false);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: { levels: [2, 3, 4] } }),
      Underline,
      Link.configure({ openOnClick: false, autolink: true, HTMLAttributes: { rel: 'noopener noreferrer' } }),
      TextStyle,
      Color,
      Highlight,
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      SizedImage.configure({ inline: false }),
      Embed,
      Video,
      Placeholder.configure({ placeholder: 'Start writing your post. Use the toolbar to format text and add images or videos.' }),
      CharacterCount,
      // Typing markdown (**bold**, ## heading, - list) formats as you type; pasted markdown is converted.
      Markdown.configure({ html: true, transformPastedText: true, transformCopiedText: false, linkify: false }),
    ],
    content: toHtml(value),
    onCreate: ({ editor: e }) => onReady?.(e.getHTML()),
    onUpdate: ({ editor: e }) => onChange(e.getHTML()),
    editorProps: { attributes: { class: 'prose editor-content', role: 'textbox', 'aria-multiline': 'true', 'aria-label': 'Post body' } },
  });

  if (!editor) return <div className="rte" aria-busy="true"><p style={{ padding: 24 }}>Loading editor…</p></div>;

  const run = (fn) => () => fn(editor.chain().focus()).run();
  const heading = editor.isActive('heading', { level: 2 }) ? 'h2' : editor.isActive('heading', { level: 3 }) ? 'h3' : editor.isActive('heading', { level: 4 }) ? 'h4' : 'p';
  const words = editor.storage.characterCount.words();

  function openLink() {
    setLinkOpen(true);
  }
  function openImage() {
    if (editor.isActive('image')) {
      const a = editor.getAttributes('image');
      setImageDraft({ src: a.src, alt: a.alt || '', size: a.size || 'full', editing: true });
    } else setPicker(true);
  }

  return (
    <div className="rte" data-invalid={invalid}>
      <div className="rte-toolbar" role="toolbar" aria-label="Text formatting">
        <Btn label="Undo" icon={Undo2} disabled={!editor.can().undo()} onClick={run((c) => c.undo())} />
        <Btn label="Redo" icon={Redo2} disabled={!editor.can().redo()} onClick={run((c) => c.redo())} />
        <Sep />
        <select className="rte-select" aria-label="Text style" value={heading}
          onChange={(e) => {
            const v = e.target.value;
            const c = editor.chain().focus();
            (v === 'p' ? c.setParagraph() : c.setHeading({ level: Number(v.slice(1)) })).run();
          }}>
          <option value="p">Paragraph</option>
          <option value="h2">Heading</option>
          <option value="h3">Subheading</option>
          <option value="h4">Small heading</option>
        </select>
        <Sep />
        <Btn label="Bold" icon={Bold} active={editor.isActive('bold')} onClick={run((c) => c.toggleBold())} />
        <Btn label="Italic" icon={Italic} active={editor.isActive('italic')} onClick={run((c) => c.toggleItalic())} />
        <Btn label="Underline" icon={UnderlineIcon} active={editor.isActive('underline')} onClick={run((c) => c.toggleUnderline())} />
        <Btn label="Strikethrough" icon={Strikethrough} active={editor.isActive('strike')} onClick={run((c) => c.toggleStrike())} />
        <Btn label="Inline code" icon={CodeXml} active={editor.isActive('code')} onClick={run((c) => c.toggleCode())} />
        <Menu label="Text colour" icon={Baseline} active={Boolean(editor.getAttributes('textStyle').color)}>
          {(close) => (
            <>
              <p className="rte-hint">Mid-tone colours read well in both light and dark themes.</p>
              <div className="swatches">
                {SWATCHES.map(([hex, name]) => (
                  <button key={hex} type="button" className="swatch" style={{ background: hex }} aria-label={name} title={name}
                    onClick={() => { editor.chain().focus().setColor(hex).run(); close(); }} />
                ))}
              </div>
              <label className="rte-custom">Custom
                <input type="color" aria-label="Custom colour" onChange={(e) => editor.chain().focus().setColor(e.target.value).run()} />
              </label>
              <button type="button" className="btn-a ghost sm" onClick={() => { editor.chain().focus().unsetColor().run(); close(); }}>Default colour</button>
            </>
          )}
        </Menu>
        <Btn label="Highlight" icon={Highlighter} active={editor.isActive('highlight')} onClick={run((c) => c.toggleHighlight())} />
        <Btn label="Clear formatting" icon={RemoveFormatting} onClick={run((c) => c.unsetAllMarks().clearNodes())} />
        <Sep />
        <Btn label="Align left" icon={AlignLeft} active={editor.isActive({ textAlign: 'left' })} onClick={run((c) => c.setTextAlign('left'))} />
        <Btn label="Align centre" icon={AlignCenter} active={editor.isActive({ textAlign: 'center' })} onClick={run((c) => c.setTextAlign('center'))} />
        <Btn label="Align right" icon={AlignRight} active={editor.isActive({ textAlign: 'right' })} onClick={run((c) => c.setTextAlign('right'))} />
        <Btn label="Justify" icon={AlignJustify} active={editor.isActive({ textAlign: 'justify' })} onClick={run((c) => c.setTextAlign('justify'))} />
        <Sep />
        <Btn label="Bulleted list" icon={List} active={editor.isActive('bulletList')} onClick={run((c) => c.toggleBulletList())} />
        <Btn label="Numbered list" icon={ListOrdered} active={editor.isActive('orderedList')} onClick={run((c) => c.toggleOrderedList())} />
        <Btn label="Quote" icon={Quote} active={editor.isActive('blockquote')} onClick={run((c) => c.toggleBlockquote())} />
        <Btn label="Code block" icon={SquareCode} active={editor.isActive('codeBlock')} onClick={run((c) => c.toggleCodeBlock())} />
        <Btn label="Divider line" icon={Minus} onClick={run((c) => c.setHorizontalRule())} />
        <Sep />
        <Btn label="Link" icon={LinkIcon} active={editor.isActive('link')} onClick={openLink} />
        <Btn label={editor.isActive('image') ? 'Edit image' : 'Insert image'} icon={ImagePlus} active={editor.isActive('image')} onClick={openImage} />
        <Btn label="Insert video" icon={Film} onClick={() => setVideoOpen(true)} />
      </div>

      <EditorContent editor={editor} />

      <div className="rte-foot">
        <span>{words} {words === 1 ? 'word' : 'words'} · {Math.max(1, Math.round(words / 220))} min read</span>
        <details className="rte-tips">
          <summary>Markdown shortcuts</summary>
          <div className="rte-tips-body">
            <p>Type these and press Space (or the closing mark) to format as you write. Pasted markdown is converted too.</p>
            <dl>
              <dt><code>**bold**</code></dt><dd>Bold</dd>
              <dt><code>*italic*</code> or <code>_italic_</code></dt><dd>Italic</dd>
              <dt><code>~~strike~~</code></dt><dd>Strikethrough</dd>
              <dt><code>==mark==</code></dt><dd>Highlight</dd>
              <dt><code>`code`</code></dt><dd>Inline code</dd>
              <dt><code>## </code> <code>### </code> <code>#### </code></dt><dd>Headings. The post title is already the main heading.</dd>
              <dt><code>- </code> or <code>* </code></dt><dd>Bulleted list</dd>
              <dt><code>1. </code></dt><dd>Numbered list</dd>
              <dt><code>&gt; </code></dt><dd>Quote</dd>
              <dt><code>```</code></dt><dd>Code block</dd>
              <dt><code>---</code></dt><dd>Divider line</dd>
            </dl>
            <p>Shortcuts: Ctrl B bold, Ctrl I italic, Ctrl U underline, Ctrl Z undo.</p>
          </div>
        </details>
      </div>

      <LinkDialog open={linkOpen} editor={editor} onClose={() => setLinkOpen(false)} />

      <MediaPicker open={picker} onClose={() => setPicker(false)} onPick={(url) => { setPicker(false); setImageDraft({ src: url, alt: '', size: 'full', editing: false }); }} />
      <ImageDialog draft={imageDraft} onClose={() => setImageDraft(null)}
        onSubmit={(d) => {
          const attrs = { src: d.src, alt: d.alt, size: d.size };
          if (d.editing) editor.chain().focus().updateAttributes('image', attrs).run();
          else insertBlock(editor, { type: 'image', attrs });
          setImageDraft(null);
        }} />
      <VideoDialog open={videoOpen} onClose={() => setVideoOpen(false)}
        onInsert={(node) => { insertBlock(editor, node); setVideoOpen(false); }} />
    </div>
  );
}

/* ---------- Link ---------- */
function LinkDialog({ open, editor, onClose }) {
  const [url, setUrl] = useState('');
  const [blank, setBlank] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!open) return;
    const a = editor.getAttributes('link');
    setUrl(a.href || '');
    setBlank(a.target ? a.target === '_blank' : true);
    setError('');
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  function submit() {
    let href = url.trim();
    if (!href) return setError('Paste the address the text should link to.');
    if (!/^(https?:\/\/|mailto:|tel:|\/|#)/i.test(href)) href = `https://${href}`;
    editor.chain().focus().extendMarkRange('link').setLink({ href, target: blank ? '_blank' : null }).run();
    onClose();
  }
  return (
    <Modal open={open} title="Add a link" onClose={onClose}>
      <div className="stack-form">
        <div className="field" data-invalid={Boolean(error)}>
          <label htmlFor="link-url">Address</label>
          <input id="link-url" className="input" autoFocus placeholder="https://" value={url} onChange={(e) => { setUrl(e.target.value); setError(''); }} onKeyDown={onEnter(submit)} aria-invalid={Boolean(error)} />
          {error && <p className="field-error" role="alert">{error}</p>}
        </div>
        <label className="check"><input type="checkbox" checked={blank} onChange={(e) => setBlank(e.target.checked)} /> Open in a new tab</label>
        <div className="row end">
          {editor.isActive('link') && (
            <button type="button" className="btn-a ghost danger" onClick={() => { editor.chain().focus().extendMarkRange('link').unsetLink().run(); onClose(); }}>Remove link</button>
          )}
          <button type="button" className="btn-a secondary" onClick={onClose}>Cancel</button>
          <button type="button" className="btn-a primary" onClick={submit}>Save link</button>
        </div>
      </div>
    </Modal>
  );
}

/* ---------- Image details ---------- */
function ImageDialog({ draft, onClose, onSubmit }) {
  const [d, setD] = useState(draft);
  useEffect(() => setD(draft), [draft]);
  return (
    <Modal open={Boolean(draft)} title={draft?.editing ? 'Edit image' : 'Insert image'} onClose={onClose}>
      {d && (
        <div className="stack-form">
          <img className="dialog-preview" src={d.src} alt="" />
          <div className="field">
            <label htmlFor="img-alt">Description <span className="hint">(recommended)</span></label>
            <input id="img-alt" className="input" autoFocus value={d.alt} onChange={(e) => setD({ ...d, alt: e.target.value })} onKeyDown={onEnter(() => onSubmit(d))} />
            <p className="field-hint">Read aloud by screen readers and shown if the image can't load.</p>
          </div>
          <div className="field">
            <label htmlFor="img-size">Size in the post</label>
            <select id="img-size" className="select" value={d.size} onChange={(e) => setD({ ...d, size: e.target.value })}>
              <option value="full">Full width</option>
              <option value="medium">Medium</option>
              <option value="small">Small</option>
            </select>
          </div>
          <div className="row end">
            <button type="button" className="btn-a secondary" onClick={onClose}>Cancel</button>
            <button type="button" className="btn-a primary" onClick={() => onSubmit(d)}>{d.editing ? 'Update image' : 'Insert image'}</button>
          </div>
        </div>
      )}
    </Modal>
  );
}

/* ---------- Video ---------- */
function VideoDialog({ open, onClose, onInsert }) {
  const [mode, setMode] = useState('embed');
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const input = useRef(null);
  useEffect(() => {
    if (open) { setMode('embed'); setUrl(''); setError(''); setBusy(false); }
  }, [open]);

  function embed() {
    const src = toEmbedUrl(url);
    if (!src) return setError('Paste a YouTube or Vimeo link, for example https://youtu.be/…');
    onInsert({ type: 'embed', attrs: { src } });
  }
  async function upload(file) {
    setError('');
    if (!/^video\/(mp4|webm)$/.test(file.type)) return setError('Choose an MP4 or WebM video.');
    if (file.size > 20 * 1024 * 1024) return setError(`That video is ${formatBytes(file.size)}. Over 20 MB, upload it to YouTube or Vimeo and use “Embed a link”.`);
    setBusy(true);
    try {
      const { video } = await api.uploadVideo(file);
      onInsert({ type: 'video', attrs: { src: video.url } });
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <Modal open={open} title="Insert video" onClose={onClose}>
      <div className="seg" role="group" aria-label="Video source">
        <button type="button" aria-pressed={mode === 'embed'} onClick={() => { setMode('embed'); setError(''); }}>Embed a link</button>
        <button type="button" aria-pressed={mode === 'upload'} onClick={() => { setMode('upload'); setError(''); }}>Upload a video</button>
      </div>
      {mode === 'embed' ? (
        <div className="stack-form">
          <div className="field" data-invalid={Boolean(error)}>
            <label htmlFor="vid-url">YouTube or Vimeo link</label>
            <input id="vid-url" className="input" autoFocus placeholder="https://www.youtube.com/watch?v=…" value={url} onChange={(e) => { setUrl(e.target.value); setError(''); }} onKeyDown={onEnter(embed)} aria-invalid={Boolean(error)} />
            <p className="field-hint">Best for long or large videos. They play in a player that fits any screen.</p>
            {error && <p className="field-error" role="alert">{error}</p>}
          </div>
          <div className="row end">
            <button type="button" className="btn-a secondary" onClick={onClose}>Cancel</button>
            <button type="button" className="btn-a primary" onClick={embed}>Insert video</button>
          </div>
        </div>
      ) : (
        <div className="stack-form">
          <p>Upload a short clip (MP4 or WebM, up to 20 MB). For anything longer, embed a YouTube or Vimeo link.</p>
          {error && <p className="field-error" role="alert">{error}</p>}
          <div className="row end">
            <button type="button" className="btn-a secondary" onClick={onClose}>Cancel</button>
            <button type="button" className="btn-a primary" disabled={busy} onClick={() => input.current.click()}>{busy ? 'Uploading…' : 'Choose video file'}</button>
          </div>
          <input ref={input} type="file" accept="video/mp4,video/webm" hidden onChange={(e) => { const f = e.target.files[0]; e.target.value = ''; if (f) upload(f); }} />
        </div>
      )}
    </Modal>
  );
}
