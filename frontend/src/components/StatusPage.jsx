import { Link } from "react-router-dom";
import { BrandWordmark } from "./Brand";

export function StatusPage({ title, message, action }) {
  return (
    <div className="app-canvas flex min-h-screen flex-col">
      <header className="mx-auto flex h-16 w-full max-w-[1200px] items-center px-5 sm:px-8">
        <Link
          to="/"
          aria-label="paint-online home"
          className="inline-flex rounded-[8px] outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
        >
          <BrandWordmark />
        </Link>
      </header>

      <main className="flex flex-1 items-center justify-center px-5 pb-16 pt-6 sm:px-8">
        <div className="w-full max-w-[420px] text-center">
          <h1 className="font-display text-[26px] font-semibold leading-tight tracking-[-0.02em] text-white text-balance">
            {title}
          </h1>
          <p className="mx-auto mt-3 max-w-[38ch] text-[15px] leading-relaxed text-white/65">
            {message}
          </p>
          <div className="mt-6 flex justify-center">{action}</div>
        </div>
      </main>
    </div>
  );
}
