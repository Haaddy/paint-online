import { isUuid } from "../lib/validation.js";
import {
  deleteElementState,
  elementsEqual,
  getHistoryPage,
  getHistorySummary,
  restoreElementState,
  snapshotElement,
} from "../services/actions.js";
import { persistHistory } from "../services/boardPersistence.js";
import { emitHistory, saveWithRetry, scheduleCommit } from "./commits.js";
import { getRoom, roomName } from "./rooms.js";
import { withHistoryLock } from "./queues.js";

function hasConflict(state, changes, expectedKey) {
  return changes.some((change) => {
    const expected = expectedKey === "before" ? change.before : change.after;
    const current = snapshotElement(state.elements.get(change.id));
    return !elementsEqual(current, expected);
  });
}

async function findHistoryTarget(boardId, userId, state, direction) {
  const expectedKey = direction === "undo" ? "after" : "before";
  const skipped = [];
  const pageSize = 32;
  for (let offset = 0; ; offset += pageSize) {
    const page = await getHistoryPage(boardId, userId, direction, offset, pageSize);
    for (const action of page) {
      const changes = Array.isArray(action.payload?.changes)
        ? action.payload.changes
        : [];
      if (!hasConflict(state, changes, expectedKey)) return { action, skipped };
      skipped.push(action);
    }
    if (page.length < pageSize) break;
  }

  return { action: null, skipped };
}

function applyHistoryTransition(state, changes, targetKey) {
  const applied = [];

  for (const change of changes) {
    const current = state.elements.get(change.id);
    const target = targetKey === "before" ? change.before : change.after;
    const fallback = targetKey === "before" ? change.after : change.before;

    if (
      current?.type === "text" ||
      target?.type === "text" ||
      fallback?.type === "text"
    ) {
      continue;
    }

    const next =
      target === null
        ? deleteElementState(current, fallback)
        : restoreElementState(target, current);

    state.elements.set(next.id, next);
    applied.push(next);
  }

  return applied;
}

function buildSkippedUpdates(skipped) {
  return skipped.map((conflict) => ({
    id: conflict.id,
    payload: { ...conflict.payload, status: "superseded" },
  }));
}

function buildActionPayload(payload, direction) {
  return {
    ...payload,
    status: direction === "undo" ? "undone" : "applied",
    ...(direction === "undo"
      ? { undoneAt: Date.now() }
      : { redoneAt: Date.now() }),
  };
}

function describeEmptyHistory(direction, skipped) {
  if (skipped.length) {
    return {
      code: "HISTORY_CONFLICT",
      message: "Remaining actions were changed by another user.",
    };
  }
  return direction === "undo"
    ? { code: "NOTHING_TO_UNDO", message: "Nothing to undo." }
    : { code: "NOTHING_TO_REDO", message: "Nothing to redo." };
}

async function handleEmptyHistory(
  io,
  socket,
  boardId,
  userId,
  direction,
  skipped,
  updates,
) {
  if (updates.length) {
    await saveWithRetry(io, boardId, () =>
      persistHistory(boardId, null, updates),
    );
  }
  const history = await getHistorySummary(boardId, userId);
  emitHistory(socket, boardId, history);
  const { code, message } = describeEmptyHistory(direction, skipped);
  return { ok: false, code, message, history };
}

function planHistoryTransition(state, changes, direction) {
  const targetKey = direction === "undo" ? "before" : "after";
  const nextLive = { elements: new Map(state.elements) };
  const applied = applyHistoryTransition(nextLive, changes, targetKey);

  const committed = new Map(state.committedElements);
  for (const element of applied) committed.set(element.id, element);

  const content =
    applied.length > 0
      ? { ...state.base, elements: Array.from(committed.values()) }
      : null;

  return { nextLive, committed, applied, content };
}

function applyTransitionToRoom(io, boardId, state, transition) {
  if (transition.applied.length === 0) return;

  state.revision += 1;
  state.savedRevision = state.revision;
  state.elements = transition.nextLive.elements;
  state.committedElements = transition.committed;

  for (const element of transition.applied) {
    state.committedRevisions.set(element.id, state.revision);
  }

  const revision = state.revision;
  io.to(roomName(boardId)).emit("board:update", {
    boardId,
    elements: transition.applied,
    revision,
    historyTransition: true,
  });
  io.to(roomName(boardId)).emit("board:saved", { boardId, revision });
}

async function refreshHistorySummary(boardId, userId, socket) {
  try {
    const history = await getHistorySummary(boardId, userId);
    emitHistory(socket, boardId, history);
    return history;
  } catch (error) {
    console.error("Failed to refresh history:", error);
    return undefined;
  }
}

export async function handleUndoRedo(io, socket, payload, direction) {
  const userId = socket.handshake.auth?.userId;
  const boardId = payload?.boardId;
  if (!isUuid(userId)) return { ok: false, error: "Invalid user id." };
  if (!socket.data.boardId || socket.data.boardId !== boardId) {
    return { ok: false, error: "Join the board first." };
  }
  const state = getRoom(boardId);
  if (!state) return { ok: false, error: "Board is not open." };

  await state.historyChain;
  await scheduleCommit(io, socket);

  return withHistoryLock(state, async () => {
    const { action, skipped } = await saveWithRetry(io, boardId, () =>
      findHistoryTarget(boardId, userId, state, direction),
    );
    const updates = buildSkippedUpdates(skipped);

    if (!action) {
      return handleEmptyHistory(
        io,
        socket,
        boardId,
        userId,
        direction,
        skipped,
        updates,
      );
    }

    const changes = Array.isArray(action.payload?.changes)
      ? action.payload.changes
      : [];
    updates.push({
      id: action.id,
      payload: buildActionPayload(action.payload, direction),
    });

    const transition = planHistoryTransition(state, changes, direction);
    await saveWithRetry(io, boardId, () =>
      persistHistory(boardId, transition.content, updates),
    );

    applyTransitionToRoom(io, boardId, state, transition);
    const history = await refreshHistorySummary(boardId, userId, socket);

    return {
      ok: true,
      title: action.title,
      history,
      elements: transition.applied,
      revision: state.revision,
    };
  });
}
