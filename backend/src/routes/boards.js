import { Router } from "express";
import { httpError } from "../lib/httpError.js";
import { isUuid, parseBoardName, parseContent } from "../lib/validation.js";
import {
  createBoard,
  getBoardById,
  getBoards,
  removeBoard,
  updateBoard,
} from "../services/boards.js";

export const boardsRouter = Router();

boardsRouter.get("/", async (_req, res) => {
  res.json(await getBoards());
});

boardsRouter.post("/", async (req, res) => {
  const { value: name, error } = parseBoardName(req.body?.name);
  if (error) return httpError(res, 400, error);
  if (!isUuid(req.body?.createdBy)) return httpError(res, 400, "Invalid user id.");
  const board = await createBoard(name, req.body.createdBy);
  if (!board) return httpError(res, 404, "User not found.");
  res.status(201).json(board);
});

boardsRouter.get("/:id", async (req, res) => {
  if (!isUuid(req.params.id)) return httpError(res, 400, "Invalid board id.");
  const board = await getBoardById(req.params.id);
  if (!board) return httpError(res, 404, "Board not found.");
  res.json(board);
});

boardsRouter.patch("/:id", async (req, res) => {
  if (!isUuid(req.params.id)) return httpError(res, 400, "Invalid board id.");
  const data = {};
  if (req.body?.name !== undefined) {
    const { value: name, error } = parseBoardName(req.body.name);
    if (error) return httpError(res, 400, error);
    data.name = name;
  }
  if (req.body?.content !== undefined) {
    const { value: content, error } = parseContent(req.body.content);
    if (error) return httpError(res, 400, error);
    data.content = content;
  }
  if (Object.keys(data).length === 0) {
    return httpError(res, 400, "Nothing to update.");
  }
  const board = await updateBoard(req.params.id, data);
  if (!board) return httpError(res, 404, "Board not found.");
  res.json(board);
});

boardsRouter.delete("/:id", async (req, res) => {
  if (!isUuid(req.params.id)) return httpError(res, 400, "Invalid board id.");
  const removed = await removeBoard(req.params.id);
  if (!removed) return httpError(res, 404, "Board not found.");
  res.status(204).end();
});
