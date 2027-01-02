import { randomUUID } from "node:crypto";
import {
  deriveActionMeta,
  elementsEqual,
  snapshotElement,
} from "../services/actions.js";
import { persistAction, persistWithRetry } from "../services/boardPersistence.js";
import { withHistoryLock } from "./queues.js";
import { getRoom, roomName } from "./rooms.js";

export function emitHistory(socket, boardId, history) {
  if (socket.data.boardId !== boardId) return;
  socket.emit("board:history", { boardId, ...history });
}

export function saveWithRetry(io, boardId, save) {
  let notified = false;
  return persistWithRetry(save, () => {
    if (notified) return;
    notified = true;
    io.to(roomName(boardId)).emit("board:error", {
      message: "Database unavailable. Retrying save.",
    });
  });
}

export function recordPendingChanges(socket, boardId, elements, revision) {
  let pending = socket.data.pending;
  if (!pending) {
    pending = {
      boardId,
      userId: socket.handshake.auth?.userId,
      changes: new Map(),
    };
    socket.data.pending = pending;
  }

  for (const element of elements) {
    pending.changes.set(element.id, { id: element.id, element, revision });
  }
}

function collectCommittedChanges(state, pending) {
  const elements = new Map(state.committedElements);
  const revisions = new Map(state.committedRevisions);
  const changes = [];
  let revision = state.savedRevision;

  for (const entry of pending.changes.values()) {
    if (entry.revision < (revisions.get(entry.id) ?? 0)) continue;
    const before = snapshotElement(elements.get(entry.id));
    const after = snapshotElement(entry.element);
    elements.set(entry.id, entry.element);
    revisions.set(entry.id, entry.revision);
    revision = Math.max(revision, entry.revision);
    if (!elementsEqual(before, after)) {
      changes.push({ id: entry.id, before, after });
    }
  }

  return { elements, revisions, changes, revision };
}

function createActionRecord(boardId, userId, changes) {
  const meta = deriveActionMeta(changes);
  return {
    id: randomUUID(),
    boardId,
    userId,
    type: meta.type,
    title: meta.title,
    payload: {
      changes,
      status: "applied",
      undoneAt: null,
      redoneAt: null,
    },
  };
}

function requeuePendingAfterFailure(socket, pending) {
  const current = socket.data.pending ?? { ...pending, changes: new Map() };
  current.failed = true;
  for (const [id, entry] of pending.changes) {
    if ((current.changes.get(id)?.revision ?? -1) < entry.revision) {
      current.changes.set(id, entry);
    }
  }
  socket.data.pending = current;
}

function applyCommittedState(state, commit) {
  state.committedElements = commit.elements;
  state.committedRevisions = commit.revisions;
  state.savedRevision = commit.revision;
}

export function scheduleCommit(io, socket) {
  const pending = socket.data.pending;
  socket.data.pending = null;
  if (!pending?.changes.size) return Promise.resolve();

  const { boardId, userId } = pending;
  const state = getRoom(boardId);
  if (!state) return Promise.reject(new Error("Board is not open."));

  return withHistoryLock(state, async () => {
    const commit = collectCommittedChanges(state, pending);

    if (!commit.changes.length) {
      state.committedElements = commit.elements;
      state.committedRevisions = commit.revisions;
      if (pending.failed) state.failedSockets.delete(socket.id);
      return;
    }

    const action = createActionRecord(boardId, userId, commit.changes);
    const content = {
      ...state.base,
      elements: Array.from(commit.elements.values()),
    };

    try {
      await saveWithRetry(io, boardId, () => persistAction(boardId, content, action));
    } catch (error) {
      state.failedSockets.add(socket.id);
      requeuePendingAfterFailure(socket, pending);
      throw error;
    }

    applyCommittedState(state, commit);
    if (pending.failed) state.failedSockets.delete(socket.id);
    io.to(roomName(boardId)).emit("board:saved", {
      boardId,
      revision: commit.revision,
    });
    emitHistory(socket, boardId, {
      canUndo: true,
      undoTitle: action.title,
      canRedo: false,
      redoTitle: null,
    });
  });
}
