import { useEffect, useMemo, useRef } from "react";
import { Excalidraw, restore } from "@excalidraw/excalidraw";
import "@excalidraw/excalidraw/index.css";
import { useBoardSocket } from "../hooks/useBoardSocket";
import { useCanvasSync } from "../hooks/useCanvasSync";
import { useBoardHistory } from "../hooks/useBoardHistory";

const UI_OPTIONS = { tools: { image: false } };

export default function BoardCanvas({
  boardId,
  userId,
  initialContent,
  onSyncState,
  onHistory,
  onHistoryError,
  onControls,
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
    };
  }, [sync.onJoined, sync.onUpdate, sync.onSaved, sync.onError,
    sync.onDisconnect, sync.beforeDisconnect, onHistory]);

  useBoardHistory({
    boardId,
    socketRef,
    joinedRef,
    prepareHistory: sync.prepareHistory,
    applyHistoryTransition: sync.applyHistoryTransition,
    noteRevision: sync.noteRevision,
    onHistory,
    onHistoryError,
    onControls,
  });

  return (
    <div className="h-full w-full" onPointerDownCapture={sync.handlePointerDown}>
      <Excalidraw
        initialData={initialData}
        theme="light"
        langCode="en"
        UIOptions={UI_OPTIONS}
        excalidrawAPI={sync.handleApi}
        onChange={sync.handleChange}
      />
    </div>
  );
}
