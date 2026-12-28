import type * as React from "react";

/**
 * Standard WAI-ARIA roving keyboard navigation for role="tablist".
 * Supports ArrowLeft/ArrowRight (and ArrowUp/ArrowDown when vertical), Home, and End,
 * focusing the newly activated tab automatically.
 */
export function tablistKeyDown<T extends string>(
  event: React.KeyboardEvent<HTMLElement>,
  items: readonly T[],
  current: T,
  onSelect: (next: T) => void,
  vertical = false,
): void {
  const index = items.indexOf(current);
  if (index === -1 || items.length < 2) return;

  const prevKeys = vertical ? ["ArrowUp", "ArrowLeft"] : ["ArrowLeft"];
  const nextKeys = vertical ? ["ArrowDown", "ArrowRight"] : ["ArrowRight"];

  let nextIndex = -1;
  if (nextKeys.includes(event.key)) nextIndex = (index + 1) % items.length;
  else if (prevKeys.includes(event.key)) nextIndex = (index - 1 + items.length) % items.length;
  else if (event.key === "Home") nextIndex = 0;
  else if (event.key === "End") nextIndex = items.length - 1;
  else return;

  event.preventDefault();
  onSelect(items[nextIndex]);

  const tablist = event.currentTarget.closest('[role="tablist"]');
  const tabs = tablist?.querySelectorAll<HTMLElement>('[role="tab"]');
  tabs?.[nextIndex]?.focus();
}
