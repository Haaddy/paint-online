import { stripTextElements } from "../lib/elements.js";
import { recordPendingChanges } from "./commits.js";
import { getRoom, roomName } from "./rooms.js";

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

  return { value: stripTextElements(raw) };
}

function collectAcceptedElements(state, elements) {
  const accepted = [];
  for (const element of elements) {
    if (!isNewerElement(element, state.elements.get(element.id))) continue;
    state.elements.set(element.id, element);
    accepted.push(element);
  }
  return accepted;
}

export function handleUpdate(io, socket, payload) {
  const boardId = payload?.boardId;
  if (!socket.data.boardId || socket.data.boardId !== boardId) {
    return { ok: false, error: "Join the board first." };
  }

  const { value: elements, error } = parseElements(payload?.elements);
  if (error) return { ok: false, error };

  const state = getRoom(boardId);
  if (!state) return { ok: false, error: "Board is not open." };

  const accepted = collectAcceptedElements(state, elements);
  if (accepted.length === 0) {
    return { ok: true, revision: state.revision };
  }

  state.revision += 1;
  const revision = state.revision;
  recordPendingChanges(socket, boardId, accepted, revision);

  socket.to(roomName(boardId)).emit("board:update", {
    boardId,
    elements: accepted,
    revision,
  });
  return { ok: true, revision };
}
