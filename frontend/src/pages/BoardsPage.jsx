import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { RefreshCw } from "lucide-react";
import { AppHeader } from "../components/AppHeader";
import { BoardCard } from "../components/BoardCard";
import { BoardsSkeleton } from "../components/BoardsSkeleton";
import { CreateBoardModal } from "../components/CreateBoardModal";
import { EmptyBoards } from "../components/EmptyBoards";
import { ErrorNotice } from "../components/ErrorNotice";
import { NicknameModal } from "../components/NicknameModal";
import { Button } from "../components/ui/Button";
import { useBoards } from "../hooks/useBoards";

export function BoardsPage({ currentUser, rename }) {
  const navigate = useNavigate();

  const { boards, status, loadBoards, refreshBoards, isRefreshing } = useBoards(currentUser);
  const [createOpen, setCreateOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    document.title = "Your boards — paint-online";
  }, []);

  function handleCreated(board) {
    setCreateOpen(false);
    navigate(`/board/${board.id}`);
  }

  return (
    <div className="app-canvas min-h-screen">
      <AppHeader
        user={currentUser}
        onOpenSettings={() => setSettingsOpen(true)}
        onNewBoard={() => setCreateOpen(true)}
      />

      <main className="mx-auto w-full max-w-[1200px] px-5 pb-24 pt-10 sm:px-8 sm:pt-14">
        <section aria-labelledby="boards-heading" aria-busy={status === "loading" || isRefreshing}>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-xl">
              <h1
                id="boards-heading"
                className="font-display text-[26px] font-semibold leading-[1.15] tracking-[-0.025em] text-white sm:text-[32px]"
              >
                Your boards
              </h1>
              <p className="mt-2.5 text-sm leading-relaxed text-white/60 sm:text-[15px]">
                Shared sheets for drawing together. Open one or start a new one.
              </p>
            </div>
            <Button
              variant="paper"
              size="sm"
              className="mt-1"
              aria-label="Refresh boards"
              disabled={isRefreshing || status === "loading"}
              onClick={refreshBoards}
            >
              <RefreshCw
                size={15}
                strokeWidth={2}
                className={isRefreshing ? "animate-spin motion-reduce:animate-none" : undefined}
                aria-hidden="true"
              />
              Refresh
            </Button>
          </div>

          <div className="mt-8 sm:mt-10">
            {status === "loading" ? (
              <BoardsSkeleton />
            ) : status === "error" ? (
              <ErrorNotice onRetry={loadBoards} />
            ) : boards.length === 0 ? (
              <EmptyBoards onCreate={() => setCreateOpen(true)} />
            ) : (
              <ul className="grid grid-cols-1 gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {boards.map((board) => (
                  <BoardCard key={board.id} board={board} />
                ))}
              </ul>
            )}
          </div>
        </section>
      </main>

      <CreateBoardModal
        currentUser={currentUser}
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={handleCreated}
      />
      <NicknameModal currentUser={currentUser} rename={rename} open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  );
}
