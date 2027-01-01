import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { Button } from "./ui/Button";
import { Modal } from "./ui/Modal";
import { Spinner } from "./ui/Spinner";
import { TextField } from "./ui/TextField";

export function NicknameModal({ open, onClose, currentUser, rename }) {
  const [nickname, setNickname] = useState(currentUser?.nickname ?? "");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setNickname(currentUser?.nickname ?? "");
    setError("");
    setIsSubmitting(false);
  }, [open, currentUser?.nickname]);

  const trimmed = nickname.trim();
  const unchanged = trimmed === (currentUser?.nickname ?? "");

  async function handleSubmit(event) {
    event.preventDefault();
    if (!trimmed) {
      setError("Enter a nickname.");
      return;
    }
    if (unchanged) {
      onClose();
      return;
    }

    setIsSubmitting(true);
    setError("");
    try {
      await rename(trimmed);
      onClose();
    } catch (submitError) {
      setError(
        submitError instanceof Error ? submitError.message : "Couldn't save your name. Try again.",
      );
      setIsSubmitting(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} labelledBy="nickname-modal-title">
      <form onSubmit={handleSubmit} noValidate>
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="nickname-modal-title"
              className="text-[19px] font-semibold leading-tight tracking-[-0.01em] text-ink"
            >
              Your name
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-muted">
              This is how you appear on every board.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="-mr-1.5 -mt-1.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] text-muted outline-none transition hover:bg-ink/[0.06] hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            <X size={18} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        <div className="mt-5">
          <TextField
            id="nickname-modal-input"
            label="Nickname"
            value={nickname}
            onChange={(event) => {
              setNickname(event.target.value);
              if (error) setError("");
            }}
            maxLength={50}
            autoComplete="nickname"
            spellCheck="false"
            data-autofocus
            error={error}
            disabled={isSubmitting}
          />
        </div>

        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="ghost" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" disabled={isSubmitting || unchanged}>
            {isSubmitting ? <Spinner size={15} /> : null}
            {isSubmitting ? "Saving…" : "Save name"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
