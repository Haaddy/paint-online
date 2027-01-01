import { useEffect, useRef } from "react";

export function Modal({ open, onClose, labelledBy, children }) {
  const dialogRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      if (!dialog.open) dialog.showModal();
      const target = dialog.querySelector("[data-autofocus]");
      if (target instanceof HTMLElement) target.focus();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      className="modal-dialog"
      aria-labelledby={labelledBy}
      onClose={() => {
        if (open) onClose();
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current) onClose();
      }}
    >
      {open ? (
        <div className="modal-panel relative bg-paper p-6 text-ink shadow-dialog">
          {children}
        </div>
      ) : null}
    </dialog>
  );
}
