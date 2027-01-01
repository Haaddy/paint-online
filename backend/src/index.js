import http from "node:http";
import cors from "cors";
import express from "express";
import { Server } from "socket.io";
import { boardsRouter } from "./routes/boards.js";
import { usersRouter } from "./routes/users.js";
import { registerBoardSocket } from "./socket.js";

const PORT = Number(process.env.PORT) || 4000;
const CLIENT_URL = process.env.CLIENT_URL || "http://localhost:5173";

const app = express();
app.use(cors({ origin: CLIENT_URL }));
app.use(express.json({ limit: "5mb" }));

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

app.use("/api/users", usersRouter);
app.use("/api/boards", boardsRouter);

app.use("/api", (_req, res) => {
  res.status(404).json({ error: "Not found." });
});

const httpServer = http.createServer(app);
const io = new Server(httpServer, {
  cors: { origin: CLIENT_URL },
  maxHttpBufferSize: 5_000_000,
});

registerBoardSocket(io);

httpServer.listen(PORT, () => {
  console.log(`API and Socket.IO listening on http://localhost:${PORT}`);
});
