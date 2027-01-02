import { Prisma } from "@prisma/client";
import { prisma } from "../lib/prisma.js";

const IGNORED_KEYS = new Set(["version", "versionNonce", "updated", "index"]);
const GEOMETRY_KEYS = new Set(["x", "y", "angle"]);
const RESIZE_KEYS = new Set([
  "x",
  "y",
  "width",
  "height",
  "angle",
  "points",
  "strokeWidth",
]);

const TYPE_LABELS = {
  rectangle: "rectangle",
  diamond: "diamond",
  ellipse: "ellipse",
  arrow: "arrow",
  line: "line",
  freedraw: "freehand",
  text: "text",
  image: "image",
  frame: "frame",
  magicframe: "frame",
  embeddable: "embed",
};

function canonicalize(value) {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (value && typeof value === "object") {
    const result = {};
    for (const key of Object.keys(value).sort()) {
      result[key] = canonicalize(value[key]);
    }
    return result;
  }
  return value;
}

export function stableStringify(value) {
  return JSON.stringify(canonicalize(value));
}

export function snapshotElement(element) {
  if (!element || element.isDeleted) return null;
  return structuredClone(element);
}

export function semanticElementKey(element) {
  if (!element || element.isDeleted) return null;
  const rest = {};
  for (const [key, value] of Object.entries(element)) {
    if (!IGNORED_KEYS.has(key)) rest[key] = value;
  }
  rest.isDeleted = false;
  return stableStringify(rest);
}

export function elementsEqual(left, right) {
  return semanticElementKey(left) === semanticElementKey(right);
}

function randomNonce() {
  return Math.floor(Math.random() * 2147483647);
}

function nextVersion(current, snapshot) {
  return (
    Math.max(current?.version ?? 0, snapshot?.version ?? 0) + 1
  );
}

export function restoreElementState(snapshot, current) {
  return {
    ...snapshot,
    isDeleted: false,
    index: current?.index ?? snapshot?.index,
    version: nextVersion(current, snapshot),
    versionNonce: randomNonce(),
    updated: Date.now(),
  };
}

export function deleteElementState(current, fallback) {
  const base = current ?? fallback;
  return {
    ...base,
    isDeleted: true,
    version: nextVersion(current, fallback),
    versionNonce: randomNonce(),
    updated: Date.now(),
  };
}

function elementLabel(element) {
  return TYPE_LABELS[element?.type] ?? "element";
}

function changeKind(change) {
  if (!change.before && change.after) return "create";
  if (change.before && !change.after) return "delete";
  return "update";
}

function changedKeys(before, after) {
  const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
  const changed = [];
  for (const key of keys) {
    if (IGNORED_KEYS.has(key)) continue;
    if (stableStringify(before[key]) !== stableStringify(after[key])) {
      changed.push(key);
    }
  }
  return changed;
}

function updateTitle(before, after, label) {
  if (before?.text !== after?.text) return "Edited text";

  const keys = changedKeys(before, after);
  if (keys.length > 0 && keys.every((key) => GEOMETRY_KEYS.has(key))) {
    return `Moved ${label}`;
  }
  if (keys.length > 0 && keys.every((key) => RESIZE_KEYS.has(key))) {
    return `Resized ${label}`;
  }
  return `Edited ${label}`;
}

export function deriveActionMeta(changes) {
  const kinds = changes.map(changeKind);
  const uniqueKinds = new Set(kinds);

  let type = "mixed";
  if (uniqueKinds.size === 1) type = [...uniqueKinds][0];

  let title;
  if (changes.length === 1) {
    const change = changes[0];
    const kind = kinds[0];
    const element = change.after ?? change.before;
    const label = elementLabel(element);

    if (kind === "create") {
      title = label === "text" ? "Added text" : `Drew ${label}`;
    } else if (kind === "delete") {
      title = `Deleted ${label}`;
    } else {
      title = updateTitle(change.before, change.after, label);
    }
  } else if (kinds.every((kind) => kind === "create")) {
    title = `Drew ${changes.length} elements`;
  } else if (kinds.every((kind) => kind === "delete")) {
    title = `Deleted ${changes.length} elements`;
  } else {
    title = `Edited ${changes.length} elements`;
  }

  return { type, title: title.slice(0, 100) };
}

function actionStatus(action) {
  return action.payload?.status ?? "applied";
}

export function pickUndoTarget(actions) {
  return actions.find((action) => actionStatus(action) === "applied") ?? null;
}

export function pickRedoTarget(actions) {
  const undone = actions.filter(
    (action) => actionStatus(action) === "undone",
  );
  undone.sort((left, right) => {
    const leftAt = Number(left.payload?.undoneAt ?? 0);
    const rightAt = Number(right.payload?.undoneAt ?? 0);
    if (leftAt !== rightAt) return rightAt - leftAt;
    return new Date(left.createdAt) - new Date(right.createdAt);
  });
  return undone[0] ?? null;
}

export function buildHistory(actions) {
  const undoAction = pickUndoTarget(actions);
  const redoAction = pickRedoTarget(actions);
  return {
    canUndo: Boolean(undoAction),
    undoTitle: undoAction?.title ?? null,
    canRedo: Boolean(redoAction),
    redoTitle: redoAction?.title ?? null,
  };
}

export function createAction(data) {
  return prisma.action.create({ data });
}

export function insertAction(data, db = prisma) {
  // The caller supplies a stable id so retrying a committed transaction is safe.
  return db.action.createMany({ data: [data], skipDuplicates: true });
}

export function getHistoryPage(boardId, userId, direction, offset = 0, limit = 32) {
  const status = direction === "undo" ? "applied" : "undone";
  const order = direction === "undo"
    ? Prisma.sql`created_at DESC, id DESC`
    : Prisma.sql`COALESCE((payload->>'undoneAt')::bigint, 0) DESC, created_at ASC, id ASC`;
  return prisma.$queryRaw`
    SELECT id, board_id AS "boardId", user_id AS "userId", type, title, payload,
      created_at AS "createdAt"
    FROM actions
    WHERE board_id = ${boardId}::uuid AND user_id = ${userId}::uuid
      AND COALESCE(payload->>'status', 'applied') = ${status}
    ORDER BY ${order}
    LIMIT ${limit} OFFSET ${offset}
  `;
}

export async function getHistorySummary(boardId, userId) {
  const [undo, redo] = await Promise.all([
    getHistoryPage(boardId, userId, "undo", 0, 1),
    getHistoryPage(boardId, userId, "redo", 0, 1),
  ]);
  return {
    canUndo: Boolean(undo[0]),
    undoTitle: undo[0]?.title ?? null,
    canRedo: Boolean(redo[0]),
    redoTitle: redo[0]?.title ?? null,
  };
}

export function discardRedoActions(boardId, userId, db = prisma) {
  return db.$executeRaw`
    UPDATE actions
    SET payload = jsonb_set(payload, '{status}', '"discarded"'::jsonb)
    WHERE board_id = ${boardId}::uuid AND user_id = ${userId}::uuid
      AND payload->>'status' = 'undone'
  `;
}

export function getActionsForUser(boardId, userId) {
  return prisma.action.findMany({
    where: { boardId, userId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
  });
}

export function updateActionPayload(id, payload, db = prisma) {
  return db.action.update({
    where: { id },
    data: { payload },
  });
}

export async function discardUndoneActions(boardId, userId) {
  const actions = await getActionsForUser(boardId, userId);
  const undone = actions.filter(
    (action) => actionStatus(action) === "undone",
  );
  for (const action of undone) {
    await updateActionPayload(action.id, {
      ...action.payload,
      status: "discarded",
    });
  }
}
