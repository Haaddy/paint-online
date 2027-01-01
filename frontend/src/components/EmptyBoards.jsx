import { Plus } from "lucide-react";
import { Button } from "./ui/Button";

export function EmptyBoards({ onCreate }) {
  return (
    <section className="py-20 text-center sm:py-28" aria-labelledby="empty-boards-title">
      <h2
        id="empty-boards-title"
        className="font-display text-[22px] font-semibold leading-tight tracking-[-0.02em] text-white"
      >
        No boards yet
      </h2>
      <p className="mx-auto mt-2.5 max-w-[34ch] text-[15px] leading-relaxed text-white/60">
        Start a sheet and leave your first mark.
      </p>
      <Button variant="light" size="lg" className="mt-6" onClick={onCreate}>
        <Plus size={18} strokeWidth={2.2} aria-hidden="true" />
        Create a board
      </Button>
    </section>
  );
}
