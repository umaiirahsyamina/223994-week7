import { useEffect, useRef } from "react";

/**
 * Accessible confirm dialog built on the native <dialog> element
 * (focus is trapped and Escape closes it).
 */
export default function ConfirmDialog({ open, title, message, confirmLabel = "Confirm", busyLabel, danger,
  busy, onConfirm, onCancel }) {
  const ref = useRef(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const cancel = () => { if (!busy) onCancel(); };

  return (
    <dialog ref={ref} className="dialog" aria-labelledby="dialog-title"
      onCancel={e => { e.preventDefault(); cancel(); }}
      onClick={e => { if (e.target === ref.current) cancel(); }}>
      <div className="dialog-body">
        <h2 id="dialog-title">{title}</h2>
        <p>{message}</p>
        <div className="dialog-actions">
          <button type="button" className="btn btn-ghost" onClick={cancel} disabled={busy}>Cancel</button>
          <button type="button" className={`btn ${danger ? "btn-danger" : "btn-primary"}`} onClick={onConfirm}
            disabled={busy} aria-busy={busy}>
            {busy ? <><span className="spinner" /> {busyLabel ?? confirmLabel}</> : confirmLabel}
          </button>
        </div>
      </div>
    </dialog>
  );
}
