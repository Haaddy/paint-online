import { stripTextElements } from "../lib/elements.js";
import { getBoardById } from "../services/boards.js";

const rooms = new Map();
const loadingRooms = new Map();

export function roomName(boardId) {
  return `board:${boardId}`;
}

export function normalizeContent(raw) {
  const content =
    raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const { elements: rawElements, ...rest } = content;
  const elements = Array.isArray(rawElements)
    ? stripTextElements(
        rawElements.filter(
          (el) => el && typeof el === "object" && typeof el.id === "string",
        ),
      )
    : [];

  return {
    type: "excalidraw",
    version: 2,
    source: "paint-online",
    appState: {},
    files: {},
    ...rest,
    elements,
  };
}

export function createRoomState(content) {
  const { elements, ...base } = normalizeContent(content);

  return {
    base,
    elements: new Map(elements.map((el) => [el.id, el])),
    committedElements: new Map(elements.map((el) => [el.id, el])),
    committedRevisions: new Map(),
    clients: new Map(),
    revision: 0,
    savedRevision: 0,
    historyChain: Promise.resolve(),
    transition: Promise.resolve(),
    failedSockets: new Set(),
  };
}

export async function getOrCreateRoom(boardId) {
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

export function getRoom(boardId) {
  return rooms.get(boardId);
}

export function roomContent(state) {
  return { ...state.base, elements: Array.from(state.elements.values()) };
}

export function presenceCount(state) {
  return new Set(state.clients.values()).size;
}

export function presencePayload(state) {
  return { count: presenceCount(state) };
}

export function broadcastPresence(io, boardId, state) {
  io.to(roomName(boardId)).emit("board:presence", {
    boardId,
    ...presencePayload(state),
  });
}

export function addClient(io, socket, boardId, userId) {
  const state = getRoom(boardId);
  if (!state) return null;

  let joined = false;
  if (!state.clients.has(socket.id)) {
    state.clients.set(socket.id, userId);
    socket.join(roomName(boardId));
    joined = true;
  }
  socket.data.boardId = boardId;
  if (joined) broadcastPresence(io, boardId, state);
  return state;
}

export function removeClient(io, socket, boardId) {
  if (!boardId) return null;

  socket.leave(roomName(boardId));
  socket.data.boardId = null;

  const state = rooms.get(boardId);
  if (!state) return null;

  if (state.clients.delete(socket.id)) {
    broadcastPresence(io, boardId, state);
  }
  return state;
}

export function cleanupRoom(boardId, state) {
  if (!boardId || !state) return;
  if (state.clients.size > 0 || state.failedSockets.size > 0) return;

  state.historyChain.finally(() => {
    if (rooms.get(boardId) === state && state.clients.size === 0 && !state.failedSockets.size) {
      rooms.delete(boardId);
    }
  });
}

export function leaveBoard(io, socket, boardId) {
  const state = removeClient(io, socket, boardId);
  if (!state) return;
  cleanupRoom(boardId, state);
}
