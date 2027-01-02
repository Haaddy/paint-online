import { prisma } from "../lib/prisma.js";

const creator = { select: { id: true, nickname: true } };
const EMPTY_CONTENT = {
  type: "excalidraw",
  version: 2,
  source: "paint-online",
  elements: [],
  appState: {},
  files: {},
};

export function getBoards() {
  return prisma.board.findMany({
    orderBy: { updatedAt: "desc" },
    include: { creator },
  });
}

export async function createBoard(name, createdBy) {
  const user = await prisma.user.findUnique({
    where: { id: createdBy },
    select: { id: true },
  });
  if (!user) return null;
  return prisma.board.create({
    data: { name, createdBy, content: EMPTY_CONTENT },
    include: { creator },
  });
}

export function getBoardById(id) {
  return prisma.board.findUnique({
    where: { id },
    include: { creator },
  });
}

export async function updateBoard(id, data) {
  try {
    return await prisma.board.update({
      where: { id },
      data,
      include: { creator },
    });
  } catch (error) {
    if (error?.code === "P2025") return null;
    throw error;
  }
}

export function saveBoardContent(id, content, db = prisma) {
  return db.board.update({
    where: { id },
    data: { content },
    select: { id: true, updatedAt: true },
  });
}

export async function removeBoard(id) {
  const result = await prisma.board.deleteMany({ where: { id } });
  return result.count > 0;
}
