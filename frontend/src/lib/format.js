const relativeTime = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

export function getInitial(nickname = "") {
  const first = Array.from(nickname.trim())[0];
  return first ? first.toUpperCase() : "?";
}

export function pickAvatarTone(nickname = "") {
  const tones = [
    { background: "#ffe1d6", color: "#7a2a16" },
    { background: "#e4dbff", color: "#3a1a8f" },
    { background: "#d9f0e4", color: "#1e5c43" },
    { background: "#ffefc4", color: "#6b4a05" },
    { background: "#d8e8ff", color: "#1f4587" },
    { background: "#f6d9ee", color: "#7a245c" },
  ];

  let hash = 0;
  for (const char of nickname) {
    hash = (hash * 31 + char.codePointAt(0)) >>> 0;
  }

  return tones[hash % tones.length];
}

export function formatRelativeTime(isoDate) {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "";

  const diffSeconds = Math.round((date.getTime() - Date.now()) / 1000);
  const abs = Math.abs(diffSeconds);

  if (abs < 45) return "just now";
  if (abs < 3600) return relativeTime.format(Math.round(diffSeconds / 60), "minute");
  if (abs < 86400) return relativeTime.format(Math.round(diffSeconds / 3600), "hour");
  if (abs < 86400 * 7) return relativeTime.format(Math.round(diffSeconds / 86400), "day");

  const sameYear = date.getFullYear() === new Date().getFullYear();
  return date.toLocaleDateString("en", {
    month: "short",
    day: "numeric",
    ...(sameYear ? {} : { year: "numeric" }),
  });
}

export function formatFullDate(isoDate) {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("en", { dateStyle: "medium", timeStyle: "short" });
}
