import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Check,
  LoaderCircle,
  Redo2,
  Settings,
  TriangleAlert,
  Undo2,
  WifiOff,
} from "lucide-react";
import { NicknameModal } from "../components/NicknameModal";
import { StatusPage } from "../components/StatusPage";
import { Button, LinkButton } from "../components/ui/Button";
import { Spinner } from "../components/ui/Spinner";
import { UserName } from "../components/UserName";
import { useBoard } from "../hooks/useBoard";

const BoardCanvas = lazy(() => import("../components/BoardCanvas.jsx"));

function PresenceBadge({ count }) {
  if (!count) return null;

  return (
    <span
      role="status"
      aria-live="polite"
      aria-label={`${count} online`}
      className="inline-flex shrink-0 items-center gap-1.5 text-[13px] font-medium text-white/85"
    >
      <span
        className="h-2 w-2 rounded-full bg-[#5fe08f]"
        aria-hidden="true"
      />
      {count}
    </span>
  );
}

function SaveStatus({ state }) {
  if (state === "idle") return null;

  return (
    <span
      role="status"
      aria-live="polite"
      className="hidden items-center gap-1.5 text-[13px] text-white/85 sm:inline-flex"
    >
      {state === "saving" ? (
        <>
          <LoaderCircle
            size={15}
            strokeWidth={2.2}
            className="animate-spin motion-reduce:animate-none"
            aria-hidden="true"
          />
          Saving…
        </>
      ) : state === "error" ? (
        <span className="inline-flex items-center gap-1.5 text-[#ffc9bc]">
          <TriangleAlert size={15} strokeWidth={2.2} aria-hidden="true" />
          Not saved
        </span>
      ) : state === "offline" ? (
        <span className="inline-flex items-center gap-1.5 text-[#ffc9bc]">
          <WifiOff size={15} strokeWidth={2.2} aria-hidden="true" />
          Offline
        </span>
      ) : (
        <>
          <Check size={15} strokeWidth={2.4} aria-hidden="true" />
          Saved
        </>
      )}
    </span>
  );
}

export function BoardPage({ currentUser, rename }) {
  const { boardId } = useParams();
  const { board, status, reload } = useBoard(boardId);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [saveState, setSaveState] = useState("idle");
  const [onlineCount, setOnlineCount] = useState(0);
  const [historyError, setHistoryError] = useState("");
  const [history, setHistory] = useState({
    canUndo: false,
    undoTitle: null,
    canRedo: false,
    redoTitle: null,
  });
  const controlsRef = useRef(null);

  useEffect(() => {
    setSaveState("idle");
    setOnlineCount(0);
    setHistoryError("");
    setHistory({
      canUndo: false,
      undoTitle: null,
      canRedo: false,
      redoTitle: null,
    });
  }, [boardId]);

  useEffect(() => {
    document.title = board ? `${board.name} — paint-online` : "Board — paint-online";
  }, [board]);

  if (status === "loading") {
    return (
      <div className="app-canvas flex min-h-screen items-center justify-center">
        <Spinner size={26} className="text-white" />
        <span className="sr-only">Loading board…</span>
      </div>
    );
  }

  if (status === "missing") {
    return (
      <StatusPage
        title="Board not found"
        message="This sheet may have been removed, or the link is wrong."
        action={
          <LinkButton to="/" variant="light">
            Back to boards
          </LinkButton>
        }
      />
    );
  }

  if (status === "error") {
    return (
      <StatusPage
        title="Couldn't open this board"
        message="Something went wrong while loading it. Try again."
        action={
          <Button variant="light" onClick={reload}>
            Try again
          </Button>
        }
      />
    );
  }

  return (
    <div className="flex h-screen flex-col bg-paper">
      <header className="shrink-0 border-b border-white/10 bg-canvas-deep">
        <div className="mx-auto flex h-14 w-full max-w-[1200px] items-center justify-between gap-3 px-3 sm:px-8">
          <div className="flex min-w-0 items-center gap-1.5 sm:gap-3">
            <Link
              to="/"
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-[8px] px-2.5 text-[13px] font-medium text-white/70 outline-none transition hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <ArrowLeft size={16} strokeWidth={2} aria-hidden="true" />
              Boards
            </Link>
            <span className="h-4 w-px shrink-0 bg-white/15" aria-hidden="true" />
            <h1 className="truncate text-[14px] font-medium text-white sm:text-[15px]">
              {board.name}
            </h1>
          </div>

          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            <PresenceBadge count={onlineCount} />
            <SaveStatus state={saveState} />
            <div className="flex items-center gap-1">
              <Button
                variant="glassIcon"
                className="h-9 w-9"
                aria-label={
                  history.canUndo && history.undoTitle
                    ? `Undo: ${history.undoTitle}`
                    : "Undo"
                }
                title={
                  history.canUndo && history.undoTitle
                    ? `Undo: ${history.undoTitle}`
                    : "Undo"
                }
                disabled={!history.canUndo}
                onClick={() => controlsRef.current?.undo()}
              >
                <Undo2 size={17} strokeWidth={1.9} aria-hidden="true" />
              </Button>
              <Button
                variant="glassIcon"
                className="h-9 w-9"
                aria-label={
                  history.canRedo && history.redoTitle
                    ? `Redo: ${history.redoTitle}`
                    : "Redo"
                }
                title={
                  history.canRedo && history.redoTitle
                    ? `Redo: ${history.redoTitle}`
                    : "Redo"
                }
                disabled={!history.canRedo}
                onClick={() => controlsRef.current?.redo()}
              >
                <Redo2 size={17} strokeWidth={1.9} aria-hidden="true" />
              </Button>
            </div>
            <UserName user={currentUser} className="mr-1 sm:mr-1.5" />
            <Button
              variant="glassIcon"
              aria-label="Change name"
              title="Change name"
              onClick={() => setSettingsOpen(true)}
            >
              <Settings size={18} strokeWidth={1.8} aria-hidden="true" />
            </Button>
          </div>
        </div>
      </header>

      <main className="relative min-h-0 flex-1 bg-paper">
        {historyError && (
          <div role="alert" className="absolute left-1/2 top-3 z-50 flex -translate-x-1/2 items-center gap-3 rounded-lg bg-paper px-4 py-2 text-sm text-ink shadow-panel">
            <span>{historyError}</span>
            <button type="button" className="text-muted underline" onClick={() => setHistoryError("")}>Dismiss</button>
          </div>
        )}
        <Suspense
          fallback={
            <div className="flex h-full w-full items-center justify-center bg-paper">
              <Spinner size={24} className="text-brand" />
              <span className="sr-only">Loading canvas…</span>
            </div>
          }
        >
          <BoardCanvas
            boardId={boardId}
            userId={currentUser?.id}
            initialContent={board.content}
            onSyncState={setSaveState}
            onHistory={setHistory}
            onHistoryError={setHistoryError}
            onPresence={setOnlineCount}
            onControls={(controls) => {
              controlsRef.current = controls;
            }}
          />
        </Suspense>
      </main>

      <NicknameModal currentUser={currentUser} rename={rename} open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  );
}
