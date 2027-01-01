import { Router } from "express";
import { httpError } from "../lib/httpError.js";
import { isUuid, parseNickname } from "../lib/validation.js";
import { createUser, getUserById, updateUserNickname } from "../services/users.js";

export const usersRouter = Router();

usersRouter.post("/", async (req, res) => {
  const { value: nickname, error } = parseNickname(req.body?.nickname);
  if (error) return httpError(res, 400, error);
  const user = await createUser(nickname);
  res.status(201).json(user);
});

usersRouter.get("/:id", async (req, res) => {
  if (!isUuid(req.params.id)) return httpError(res, 400, "Invalid user id.");
  const user = await getUserById(req.params.id);
  if (!user) return httpError(res, 404, "User not found.");
  res.json(user);
});

usersRouter.patch("/:id", async (req, res) => {
  if (!isUuid(req.params.id)) return httpError(res, 400, "Invalid user id.");
  const { value: nickname, error } = parseNickname(req.body?.nickname);
  if (error) return httpError(res, 400, error);
  const user = await updateUserNickname(req.params.id, nickname);
  if (!user) return httpError(res, 404, "User not found.");
  res.json(user);
});
