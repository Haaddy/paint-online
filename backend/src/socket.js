import { isUuid } from "./lib/validation.js";
import {
  buildHistory,
  createAction,
  deleteElementState,
  deriveActionMeta,
  discardUndoneActions,
  elementsEqual,
  getActionsForUser,
  pickRedoTarget,
  pickUndoTarget,
  restoreElementState,
  snapshotElement,
  updateActionPayload,
} from "./services/actions.js";
import { getBoardById, saveBoardContent } from "./services/boards.js";
import { getUserById } from "./services/users.js";

const rooms = new Map();
const loadingRooms = new Map();

function roomName(boardId) {
  return `board:${boardId}`;
}

function normalizeContent(raw) {
  const content =
    raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const { elements: rawElements, ...rest } = content;
  const elements = Array.isArray(rawElements)
    ? rawElements.filter(
        (el) => el && typeof el === "object" && typeof el.id === "string",
      )
    : [];

  return {
    type: "excalidraw",
    version: 2,
    source: "kletka",
    appState: {},
    files: {},
    ...rest,
    elements,
  };
}

function createRoomState(content) {
  const { elements, ...base } = normalizeContent(content);

  return {
    base,
    elements: new Map(elements.map((el) => [el.id, el])),
    clients: new Set(),
    revision: 0,
    savedRevision: 0,
    writeChain: Promise.resolve(),
    historyChain: Promise.resolve(),
  };
}

async function getOrCreateRoom(boardId) {
  const existing = rooms.get(boardId);
  if (existing) return existing;

  const pending = loadingRooms.get(boardId);
  if (pending) return pending;

  const promise = (async () => {
    const board = await getBoardById(boardId);
    if (!board) return null;

    const state = createRoomState(board.content);
    rooms.set(boardId, state);
    return state;
  })();

  loadingRooms.set(boardId, promise);
  try {
    return await promise;
  } finally {
    loadingRooms.delete(boardId);
  }
}

function roomContent(state) {
  return { ...state.base, elements: Array.from(state.elements.values()) };
}

function isNewerElement(incoming, existing) {
  if (!existing) return true;

  const incomingVersion = incoming.version ?? 0;
  const existingVersion = existing.version ?? 0;
  if (incomingVersion !== existingVersion) {
    return incomingVersion > existingVersion;
  }

  const incomingNonce = incoming.versionNonce ?? 0;
  const existingNonce = existing.versionNonce ?? 0;
  if (incomingNonce !== existingNonce) {
    return incomingNonce < existingNonce;
  }

  return false;
}

function parseElements(raw) {
  if (!Array.isArray(raw)) return { error: "Invalid elements." };
  if (raw.length > 5000) return { error: "Too many elements." };

  for (const el of raw) {
    if (!el || typeof el !== "object" || Array.isArray(el)) {
      return { error: "Invalid elements." };
    }
    if (typeof el.id !== "string" || !el.id || typeof el.type !== "string") {
      return { error: "Invalid elements." };
    }
  }

  return { value: raw };
}

function enqueueSave(io, boardId, state, content, revision) {
  state.writeChain = state.writeChain
    .then(async () => {
      await saveBoardContent(boardId, content);
      state.savedRevision = Math.max(state.savedRevision, revision);
      io.to(roomName(boardId)).emit("board:saved", { boardId, revision });
    })
    .catch((error) => {
      console.error(`Failed to save board ${boardId}:`, error);
      io.to(roomName(boardId)).emit("board:error", {
        message: "Couldn't save the board.",
      });
    });
}

function recordPendingChanges(socket, boardId, entries) {
  let pending = socket.data.pending;
  if (!pending) {
    pending = {
      boardId,
      userId: socket.handshake.auth?.userId,
      changes: new Map(),
    };
    socket.data.pending = pending;
  }

  for (const { existing, element } of entries) {
    const entry = pending.changes.get(element.id);
    const before = entry ? entry.before : snapshotElement(existing);
    const after = snapshotElement(element);

    if (elementsEqual(before, after)) {
      pending.changes.delete(element.id);
    } else {
      pending.changes.set(element.id, {
        id: element.id,
        before,
        after,
      });
    }
  }
}

function emitHistory(socket, boardId, history) {
  if (socket.data.boardId !== boardId) return;
  socket.emit("board:history", { boardId, ...history });
}

function scheduleCommit(io, socket) {
  const pending = socket.data.pending;
  socket.data.pending = null;

  const changes =
    pending && pending.changes.size > 0
      ? Array.from(pending.changes.values())
      : null;

  socket.data.actionChain = socket.data.actionChain
    .then(async () => {
      if (!changes) return;

      const { boardId, userId } = pending;
      const meta = deriveActionMeta(changes);
      await createAction({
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
      });
      await discardUndoneActions(boardId, userId);
      const history = buildHistory(await getActionsForUser(boardId, userId));
      emitHistory(socket, boardId, history);
    })
    .catch((error) => {
      console.error("Failed to commit board action:", error);
      socket.emit("board:error", {
        message: "Couldn't save the action.",
      });
    });

  return socket.data.actionChain;
}

function leaveBoard(socket, boardId) {
  if (!boardId) return;

  socket.leave(roomName(boardId));
  socket.data.boardId = null;

  const state = rooms.get(boardId);
  if (!state) return;

  state.clients.delete(socket.id);
  if (state.clients.size > 0) return;

  state.writeChain.finally(() => {
    if (rooms.get(boardId) === state && state.clients.size === 0) {
      rooms.delete(boardId);
    }
  });
}

async function handleJoin(io, socket, payload) {
  const userId = socket.handshake.auth?.userId;
  const boardId = payload?.boardId;

  if (!isUuid(userId)) return { ok: false, error: "Invalid user id." };
  if (!isUuid(boardId)) return { ok: false, error: "Invalid board id." };

  const user = await getUserById(userId);
  if (!user) return { ok: false, error: "User not found." };

  const state = await getOrCreateRoom(boardId);
  if (!state) return { ok: false, error: "Board not found." };

  if (socket.data.boardId && socket.data.boardId !== boardId) {
    scheduleCommit(io, socket);
    leaveBoard(socket, socket.data.boardId);
  }

  if (!state.clients.has(socket.id)) {
    state.clients.add(socket.id);
    socket.join(roomName(boardId));
  }
  socket.data.boardId = boardId;

  const actions = await getActionsForUser(boardId, userId);
  const history = buildHistory(actions);

  return {
    ok: true,
    content: roomContent(state),
    revision: state.revision,
    savedRevision: state.savedRevision,
    history,
  };
}

function handleUpdate(io, socket, payload) {
  const boardId = payload?.boardId;
  if (!socket.data.boardId || socket.data.boardId !== boardId) {
    return { ok: false, error: "Join the board first." };
  }

  const { value: elements, error } = parseElements(payload?.elements);
  if (error) return { ok: false, error };

  const state = rooms.get(boardId);
  if (!state) return { ok: false, error: "Board is not open." };

  const accepted = [];
  const pendingEntries = [];
  for (const element of elements) {
    const existing = state.elements.get(element.id);
    if (!isNewerElement(element, existing)) continue;
    state.elements.set(element.id, element);
    accepted.push(element);
    pendingEntries.push({ existing, element });
  }

  if (accepted.length === 0) {
    return { ok: true, revision: state.revision };
  }

  recordPendingChanges(socket, boardId, pendingEntries);

  state.revision += 1;
  const revision = state.revision;
  const content = roomContent(state);

  socket.to(roomName(boardId)).emit("board:update", {
    boardId,
    elements: accepted,
    revision,
  });
  enqueueSave(io, boardId, state, content, revision);

  return { ok: true, revision };
}

function hasConflict(state, changes, expectedKey) {
  return changes.some((change) => {
    const expected = expectedKey === "before" ? change.before : change.after;
    const current = snapshotElement(state.elements.get(change.id));
    return !elementsEqual(current, expected);
  });
}

function findHistoryTarget(actions, state, direction) {
  const expectedKey = direction === "undo" ? "after" : "before";
  const remaining = [...actions];
  const skipped = [];

  while (remaining.length > 0) {
    const action = direction === "undo"
      ? pickUndoTarget(remaining)
      : pickRedoTarget(remaining);
    if (!action) break;

    const changes = Array.isArray(action.payload?.changes)
      ? action.payload.changes
      : [];
    if (!hasConflict(state, changes, expectedKey)) return { action, skipped };

    skipped.push(action);
    remaining.splice(remaining.indexOf(action), 1);
  }

  return { action: null, skipped };
}

function applyHistoryTransition(state, changes, targetKey) {
  const applied = [];

  for (const change of changes) {
    const current = state.elements.get(change.id);
    const target = targetKey === "before" ? change.before : change.after;
    const fallback = targetKey === "before" ? change.after : change.before;

    const next =
      target === null
        ? deleteElementState(current, fallback)
        : restoreElementState(target, current);

    state.elements.set(next.id, next);
    applied.push(next);
  }

  return applied;
}

function withHistoryLock(state, task) {
  const run = state.historyChain.then(task, task);
  state.historyChain = run.catch(() => {});
  return run;
}

function queueSocketEvent(socket, task) {
  const run = socket.data.eventChain.then(task, task);
  socket.data.eventChain = run.catch(() => {});
  return run;
}

async function handleUndoRedo(io, socket, payload, direction) {
  const userId = socket.handshake.auth?.userId;
  const boardId = payload?.boardId;

  if (!isUuid(userId)) return { ok: false, error: "Invalid user id." };
  if (!socket.data.boardId || socket.data.boardId !== boardId) {
    return { ok: false, error: "Join the board first." };
  }

  const state = rooms.get(boardId);
  if (!state) return { ok: false, error: "Board is not open." };

  scheduleCommit(io, socket);
  await socket.data.actionChain;

  return withHistoryLock(state, async () => {
    const actions = await getActionsForUser(boardId, userId);
    const { action, skipped } = findHistoryTarget(actions, state, direction);

    // A later edit by another user must survive this user's history operation.
    // Remove conflicting entries from this stack so older entries remain usable.
    for (const conflict of skipped) {
      await updateActionPayload(conflict.id, {
        ...conflict.payload,
        status: "superseded",
      });
    }

    if (!action) {
      const history = buildHistory(await getActionsForUser(boardId, userId));
      emitHistory(socket, boardId, history);
      if (skipped.length > 0) {
        return {
          ok: false,
          code: "HISTORY_CONFLICT",
          message: "Remaining actions were changed by another user.",
          history,
        };
      }
      return direction === "undo"
        ? {
            ok: false,
            code: "NOTHING_TO_UNDO",
            message: "Nothing to undo.",
          }
        : {
            ok: false,
            code: "NOTHING_TO_REDO",
            message: "Nothing to redo.",
          };
    }

    const changes = Array.isArray(action.payload?.changes)
      ? action.payload.changes
      : [];
    const targetKey = direction === "undo" ? "before" : "after";

    const nextPayload = {
      ...action.payload,
      status: direction === "undo" ? "undone" : "applied",
      ...(direction === "undo"
        ? { undoneAt: Date.now() }
        : { redoneAt: Date.now() }),
    };
    await updateActionPayload(action.id, nextPayload);

    const applied =
      changes.length > 0
        ? applyHistoryTransition(state, changes, targetKey)
        : [];

    if (applied.length > 0) {
      state.revision += 1;
      const revision = state.revision;
      const content = roomContent(state);

      io.to(roomName(boardId)).emit("board:update", {
        boardId,
        elements: applied,
        revision,
        historyTransition: true,
      });
      enqueueSave(io, boardId, state, content, revision);
    }

    const history = buildHistory(await getActionsForUser(boardId, userId));
    emitHistory(socket, boardId, history);

    return { ok: true, title: action.title, history, elements: applied, revision: state.revision };
  });
}

export function registerBoardSocket(io) {
  io.on("connection", (socket) => {
    socket.data.pending = null;
    socket.data.actionChain = Promise.resolve();
    socket.data.eventChain = Promise.resolve();

    socket.on("board:join", async (payload, ack) => {
      try {
        const result = await queueSocketEvent(socket, () => handleJoin(io, socket, payload));
        if (typeof ack === "function") ack(result);
      } catch (error) {
        console.error("Socket join failed:", error);
        if (typeof ack === "function") {
          ack({ ok: false, error: "Couldn't open the board." });
        }
      }
    });

    socket.on("board:update", async (payload, ack) => {
      try {
        const result = await queueSocketEvent(socket, () => {
          const state = rooms.get(payload?.boardId);
          return state
            ? withHistoryLock(state, () => handleUpdate(io, socket, payload))
            : handleUpdate(io, socket, payload);
        });
        if (typeof ack === "function") ack(result);
      } catch (error) {
        console.error("Socket update failed:", error);
        if (typeof ack === "function") {
          ack({ ok: false, error: "Couldn't sync the change." });
        }
      }
    });

    socket.on("board:commit", async (payload, ack) => {
      await queueSocketEvent(socket, () => {
        if (!socket.data.boardId || payload?.boardId !== socket.data.boardId) {
          if (typeof ack === "function") {
            ack({ ok: false, error: "Join the board first." });
          }
          return;
        }
        scheduleCommit(io, socket);
        if (typeof ack === "function") ack({ ok: true });
      });
    });

    socket.on("board:undo", async (payload, ack) => {
      try {
        const result = await queueSocketEvent(socket, () => handleUndoRedo(io, socket, payload, "undo"));
        if (typeof ack === "function") ack(result);
      } catch (error) {
        console.error("Socket undo failed:", error);
        if (typeof ack === "function") {
          ack({ ok: false, error: "Couldn't undo the action." });
        }
      }
    });

    socket.on("board:redo", async (payload, ack) => {
      try {
        const result = await queueSocketEvent(socket, () => handleUndoRedo(io, socket, payload, "redo"));
        if (typeof ack === "function") ack(result);
      } catch (error) {
        console.error("Socket redo failed:", error);
        if (typeof ack === "function") {
          ack({ ok: false, error: "Couldn't redo the action." });
        }
      }
    });

    socket.on("disconnect", () => {
      queueSocketEvent(socket, () => {
        scheduleCommit(io, socket);
        leaveBoard(socket, socket.data.boardId);
      });
    });
  });
}
