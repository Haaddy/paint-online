import { useEffect, useRef } from "react";
import { io } from "socket.io-client";

export function useBoardSocket({ boardId, userId, handlersRef }) {
  const socketRef = useRef(null);
  const joinedRef = useRef(false);

  useEffect(() => {
    if (!boardId || !userId) return undefined;

    const socket = io({ auth: { userId }, autoConnect: false });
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

    function handleError() {
      handlersRef.current?.onError();
    }

    function handleDisconnect() {
      joinedRef.current = false;
      handlersRef.current?.onDisconnect();
    }

    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);
    socket.on("board:update", handleUpdate);
    socket.on("board:saved", handleSaved);
    socket.on("board:history", handleHistory);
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
