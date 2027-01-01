import { useEffect, useRef, useState } from "react";
import { BrandLockup } from "./Brand";
import { Button } from "./ui/Button";
import { Spinner } from "./ui/Spinner";
import { TextField } from "./ui/TextField";

export function NicknameGate({ enter }) {
  const [nickname, setNickname] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => {
    document.title = "Welcome — Kletka";
    inputRef.current?.focus();
  }, []);

  async function handleSubmit(event) {
    event.preventDefault();
    const value = nickname.trim();
    if (!value) {
      setError("Enter a nickname.");
      inputRef.current?.focus();
      return;
    }

    setIsSubmitting(true);
    setError("");
    try {
      await enter(value);
    } catch (submitError) {
      setError(
        submitError instanceof Error ? submitError.message : "Couldn't save your name. Try again.",
      );
      setIsSubmitting(false);
    }
  }

  return (
    <div className="app-canvas flex min-h-screen flex-col">
      <header className="mx-auto flex h-16 w-full max-w-[1200px] items-center px-5 sm:px-8">
        <BrandLockup />
      </header>

      <main className="flex flex-1 items-center justify-center px-5 pb-16 pt-6 sm:px-8">
        <div className="w-full max-w-[420px] rounded-[20px] bg-paper p-6 shadow-panel sm:p-8">
          <h1 className="font-display text-[24px] font-semibold leading-[1.2] tracking-[-0.02em] text-ink text-balance">
            What should we call you?
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-muted">
            This name shows on every board. No account needed — you can change it later.
          </p>

          <form onSubmit={handleSubmit} noValidate className="mt-6">
            <TextField
              ref={inputRef}
              id="nickname"
              label="Nickname"
              placeholder="e.g. Mila"
              value={nickname}
              onChange={(event) => {
                setNickname(event.target.value);
                if (error) setError("");
              }}
              maxLength={50}
              autoComplete="nickname"
              spellCheck="false"
              error={error}
              disabled={isSubmitting}
            />
            <Button type="submit" size="lg" className="mt-5 h-11 w-full" disabled={isSubmitting}>
              {isSubmitting ? <Spinner size={16} /> : null}
              {isSubmitting ? "Starting…" : "Start drawing"}
            </Button>
          </form>
        </div>
      </main>
    </div>
  );
}
