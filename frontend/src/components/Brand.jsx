import { cn } from "../lib/cn";

export function BrandWordmark({ className }) {
  return (
    <span
      className={cn(
        "font-display text-[17px] font-semibold lowercase leading-none tracking-[-0.03em] text-white",
        className,
      )}
    >
      paint-online
    </span>
  );
}
