import { Link } from "react-router-dom";
import { cn } from "../../lib/cn";

const BASE =
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-[10px] font-sans text-sm font-semibold leading-none transition duration-150 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-45 motion-reduce:transition-none";

const VARIANTS = {
  primary:
    "bg-ink text-paper hover:bg-ink-soft focus-visible:outline-brand",
  light:
    "bg-paper text-ink hover:bg-white/90 focus-visible:outline-white",
  ghost:
    "bg-transparent text-ink-soft hover:bg-ink/[0.06] focus-visible:outline-brand",
  glassIcon:
    "h-10 w-10 border border-white/15 p-0 text-white/85 hover:border-white/30 hover:bg-white/10 hover:text-white focus-visible:outline-white",
  paperIcon:
    "h-10 w-10 bg-paper p-0 text-ink hover:bg-white focus-visible:outline-white",
  paper:
    "border border-line bg-white text-ink hover:border-ink/25 focus-visible:outline-brand",
};

const SIZES = {
  sm: "h-9 px-3.5 text-[13px]",
  md: "h-10 px-4",
  lg: "h-11 px-5 text-[15px]",
  icon: "h-10 w-10 p-0",
};

function buttonClassName({ variant, size, className }) {
  const isIconOnly = size === "icon" || variant === "glassIcon" || variant === "paperIcon";
  return cn(
    BASE,
    VARIANTS[variant],
    isIconOnly ? SIZES.icon : SIZES[size],
    className,
  );
}

export function Button({
  variant = "primary",
  size = "md",
  type = "button",
  className,
  children,
  ...props
}) {
  return (
    <button
      type={type}
      className={buttonClassName({ variant, size, className })}
      {...props}
    >
      {children}
    </button>
  );
}

export function LinkButton({
  variant = "primary",
  size = "md",
  className,
  children,
  ...props
}) {
  return (
    <Link className={buttonClassName({ variant, size, className })} {...props}>
      {children}
    </Link>
  );
}
