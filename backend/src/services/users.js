import { prisma } from "../lib/prisma.js";

const publicUser = { id: true, nickname: true, createdAt: true };

export function createUser(nickname) {
  return prisma.user.create({
    data: { nickname },
    select: publicUser,
  });
}

export function getUserById(id) {
  return prisma.user.findUnique({
    where: { id },
    select: publicUser,
  });
}

export async function updateUserNickname(id, nickname) {
  const exists = await prisma.user.findUnique({
    where: { id },
    select: { id: true },
  });
  if (!exists) return null;

  return prisma.user.update({
    where: { id },
    data: { nickname },
    select: publicUser,
  });
}
