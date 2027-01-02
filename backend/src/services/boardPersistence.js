import { prisma } from "../lib/prisma.js";
import { discardRedoActions, insertAction, updateActionPayload } from "./actions.js";
import { saveBoardContent } from "./boards.js";

const RETRY_DELAY = 250;
const MAX_RETRY_DELAY = 5000;

function isTemporaryError(error) {
  return ["P1001", "P1002", "P1008", "P1017", "P2024", "P2034", "P2028"]
    .includes(error?.code) || error?.name === "PrismaClientInitializationError";
}

export async function persistWithRetry(save, onRetry) {
  let delay = RETRY_DELAY;
  for (;;) {
    try {
      return await save();
    } catch (error) {
      if (!isTemporaryError(error)) throw error;
      onRetry?.(error);
      await new Promise((resolve) => setTimeout(resolve, delay));
      delay = Math.min(delay * 2, MAX_RETRY_DELAY);
    }
  }
}

export function persistAction(boardId, content, action) {
  return prisma.$transaction(async (tx) => {
    await saveBoardContent(boardId, content, tx);
    await discardRedoActions(boardId, action.userId, tx);
    await insertAction(action, tx);
  });
}

export function persistHistory(boardId, content, updates) {
  return prisma.$transaction(async (tx) => {
    if (content) await saveBoardContent(boardId, content, tx);
    for (const { id, payload } of updates) {
      await updateActionPayload(id, payload, tx);
    }
  });
}
