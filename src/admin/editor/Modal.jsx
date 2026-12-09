import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

// A centred dialog for the editor's small forms.
export default function Modal({ open, title, onClose, wide, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const d = ref.current;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} className={`modal${wide ? ' wide' : ''}`} aria-label={title} onCancel={(e) => { e.preventDefault(); onClose(); }}>
      {open && (
        <div className="modal-inner">
          <div className="row between">
            <h2>{title}</h2>
            <button type="button" className="icon-btn" aria-label="Close" onClick={onClose}><X size={18} aria-hidden="true" /></button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}
