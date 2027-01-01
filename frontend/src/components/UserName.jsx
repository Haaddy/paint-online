import { cn } from "../lib/cn";

export function UserName({ user, className }) {
  if (!user) return null;

  return (
    <span
      title={user.nickname}
      className={cn(
        "max-w-[100px] truncate text-sm font-medium leading-none text-white/90 sm:max-w-[160px]",
        className,
      )}
    >
      {user.nickname}
    </span>
  );
}
