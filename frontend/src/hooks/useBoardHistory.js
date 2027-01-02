import { useCallback, useEffect, useRef } from "react";

function isEditableTarget(target) {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
}

export function useBoardHistory({
  boardId,
  socketRef,
  joinedRef,
  prepareHistory,
  finishHistory,
  applyHistoryTransition,
  noteRevision,
  onHistory,
  onHistoryError,
  onControls,
}) {
  const callbacksRef = useRef({ onHistory, onControls, onHistoryError });

  useEffect(() => {
    callbacksRef.current = { onHistory, onControls, onHistoryError };
  }, [onHistory, onControls, onHistoryError]);

  const requestHistory = useCallback((direction) => {
    callbacksRef.current.onHistoryError("");
    const socket = socketRef.current;
    if (!socket?.connected || !joinedRef.current) {
      const message = "Offline. Reconnect to use undo or redo.";
      callbacksRef.current.onHistoryError(message);
      return Promise.resolve({ ok: false, message });
    }

    prepareHistory();
    const event = direction === "undo" ? "board:undo" : "board:redo";
    return new Promise((resolve) => {
      socket.emit(event, { boardId }, (ack) => {
        finishHistory();
        if (ack?.history) callbacksRef.current.onHistory(ack.history);
        if (ack?.ok) {
          applyHistoryTransition(ack.elements, ack.revision);
          noteRevision(ack.revision);
        } else {
          callbacksRef.current.onHistoryError(
            ack?.message || (direction === "undo" ? "Couldn't undo." : "Couldn't redo."),
          );
        }
        resolve(ack ?? { ok: false });
      });
    });
  }, [boardId, socketRef, joinedRef, prepareHistory, finishHistory, applyHistoryTransition, noteRevision]);

  useEffect(() => {
    const notifyControls = callbacksRef.current.onControls;
    notifyControls({ undo: () => requestHistory("undo"), redo: () => requestHistory("redo") });

    function handleKeyDown(event) {
      if (!(event.metaKey || event.ctrlKey) || event.altKey || isEditableTarget(event.target)) return;
      if (document.querySelector("dialog[open]")) return;
      const key = event.key.toLowerCase();
      if (key !== "z" && key !== "y") return;
      event.preventDefault();
      event.stopPropagation();
      requestHistory(key === "y" || event.shiftKey ? "redo" : "undo");
    }

    window.addEventListener("keydown", handleKeyDown, true);
    return () => {
      window.removeEventListener("keydown", handleKeyDown, true);
      notifyControls(null);
    };
  }, [requestHistory]);
}
