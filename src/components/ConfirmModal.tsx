import { useEffect } from "react";

// A confirmation dialog in the app's own style, used instead of the browser's window.confirm.
export function ConfirmModal({
  eyebrow,
  title,
  message,
  confirmLabel,
  confirm,
  cancel,
}: {
  eyebrow: string;
  title: string;
  message: string;
  confirmLabel: string;
  confirm: () => void;
  cancel: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && cancel();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [cancel]);
  return (
    <div
      className="modal-backdrop"
      role="alertdialog"
      aria-modal="true"
      aria-label={title}
      onClick={cancel} // a click on the dark background cancels
    >
      <div className="portion-modal confirm-modal" onClick={(e) => e.stopPropagation()}>
        <p className="eyebrow">{eyebrow}</p>
        <h2>{title}</h2>
        <p className="confirm-message">{message}</p>
        <div className="portion-secondary confirm-actions">
          <button onClick={cancel} autoFocus>
            Cancel
          </button>
          <button className="remove" onClick={confirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
