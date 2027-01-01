import { Plus, Settings } from "lucide-react";
import { Button } from "./ui/Button";
import { UserName } from "./UserName";

export function UserControls({ user, onOpenSettings, onNewBoard }) {
  return (
    <div className="flex items-center gap-1.5 sm:gap-2">
      <UserName user={user} className="mr-1 sm:mr-1.5" />
      <Button
        variant="glassIcon"
        aria-label="Change name"
        title="Change name"
        onClick={onOpenSettings}
      >
        <Settings size={18} strokeWidth={1.8} aria-hidden="true" />
      </Button>
      {onNewBoard ? (
        <Button
          variant="paperIcon"
          aria-label="New board"
          title="New board"
          onClick={onNewBoard}
        >
          <Plus size={20} strokeWidth={2.2} aria-hidden="true" />
        </Button>
      ) : null}
    </div>
  );
}
