import { RotateCw } from "lucide-react";
import { Button } from "./ui/Button";

export function ErrorNotice({ onRetry }) {
  return (
    <section className="py-20 text-center sm:py-28" aria-labelledby="boards-error-title">
      <h2
        id="boards-error-title"
        className="font-display text-[22px] font-semibold leading-tight tracking-[-0.02em] text-white"
      >
        Couldn&apos;t load your boards
      </h2>
      <p className="mx-auto mt-2.5 max-w-[36ch] text-[15px] leading-relaxed text-white/60">
        Something went wrong while reading them. Try again.
      </p>
      <Button variant="light" className="mt-6" onClick={onRetry}>
        <RotateCw size={15} strokeWidth={2.2} aria-hidden="true" />
        Try again
      </Button>
    </section>
  );
}
