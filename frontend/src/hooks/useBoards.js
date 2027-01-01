import { useCallback, useEffect, useState } from "react";
import boardsAPI from "../api/boardsAPI";

export function useBoards(currentUser) {
  const [boards, setBoards] = useState([]);
  const [status, setStatus] = useState("loading");

  const loadBoards = useCallback(async () => {
    setStatus("loading");
    try {
      const data = await boardsAPI.getAll();
      if (!Array.isArray(data)) throw new Error("Failed to load boards");
      setBoards(data);
      setStatus("ready");
    } catch {
      setStatus("error");
    }
  }, []);

  useEffect(() => {
    loadBoards();
  }, [loadBoards]);

  useEffect(() => {
    setBoards((previous) => previous.map((board) =>
      board.creator?.id === currentUser.id
        ? { ...board, creator: { ...board.creator, nickname: currentUser.nickname } }
        : board,
    ));
  }, [currentUser.id, currentUser.nickname]);

  return { boards, status, loadBoards };
}
