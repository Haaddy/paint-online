import { useCallback, useEffect, useRef, useState } from "react";
import boardsAPI from "../api/boardsAPI";

const REFRESH_INTERVAL_MS = 2 * 60 * 1000;

export function useBoards(currentUser) {
  const [boards, setBoards] = useState([]);
  const [status, setStatus] = useState("loading");
  const [isRefreshing, setIsRefreshing] = useState(false);
  const requestIdRef = useRef(0);
  const refreshingRef = useRef(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const loadBoards = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    refreshingRef.current = false;
    setIsRefreshing(false);
    setStatus("loading");
    try {
      const data = await boardsAPI.getAll();
      if (!Array.isArray(data)) throw new Error("Failed to load boards");
      if (!mountedRef.current || requestId !== requestIdRef.current) return;
      setBoards(data);
      setStatus("ready");
    } catch {
      if (!mountedRef.current || requestId !== requestIdRef.current) return;
      setStatus("error");
    }
  }, []);

  const refreshBoards = useCallback(async () => {
    if (refreshingRef.current) return;
    refreshingRef.current = true;
    setIsRefreshing(true);
    const requestId = ++requestIdRef.current;
    try {
      const data = await boardsAPI.getAll();
      if (!Array.isArray(data)) throw new Error("Failed to load boards");
      if (!mountedRef.current || requestId !== requestIdRef.current) return;
      setBoards(data);
      setStatus("ready");
    } catch {
      // Keep showing the current list when a background refresh fails.
    } finally {
      if (mountedRef.current && requestId === requestIdRef.current) {
        refreshingRef.current = false;
        setIsRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    loadBoards();
  }, [loadBoards]);

  useEffect(() => {
    function refreshWhenVisible() {
      if (document.visibilityState === "visible") refreshBoards();
    }

    const timer = window.setInterval(refreshWhenVisible, REFRESH_INTERVAL_MS);
    document.addEventListener("visibilitychange", refreshWhenVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, [refreshBoards]);

  useEffect(() => {
    setBoards((previous) => previous.map((board) =>
      board.creator?.id === currentUser.id
        ? { ...board, creator: { ...board.creator, nickname: currentUser.nickname } }
        : board,
    ));
  }, [currentUser.id, currentUser.nickname]);

  return { boards, status, loadBoards, refreshBoards, isRefreshing };
}
