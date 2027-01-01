import { Link } from "react-router-dom";
import { BoardPreview } from "./BoardPreview";
import { UserAvatar } from "./UserAvatar";

export function BoardCard({ board }) {
  const creatorName = board.creator?.nickname ?? "Unknown";

  return (
    <li>
      <Link
        to={`/board/${board.id}`}
        className="group block rounded-[12px] outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
      >
        <div className="aspect-[4/3] overflow-hidden rounded-[12px] bg-paper ring-1 ring-white/10 transition duration-150 group-hover:ring-white/35 motion-reduce:transition-none">
          <BoardPreview content={board.content} />
        </div>

        <div className="mt-3 px-0.5">
          <h2 className="truncate text-[15px] font-medium leading-snug text-white/90 transition-colors duration-150 group-hover:text-white motion-reduce:transition-none">
            {board.name}
          </h2>
          <div className="mt-1.5 flex min-w-0 items-center gap-1.5 text-[13px] leading-none text-white/50">
            <UserAvatar user={board.creator ?? { nickname: creatorName }} size="xs" />
            <span className="truncate">{creatorName}</span>
          </div>
        </div>
      </Link>
    </li>
  );
}
