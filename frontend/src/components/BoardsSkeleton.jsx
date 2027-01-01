const SHIMMER = "animate-pulse rounded-full bg-white/10 motion-reduce:animate-none";

export function BoardsSkeleton() {
  return (
    <div role="status" aria-live="polite">
      <span className="sr-only">Loading boards…</span>
      <ul
        className="grid grid-cols-1 gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
        aria-hidden="true"
      >
        {Array.from({ length: 8 }, (_, index) => (
          <li key={index}>
            <div className="aspect-[4/3] animate-pulse rounded-[12px] bg-white/10 motion-reduce:animate-none" />
            <div className={`mt-3 h-4 w-2/3 ${SHIMMER}`} />
            <div className="mt-2.5 flex items-center gap-1.5">
              <div className={`h-5 w-5 ${SHIMMER}`} />
              <div className={`h-3 w-20 ${SHIMMER}`} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
