// A fix counts once it is live in the real world, not when a draft exists.
import type { Fix, State } from "./state";

type Progressable = Pick<State, "page" | "checked" | "fixes">;

export const isDone = (state: Progressable, fix: Fix) => (fix.kind === "page" ? Boolean(state.page?.published) : state.checked.includes(fix.id));

export function progress(state: Progressable) {
  return { done: state.fixes.filter((f) => isDone(state, f)).length, current: state.fixes.find((f) => !isDone(state, f)) };
}
