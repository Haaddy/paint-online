import { useCallback, useEffect, useRef } from "react";
import { CaptureUpdateAction, reconcileElements } from "@excalidraw/excalidraw";
import { stripTextElements } from "../lib/elements";

const FLUSH_DELAY = 60;
const COMMIT_DELAY = 650;

function elementFingerprint(el) {
  const { version, versionNonce, updated, ...content } = el;
  return JSON.stringify(content);
}

function toElementMap(elements) {
  const map = new Map();
  for (const el of elements) {
    if (el && typeof el.id === "string") map.set(el.id, structuredClone(el));
  }
  return map;
}

export function useCanvasSync({ boardId, initialData, socketRef, joinedRef, onSyncState }) {
  const apiRef = useRef(null);
  const knownElementsRef = useRef(toElementMap(initialData.elements));
  const pendingRemoteRef = useRef(null);
  const pendingRef = useRef(new Map());
  const flushTimerRef = useRef(null);
  const commitTimerRef = useRef(null);
  const pointerActiveRef = useRef(false);
  const editingTextRef = useRef(false);
  const pointerFrameRef = useRef(null);
  const dirtyActionRef = useRef(false);
  const updatesInFlightRef = useRef(new Map());
  const commitsInFlightRef = useRef(0);
  const historyInFlightRef = useRef(0);
  const saveErrorRef = useRef(false);
  const handleChangeRef = useRef(null);
  const revisionRef = useRef({ latest: 0, saved: 0 });
  const historyRevisionRef = useRef(-1);
  const startedRef = useRef(false);

  const applyRemoteElements = useCallback((incoming) => {
    if (!Array.isArray(incoming) || incoming.length === 0) return;
    const cleanIncoming = stripTextElements(incoming);
    if (cleanIncoming.length === 0) return;

    const api = apiRef.current;
    if (!api) {
      pendingRemoteRef.current = [
        ...(pendingRemoteRef.current ?? []),
        ...cleanIncoming,
      ];
      return;
    }

    const localElements = api.getSceneElementsIncludingDeleted();
    const merged = reconcileElements(localElements, cleanIncoming, {
      editingTextElement: null,
      resizingElement: null,
      newElement: null,
    });

    knownElementsRef.current = toElementMap(merged);
    api.updateScene({
      elements: merged,
      captureUpdate: CaptureUpdateAction.NEVER,
    });
  }, []);

  const handleApi = useCallback(
    (api) => {
      apiRef.current = api;
      if (!api || !pendingRemoteRef.current) return;

      const incoming = pendingRemoteRef.current;
      pendingRemoteRef.current = null;
      applyRemoteElements(incoming);
    },
    [applyRemoteElements],
  );

  const applyHistoryTransition = useCallback((incoming, revision) => {
    if (!Array.isArray(incoming) || !apiRef.current) return;
    if (typeof revision === "number" && revision <= historyRevisionRef.current) return;
    if (typeof revision === "number" && revision < revisionRef.current.latest) return;
    if (typeof revision === "number") historyRevisionRef.current = revision;

    const cleanIncoming = stripTextElements(incoming);
    if (cleanIncoming.length === 0) return;

    const api = apiRef.current;
    const local = api.getSceneElementsIncludingDeleted();
    const replacements = toElementMap(cleanIncoming);
    const merged = reconcileElements(local, cleanIncoming, api.getAppState()).map(
      (element) => replacements.get(element.id) ?? element,
    );
    const selectedElementIds = { ...api.getAppState().selectedElementIds };
    for (const element of cleanIncoming) {
      if (element.isDeleted) delete selectedElementIds[element.id];
    }
    knownElementsRef.current = toElementMap(merged);
    api.updateScene({
      elements: merged,
      appState: { selectedElementIds },
      captureUpdate: CaptureUpdateAction.NEVER,
    });
  }, []);

  const updateSyncState = useCallback(() => {
    const socket = socketRef.current;
    const hasLocal =
      pendingRef.current.size > 0 || flushTimerRef.current !== null ||
      dirtyActionRef.current || updatesInFlightRef.current.size > 0 ||
      commitsInFlightRef.current > 0 || historyInFlightRef.current > 0;

    if (!socket?.connected || !joinedRef.current) {
      onSyncState?.("offline");
      return;
    }

    if (saveErrorRef.current) {
      onSyncState?.("error");
      return;
    }

    if (hasLocal) {
      onSyncState?.("saving");
      return;
    }

    onSyncState?.(startedRef.current ? "saved" : "idle");
  }, [joinedRef, onSyncState, socketRef]);

  const flushPending = useCallback(() => {
    flushTimerRef.current = null;
    const socket = socketRef.current;

    if (!socket?.connected || !joinedRef.current) {
      updateSyncState();
      return;
    }
    if (pendingRef.current.size === 0) {
      updateSyncState();
      return;
    }

    const elements = Array.from(pendingRef.current.values());
    pendingRef.current.clear();
    const request = {};
    updatesInFlightRef.current.set(request, elements);

    socket.emit("board:update", { boardId, elements }, (ack) => {
      if (!updatesInFlightRef.current.delete(request)) return;
      if (!ack?.ok) {
        for (const element of elements) {
          const pending = pendingRef.current.get(element.id);
          if (
            !pending ||
            (element.version ?? 0) > (pending.version ?? 0)
          ) {
            pendingRef.current.set(element.id, element);
          }
        }
        saveErrorRef.current = true;
        updateSyncState();
        return;
      }

      saveErrorRef.current = false;
      if (typeof ack.revision === "number") {
        revisionRef.current.latest = Math.max(
          revisionRef.current.latest,
          ack.revision,
        );
      }
      updateSyncState();
    });
  }, [boardId, onSyncState, socketRef, joinedRef, updateSyncState]);

  const clearFlushTimer = useCallback(() => {
    window.clearTimeout(flushTimerRef.current);
    flushTimerRef.current = null;
  }, []);

  const clearCommitTimer = useCallback(() => {
    window.clearTimeout(commitTimerRef.current);
    commitTimerRef.current = null;
  }, []);

  const takePendingElements = useCallback(() => {
    const pending = Array.from(pendingRef.current.values());
    pendingRef.current.clear();
    return pending;
  }, []);

  const commitNow = useCallback(() => {
    clearCommitTimer();
    clearFlushTimer();
    flushPending();

    const socket = socketRef.current;
    if (socket?.connected && joinedRef.current) {
      dirtyActionRef.current = false;
      commitsInFlightRef.current += 1;
      saveErrorRef.current = false;
      socket.emit("board:commit", { boardId }, (ack) => {
        commitsInFlightRef.current = Math.max(0, commitsInFlightRef.current - 1);
        if (!ack?.ok) {
          dirtyActionRef.current = true;
          saveErrorRef.current = true;
        }
        updateSyncState();
      });
      updateSyncState();
    }
  }, [boardId, clearCommitTimer, clearFlushTimer, flushPending, socketRef, joinedRef, updateSyncState]);

  const scheduleActionCommit = useCallback(() => {
    clearCommitTimer();
    if (pointerActiveRef.current || editingTextRef.current || apiRef.current?.getAppState().multiElement) return;
    commitTimerRef.current = window.setTimeout(() => {
      commitTimerRef.current = null;
      commitNow();
    }, COMMIT_DELAY);
  }, [clearCommitTimer, commitNow]);

  const queueLocalChanges = useCallback(
    (changed) => {
      for (const element of changed) {
        pendingRef.current.set(element.id, element);
      }
      dirtyActionRef.current = true;
      startedRef.current = true;
      updateSyncState();

      if (flushTimerRef.current === null) {
        flushTimerRef.current = window.setTimeout(() => {
          flushTimerRef.current = null;
          flushPending();
        }, FLUSH_DELAY);
      }

      scheduleActionCommit();
    },
    [scheduleActionCommit, flushPending, updateSyncState],
  );

  const handleChange = useCallback(
    (elements, appState) => {
      if (appState?.activeTool?.type === "text") {
        queueMicrotask(() => {
          if (apiRef.current?.getAppState().activeTool?.type === "text") {
            apiRef.current.setActiveTool({ type: "selection" });
          }
        });
      }

      const cleanElements = stripTextElements(elements);
      if (cleanElements !== elements) {
        apiRef.current?.updateScene({
          elements: cleanElements,
          captureUpdate: CaptureUpdateAction.NEVER,
        });
      }

      const wasEditingText = editingTextRef.current;
      editingTextRef.current = Boolean(appState?.editingTextElement);
      if (editingTextRef.current) clearCommitTimer();
      const prevMap = knownElementsRef.current;
      const nextMap = new Map();
      const changed = [];

      for (const el of cleanElements) {
        if (!el || typeof el.id !== "string") continue;
        const prev = prevMap.get(el.id);
        if (!prev || elementFingerprint(prev) !== elementFingerprint(el)) {
          // Excalidraw mutates points while dragging without always increasing
          // the version. Keep an independent snapshot and advance the wire version.
          const next = structuredClone(el);
          if (prev && (next.version ?? 0) <= (prev.version ?? 0)) {
            next.version = (prev.version ?? 0) + 1;
            next.versionNonce = Math.floor(Math.random() * 2147483647);
            next.updated = Date.now();
          }
          nextMap.set(el.id, next);
          changed.push(next);
        } else {
          nextMap.set(el.id, prev);
        }
      }

      for (const [id, prev] of prevMap) {
        if (nextMap.has(id)) continue;
        changed.push({
          ...prev,
          isDeleted: true,
          version: (prev.version ?? 0) + 1,
          versionNonce: Math.floor(Math.random() * 2147483647),
          updated: Date.now(),
        });
      }

      knownElementsRef.current = nextMap;
      if (changed.length > 0) queueLocalChanges(changed);
      else if (dirtyActionRef.current && !editingTextRef.current && !pointerActiveRef.current &&
        !apiRef.current?.getAppState().multiElement && commitTimerRef.current === null) {
        scheduleActionCommit();
      }
      if (wasEditingText && !editingTextRef.current && dirtyActionRef.current) {
        scheduleActionCommit();
      }
    },
    [clearCommitTimer, queueLocalChanges, scheduleActionCommit],
  );

  useEffect(() => {
    handleChangeRef.current = handleChange;
  }, [handleChange]);

  const finishGesture = useCallback(() => {
    const api = apiRef.current;
    pointerActiveRef.current = false;
    if (!api) return;
    handleChangeRef.current?.(api.getSceneElementsIncludingDeleted());
    const appState = api.getAppState();
    if (dirtyActionRef.current && !appState.multiElement && !appState.editingTextElement) {
      commitNow();
    }
  }, [commitNow]);

  const handlePointerDown = useCallback(() => {
    window.cancelAnimationFrame(pointerFrameRef.current);
    if (pointerActiveRef.current) finishGesture();
    if (!editingTextRef.current && !apiRef.current?.getAppState().multiElement &&
      (dirtyActionRef.current || pendingRef.current.size > 0)) {
      handleChangeRef.current?.(apiRef.current?.getSceneElementsIncludingDeleted() ?? []);
      commitNow();
    }
    pointerActiveRef.current = true;
    clearCommitTimer();
  }, [commitNow, clearCommitTimer, finishGesture]);

  const handlePointerUp = useCallback(() => {
    if (!pointerActiveRef.current) return;
    // Excalidraw can publish the final geometry after its pointer-up callback.
    pointerFrameRef.current = window.requestAnimationFrame(() => {
      pointerFrameRef.current = window.requestAnimationFrame(finishGesture);
    });
  }, [finishGesture]);

  useEffect(() => {
    window.addEventListener("pointerup", handlePointerUp, true);
    window.addEventListener("pointercancel", handlePointerUp, true);
    return () => {
      window.removeEventListener("pointerup", handlePointerUp, true);
      window.removeEventListener("pointercancel", handlePointerUp, true);
      window.cancelAnimationFrame(pointerFrameRef.current);
    };
  }, [handlePointerUp]);


  const noteRevision = useCallback((revision) => {
    if (typeof revision === "number") {
      revisionRef.current.latest = Math.max(revisionRef.current.latest, revision);
    }
  }, []);

  const onJoined = useCallback((ack) => {
    historyRevisionRef.current = -1;
    revisionRef.current = {
      latest: typeof ack.revision === "number" ? ack.revision : 0,
      saved: typeof ack.savedRevision === "number" ? ack.savedRevision : 0,
    };
    if (revisionRef.current.latest > 0) startedRef.current = true;
    if (Array.isArray(ack.content?.elements)) applyRemoteElements(ack.content.elements);
    if (pendingRef.current.size > 0 || dirtyActionRef.current) {
      clearFlushTimer();
      commitNow();
    } else {
      updateSyncState();
    }
  }, [applyRemoteElements, clearFlushTimer, commitNow, updateSyncState]);

  const onUpdate = useCallback((payload) => {
    if (payload.historyTransition) {
      applyHistoryTransition(payload.elements, payload.revision);
    }
    noteRevision(payload.revision);
    startedRef.current = true;
    if (!payload.historyTransition && Array.isArray(payload.elements)) {
      applyRemoteElements(payload.elements);
    }
    updateSyncState();
  }, [applyHistoryTransition, applyRemoteElements, noteRevision, updateSyncState]);

  const onSaved = useCallback((payload) => {
    const revision = typeof payload.revision === "number"
      ? payload.revision : revisionRef.current.latest;
    revisionRef.current.saved = Math.max(revisionRef.current.saved, revision);
    updateSyncState();
  }, [updateSyncState]);

  const onError = useCallback(() => onSyncState?.("error"), [onSyncState]);

  const prepareHistory = useCallback(() => {
    if (dirtyActionRef.current || pendingRef.current.size) commitNow();
    historyInFlightRef.current += 1;
    updateSyncState();
  }, [commitNow, updateSyncState]);

  const finishHistory = useCallback(() => {
    historyInFlightRef.current = Math.max(0, historyInFlightRef.current - 1);
    updateSyncState();
  }, [updateSyncState]);

  const onDisconnect = useCallback(() => {
    for (const elements of updatesInFlightRef.current.values()) {
      for (const element of elements) {
        const pending = pendingRef.current.get(element.id);
        if (!pending || (element.version ?? 0) > (pending.version ?? 0)) {
          pendingRef.current.set(element.id, element);
        }
      }
    }
    if (updatesInFlightRef.current.size || commitsInFlightRef.current) {
      dirtyActionRef.current = true;
    }
    updatesInFlightRef.current.clear();
    commitsInFlightRef.current = 0;
    historyInFlightRef.current = 0;
    updateSyncState();
  }, [updateSyncState]);

  const beforeDisconnect = useCallback((socket) => {
    clearFlushTimer();
    clearCommitTimer();
    const pending = takePendingElements();
    if (pending.length > 0 && socket.connected) {
      socket.emit("board:update", { boardId, elements: pending });
      socket.emit("board:commit", { boardId });
      return true;
    }
    return false;
  }, [boardId, clearCommitTimer, clearFlushTimer, takePendingElements]);

  return {
    handleApi, handleChange, handlePointerDown, applyHistoryTransition,
    noteRevision, prepareHistory, finishHistory, onJoined, onUpdate, onSaved, onError,
    onDisconnect, beforeDisconnect,
  };
}

