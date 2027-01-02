import { isUuid } from "../lib/validation.js";
import { getHistorySummary } from "../services/actions.js";
import { getUserById } from "../services/users.js";
import { scheduleCommit } from "./commits.js";
import { queueSocketEvent, withHistoryLock } from "./queues.js";
import {
  addClient,
  cleanupRoom,
  getOrCreateRoom,
  getRoom,
  leaveBoard,
  presencePayload,
  removeClient,
  roomContent,
} from "./rooms.js";

async function switchSocketBoard(io, socket, nextBoardId) {
  const previousBoardId = socket.data.boardId;
  if (!previousBoardId || previousBoardId === nextBoardId) return;

  await getRoom(previousBoardId)?.historyChain;
  await scheduleCommit(io, socket);
  leaveBoard(io, socket, previousBoardId);
}

export async function handleJoin(io, socket, payload) {
  const userId = socket.handshake.auth?.userId;
  const boardId = payload?.boardId;

  if (!isUuid(userId)) return { ok: false, error: "Invalid user id." };
  if (!isUuid(boardId)) return { ok: false, error: "Invalid board id." };

  const user = await getUserById(userId);
  if (!user) return { ok: false, error: "User not found." };

  const room = await getOrCreateRoom(boardId);
  if (!room) return { ok: false, error: "Board not found." };

  await switchSocketBoard(io, socket, boardId);
  const state = addClient(io, socket, boardId, userId) ?? room;

  const history = await withHistoryLock(state, () =>
    getHistorySummary(boardId, userId),
  );

  return {
    ok: true,
    content: roomContent(state),
    revision: state.revision,
    savedRevision: state.savedRevision,
    history,
    presence: presencePayload(state),
  };
}

export function handleDisconnect(io, socket) {
  const boardId = socket.data.boardId;
  const state = removeClient(io, socket, boardId);

  queueSocketEvent(socket, async () => {
    try {
      await state?.historyChain;
      await scheduleCommit(io, socket);
    } catch (error) {
      console.error("Disconnected action could not be saved:", error);
    } finally {
      cleanupRoom(boardId, state);
    }
  });
}
