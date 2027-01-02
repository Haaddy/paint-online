import { useCallback, useEffect, useMemo, useRef } from "react";
import { Excalidraw, restore } from "@excalidraw/excalidraw";
import "@excalidraw/excalidraw/index.css";
import { useBoardSocket } from "../hooks/useBoardSocket";
import { useCanvasSync } from "../hooks/useCanvasSync";
import { useBoardHistory } from "../hooks/useBoardHistory";
import { stripTextElements } from "../lib/elements";

const UI_OPTIONS = { tools: { image: false, text: false } };

function isInteractiveTarget(target) {
  return (
    target instanceof HTMLElement &&
    Boolean(target.closest("button, a, input, textarea, select, [contenteditable='true']"))
  );
}

function isTypingTarget(target) {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  if (target.tagName === "TEXTAREA" || target.tagName === "SELECT") return true;
  if (target.tagName !== "INPUT") return false;
  const type = target.getAttribute("type") ?? "text";
  return !["button", "checkbox", "radio", "range", "color", "file"].includes(type);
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
    const content = initialContent
      ? { ...initialContent, elements: stripTextElements(initialContent.elements ?? []) }
      : null;
    const restored = restore(content, { viewBackgroundColor: "#ffffff" }, null);
    return {
      elements: stripTextElements(restored.elements),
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

  const blockTextPaste = useCallback((data) => {
    if (!data?.elements) return false;
    if (!Array.isArray(data.elements)) return undefined;
    const clean = stripTextElements(data.elements);
    if (clean.length === 0) return false;
    data.elements = clean;
    return undefined;
  }, []);

  useEffect(() => {
    function blockTextKeys(event) {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (isTypingTarget(event.target)) return;
      if (event.key === "Enter") {
        if (isInteractiveTarget(event.target)) return;
      } else {
        const key = event.key.toLowerCase();
        if (key !== "t" && event.key !== "8") return;
      }
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
    }

    window.addEventListener("keydown", blockTextKeys, true);
    return () => window.removeEventListener("keydown", blockTextKeys, true);
  }, []);

  return (
    <div
      className="board-canvas h-full w-full"
      onPointerDownCapture={sync.handlePointerDown}
      onDoubleClickCapture={blockTextDoubleClick}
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
