export function stripTextElements(elements) {
  if (!Array.isArray(elements)) return [];

  let changed = false;
  const removedIds = new Set();

  for (const element of elements) {
    if (element?.type === "text") {
      changed = true;
      if (typeof element.id === "string") removedIds.add(element.id);
    }
  }

  const result = [];
  for (const element of elements) {
    if (element?.type === "text") continue;

    const boundElements = Array.isArray(element?.boundElements)
      ? element.boundElements
      : null;
    if (!boundElements) {
      result.push(element);
      continue;
    }

    const nextBound = boundElements.filter(
      (bound) =>
        bound?.type !== "text" &&
        !(typeof bound?.id === "string" && removedIds.has(bound.id)),
    );
    if (nextBound.length === boundElements.length) {
      result.push(element);
      continue;
    }

    changed = true;
    result.push({
      ...element,
      boundElements: nextBound.length > 0 ? nextBound : null,
    });
  }

  return changed ? result : elements;
}
