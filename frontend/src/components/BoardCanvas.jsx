import { useCallback, useEffect, useMemo, useRef } from "react";
import { Excalidraw, restore } from "@excalidraw/excalidraw";
import "@excalidraw/excalidraw/index.css";
import { useBoardSocket } from "../hooks/useBoardSocket";
import { useCanvasSync } from "../hooks/useCanvasSync";
import { useBoardHistory } from "../hooks/useBoardHistory";

const UI_OPTIONS = { tools: { image: false, text: false } };

function isInteractiveTarget(target) {
  return (
    target instanceof HTMLElement &&
    Boolean(target.closest("button, a, input, textarea, select, [contenteditable='true']"))
  );
}

export default function BoardCanvas({
  boardId,
  userId,
  initialContent,
  onSyncState,
  onHistory,
  onHistoryError,
  onControls,
  onPresence,
}) {
  const initialData = useMemo(() => {
    const restored = restore(initialContent ?? null, { viewBackgroundColor: "#ffffff" }, null);
    return {
      elements: restored.elements,
      appState: restored.appState,
      files: restored.files,
    };
  }, [initialContent]);

  const handlersRef = useRef(null);
  const { socketRef, joinedRef } = useBoardSocket({ boardId, userId, handlersRef });
  const sync = useCanvasSync({ boardId, initialData, socketRef, joinedRef, onSyncState });

  useEffect(() => {
    handlersRef.current = {
      onJoined: sync.onJoined,
      onUpdate: sync.onUpdate,
      onSaved: sync.onSaved,
      onError: sync.onError,
      onDisconnect: sync.onDisconnect,
      beforeDisconnect: sync.beforeDisconnect,
      onHistory,
      onPresence,
    };
  }, [sync.onJoined, sync.onUpdate, sync.onSaved, sync.onError,
    sync.onDisconnect, sync.beforeDisconnect, onHistory, onPresence]);

  useBoardHistory({
    boardId,
    socketRef,
    joinedRef,
    prepareHistory: sync.prepareHistory,
    finishHistory: sync.finishHistory,
    applyHistoryTransition: sync.applyHistoryTransition,
    noteRevision: sync.noteRevision,
    onHistory,
    onHistoryError,
    onControls,
  });

  const blockTextDoubleClick = useCallback((event) => {
    if (isInteractiveTarget(event.target)) return;
    event.preventDefault();
    event.stopPropagation();
  }, []);

  const blockTextKeyDown = useCallback((event) => {
    if (event.key !== "Enter" || event.ctrlKey || event.metaKey || event.altKey) return;
    if (isInteractiveTarget(event.target)) return;
    event.preventDefault();
    event.stopPropagation();
  }, []);

  const blockTextPaste = useCallback((data) => {
    if (data?.elements) return undefined;
    return false;
  }, []);

  return (
    <div
      className="h-full w-full"
      onPointerDownCapture={sync.handlePointerDown}
      onDoubleClickCapture={blockTextDoubleClick}
      onKeyDownCapture={blockTextKeyDown}
    >
      <Excalidraw
        initialData={initialData}
        theme="light"
        langCode="en"
        UIOptions={UI_OPTIONS}
        onPaste={blockTextPaste}
        excalidrawAPI={sync.handleApi}
        onChange={sync.handleChange}
      />
    </div>
  );
}
