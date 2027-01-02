import { stripTextElements } from "./elements.js";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value) {
  return typeof value === "string" && UUID_RE.test(value);
}

export function parseNickname(raw) {
  const nickname = typeof raw === "string" ? raw.trim() : "";
  if (!nickname) return { error: "Enter a nickname." };
  if ([...nickname].length > 50) {
    return { error: "Nicknames can be up to 50 characters." };
  }
  return { value: nickname };
}

export function parseBoardName(raw) {
  const name = typeof raw === "string" ? raw.trim() : "";
  if (!name) return { error: "Enter a board name." };
  if ([...name].length > 100) {
    return { error: "Board names can be up to 100 characters." };
  }
  return { value: name };
}

export function parseContent(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { error: "Invalid board content." };
  }
  if (raw.elements !== undefined && !Array.isArray(raw.elements)) {
    return { error: "Invalid board content." };
  }
  if (raw.elements === undefined) return { value: raw };
  return { value: { ...raw, elements: stripTextElements(raw.elements) } };
}
