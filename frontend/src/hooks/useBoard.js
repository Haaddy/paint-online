import { useCallback, useEffect, useState } from "react";
import boardsAPI from "../api/boardsAPI";

export function useBoard(boardId) {
  const [board, setBoard] = useState(null);
  const [status, setStatus] = useState("loading");
  const [reloadKey, setReloadKey] = useState(0);
  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  useEffect(() => {
    let cancelled = false;
    setStatus("loading");
    boardsAPI.getById(boardId)
      .then((data) => {
        if (cancelled) return;
        setBoard(data);
        setStatus("ready");
      })
      .catch((error) => {
        if (cancelled) return;
        setBoard(null);
        setStatus(error.status === 404 || error.status === 400 ? "missing" : "error");
      });
    return () => { cancelled = true; };
  }, [boardId, reloadKey]);

  return { board, status, reload };
}
