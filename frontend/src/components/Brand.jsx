import { cn } from "../lib/cn";

export function BrandMark({ className }) {
  return (
    <span
      className={cn(
        "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-paper",
        className,
      )}
      aria-hidden="true"
    >
      <svg viewBox="0 0 32 32" className="h-[72%] w-[72%]">
        <path
          d="M9 11h14M9 16h14M9 21h14M12 7v18M17 7v18M22 7v18"
          stroke="#17131f"
          strokeWidth="1.8"
          strokeLinecap="round"
          fill="none"
        />
        <circle cx="17" cy="16" r="3.6" fill="#f0562f" />
      </svg>
    </span>
  );
}

export function BrandWordmark({ className }) {
  return (
    <span
      className={cn(
        "font-display text-[17px] font-semibold lowercase leading-none tracking-[-0.03em] text-white",
        className,
      )}
    >
      kletka
    </span>
  );
}

export function BrandLockup({ className, wordmarkClassName }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <BrandMark />
      <BrandWordmark className={wordmarkClassName} />
    </span>
  );
}
