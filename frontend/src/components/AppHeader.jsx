import { Link } from "react-router-dom";
import { BrandWordmark } from "./Brand";
import { UserControls } from "./UserControls";

export function AppHeader({ user, onOpenSettings, onNewBoard }) {
  return (
    <header className="border-b border-white/10">
      <div className="mx-auto flex h-16 w-full max-w-[1200px] items-center justify-between gap-2 px-5 sm:px-8">
        <Link
          to="/"
          aria-label="paint-online home"
          className="flex items-center rounded-[8px] p-1 outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
        >
          <BrandWordmark className="text-[16px] sm:text-[17px]" />
        </Link>
        <UserControls
          user={user}
          onOpenSettings={onOpenSettings}
          onNewBoard={onNewBoard}
        />
      </div>
    </header>
  );
}
