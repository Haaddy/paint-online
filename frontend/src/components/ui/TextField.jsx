import { forwardRef } from "react";
import { cn } from "../../lib/cn";

export const TextField = forwardRef(function TextField(
  { id, label, error, hint, className, inputClassName, ...inputProps },
  ref,
) {
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const describedBy = error ? errorId : hint ? hintId : undefined;

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-[13px] font-medium text-ink-soft">
        {label}
      </label>
      <input
        ref={ref}
        id={id}
        aria-invalid={error ? "true" : undefined}
        aria-describedby={describedBy}
        className={cn(
          "h-11 w-full rounded-[10px] border border-line bg-white px-3.5 text-[15px] text-ink outline-none transition placeholder:text-muted/60 disabled:opacity-60",
          "hover:border-ink/25 focus:border-brand focus:ring-4 focus:ring-brand/[0.12]",
          error && "border-danger hover:border-danger focus:border-danger focus:ring-danger/[0.12]",
          inputClassName,
        )}
        {...inputProps}
      />
      {error ? (
        <p id={errorId} role="alert" className="text-[13px] font-medium leading-snug text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={hintId} className="text-[13px] leading-snug text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
});
