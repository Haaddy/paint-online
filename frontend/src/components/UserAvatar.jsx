import { cn } from "../lib/cn";
import { getInitial, pickAvatarTone } from "../lib/format";

const SIZES = {
  xs: "h-5 w-5 text-[9px]",
  sm: "h-7 w-7 text-[11px]",
  md: "h-8 w-8 text-[13px]",
  lg: "h-10 w-10 text-[15px]",
};

export function UserAvatar({ user, size = "md", className }) {
  const nickname = user?.nickname ?? "";
  const tone = pickAvatarTone(nickname);

  return (
    <span
      className={cn(
        "inline-flex shrink-0 select-none items-center justify-center rounded-full font-sans font-bold leading-none",
        SIZES[size],
        className,
      )}
      style={{ backgroundColor: tone.background, color: tone.color }}
      aria-hidden="true"
    >
      {getInitial(nickname)}
    </span>
  );
}
