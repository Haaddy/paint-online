import { useEffect, useRef } from "react";
import { io } from "socket.io-client";

export function useBoardSocket({ boardId, userId, handlersRef }) {
  const socketRef = useRef(null);
  const joinedRef = useRef(false);

  useEffect(() => {
    if (!boardId || !userId) return undefined;

    const apiUrl = import.meta.env.VITE_API_URL;
    const socketUrl =
      apiUrl && apiUrl.startsWith("http") ? new URL(apiUrl).origin : null;
    const options = { auth: { userId }, autoConnect: false };
    const socket = socketUrl ? io(socketUrl, options) : io(options);
    socketRef.current = socket;
    let disposed = false;

    function handleConnect() {
      socket.emit("board:join", { boardId }, (ack) => {
        if (disposed) return;
        if (!ack?.ok) {
          handlersRef.current?.onError();
          return;
        }

        joinedRef.current = true;
        if (ack.history) handlersRef.current?.onHistory(ack.history);
        if (ack.presence) handlersRef.current?.onPresence?.(ack.presence.count ?? 0);
        handlersRef.current?.onJoined(ack);
      });
    }

    function handleUpdate(payload) {
      if (payload?.boardId === boardId) handlersRef.current?.onUpdate(payload);
    }

    function handleSaved(payload) {
      if (payload?.boardId === boardId) handlersRef.current?.onSaved(payload);
    }

    function handleHistory(payload) {
      if (payload?.boardId === boardId) handlersRef.current?.onHistory(payload);
    }

    function handlePresence(payload) {
      if (payload?.boardId !== boardId) return;
      handlersRef.current?.onPresence?.(payload.count ?? 0);
    }

    function handleError() {
      handlersRef.current?.onError();
    }

    function handleDisconnect() {
      joinedRef.current = false;
      handlersRef.current?.onPresence?.(0);
      handlersRef.current?.onDisconnect();
    }

    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);
    socket.on("board:update", handleUpdate);
    socket.on("board:saved", handleSaved);
    socket.on("board:history", handleHistory);
    socket.on("board:presence", handlePresence);
    socket.on("board:error", handleError);
    socket.connect();

    return () => {
      disposed = true;
      joinedRef.current = false;
      socket.removeAllListeners();
      const needsFlush = handlersRef.current?.beforeDisconnect(socket);
      if (needsFlush) window.setTimeout(() => socket.disconnect(), 200);
      else socket.disconnect();
      socketRef.current = null;
    };
  }, [boardId, userId, handlersRef]);

  return { socketRef, joinedRef };
}
