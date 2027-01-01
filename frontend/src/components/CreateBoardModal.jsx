import { useEffect, useState } from "react";
import { X } from "lucide-react";
import boardsAPI from "../api/boardsAPI";
import { Button } from "./ui/Button";
import { Modal } from "./ui/Modal";
import { Spinner } from "./ui/Spinner";
import { TextField } from "./ui/TextField";

export function CreateBoardModal({ open, onClose, onCreated, currentUser }) {
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName("");
    setError("");
    setIsSubmitting(false);
  }, [open]);

  async function handleSubmit(event) {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError("Enter a board name.");
      return;
    }

    setIsSubmitting(true);
    setError("");
    try {
      const board = await boardsAPI.create(trimmed, currentUser?.id);
      onCreated(board);
    } catch (createError) {
      setError(
        createError instanceof Error
          ? createError.message
          : "Couldn't create the board. Try again.",
      );
      setIsSubmitting(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} labelledBy="create-board-title">
      <form onSubmit={handleSubmit} noValidate>
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="create-board-title"
              className="text-[19px] font-semibold leading-tight tracking-[-0.01em] text-ink"
            >
              New board
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-muted">
              Give your sheet a name to get started.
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
            id="create-board-name"
            label="Board name"
            placeholder="e.g. Kitchen layout"
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              if (error) setError("");
            }}
            maxLength={100}
            autoComplete="off"
            data-autofocus
            error={error}
            disabled={isSubmitting}
          />
        </div>

        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="ghost" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? <Spinner size={15} /> : null}
            {isSubmitting ? "Creating…" : "Create board"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
