import { Route, Routes } from "react-router-dom";
import { NicknameGate } from "./components/NicknameGate";
import { useCurrentUser } from "./hooks/useCurrentUser";
import { BoardPage } from "./pages/BoardPage";
import { BoardsPage } from "./pages/BoardsPage";
import { NotFoundPage } from "./pages/NotFoundPage";

export default function App() {
  const { currentUser, enter, rename } = useCurrentUser();
  if (!currentUser) return <NicknameGate enter={enter} />;

  return (
    <Routes>
      <Route path="/" element={<BoardsPage currentUser={currentUser} rename={rename} />} />
      <Route path="/board/:boardId" element={<BoardPage currentUser={currentUser} rename={rename} />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
