import { useCallback, useState } from "react";
import usersAPI from "../api/usersAPI";

export function useCurrentUser() {
  const [currentUser, setCurrentUser] = useState(null);

  const enter = useCallback(async (nickname) => {
    const user = await usersAPI.create(nickname);
    setCurrentUser(user);
    return user;
  }, []);

  const rename = useCallback(async (nickname) => {
    if (!currentUser) throw new Error("No active user.");
    const user = await usersAPI.update(currentUser.id, nickname);
    setCurrentUser(user);
    return user;
  }, [currentUser]);

  return { currentUser, enter, rename };
}
