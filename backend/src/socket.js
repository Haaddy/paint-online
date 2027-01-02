import { scheduleCommit } from "./realtime/commits.js";
import { handleUndoRedo } from "./realtime/history.js";
import { queueSocketEvent, runHistoryTransition } from "./realtime/queues.js";
import { getRoom } from "./realtime/rooms.js";
import { handleDisconnect, handleJoin } from "./realtime/session.js";
import { handleUpdate } from "./realtime/updates.js";

function sendAck(ack, result) {
  if (typeof ack === "function") ack(result);
}

function runEvent(socket, task, onError, ack) {
  queueSocketEvent(socket, task)
    .then((result) => sendAck(ack, result))
    .catch((error) => {
      console.error(onError.message, error);
      sendAck(ack, onError.ack);
    });
}

function handleUpdateEvent(io, socket, payload, ack) {
  return queueSocketEvent(socket, async () => {
    const state = getRoom(payload?.boardId);
    if (state) await state.transition;
    return handleUpdate(io, socket, payload);
  })
    .then((result) => sendAck(ack, result))
    .catch((error) => {
      console.error("Socket update failed:", error);
      sendAck(ack, { ok: false, error: "Couldn't sync the change." });
    });
}

function handleCommitEvent(io, socket, payload, ack) {
  queueSocketEvent(socket, async () => {
    if (!socket.data.boardId || payload?.boardId !== socket.data.boardId) {
      sendAck(ack, { ok: false, error: "Join the board first." });
      return;
    }
    // Queue persistence in board order while allowing live updates to continue.
    scheduleCommit(io, socket)
      .then(() => sendAck(ack, { ok: true }))
      .catch((error) => {
        console.error("Board commit failed:", error);
        socket.emit("board:error", { message: "Couldn't save the action." });
        sendAck(ack, { ok: false });
      });
  }).catch((error) => {
    console.error("Board commit failed:", error);
    socket.emit("board:error", { message: "Couldn't save the action." });
    sendAck(ack, { ok: false });
  });
}

function handleHistoryEvent(io, socket, payload, direction, ack) {
  const label = direction === "undo" ? "undo" : "redo";
  const failMessage = direction === "undo" ? "Couldn't undo the action." : "Couldn't redo the action.";

  queueSocketEvent(socket, () => {
    const state = getRoom(payload?.boardId);
    return state
      ? runHistoryTransition(state, () => handleUndoRedo(io, socket, payload, direction))
      : handleUndoRedo(io, socket, payload, direction);
  })
    .then((result) => sendAck(ack, result))
    .catch((error) => {
      console.error(`Socket ${label} failed:`, error);
      sendAck(ack, { ok: false, error: failMessage });
    });
}

export function registerBoardSocket(io) {
  io.on("connection", (socket) => {
    socket.data.pending = null;
    socket.data.eventChain = Promise.resolve();

    socket.on("board:join", (payload, ack) => {
      runEvent(
        socket,
        () => handleJoin(io, socket, payload),
        { message: "Socket join failed:", ack: { ok: false, error: "Couldn't open the board." } },
        ack,
      );
    });

    socket.on("board:update", (payload, ack) => {
      handleUpdateEvent(io, socket, payload, ack);
    });

    socket.on("board:commit", (payload, ack) => {
      handleCommitEvent(io, socket, payload, ack);
    });

    socket.on("board:undo", (payload, ack) => {
      handleHistoryEvent(io, socket, payload, "undo", ack);
    });

    socket.on("board:redo", (payload, ack) => {
      handleHistoryEvent(io, socket, payload, "redo", ack);
    });

    socket.on("disconnect", () => {
      handleDisconnect(io, socket);
    });
  });
}
