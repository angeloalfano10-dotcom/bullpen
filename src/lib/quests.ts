// The plan to a first dollar. A step only counts when something real happened.
import type { AgentId, State } from "./state";

export interface Quest {
  id: string;
  title: string;
  why: string;
  /** "task": the team writes it. "publish": your page goes live. "flyer": you make it. "signup": someone joins your list. "you": you tick it off. */
  kind: "setup" | "task" | "publish" | "flyer" | "signup" | "you";
  agent?: AgentId;
  brief?: string;
}

export const QUESTS: Quest[] = [
  { id: "business", title: "Choose your idea", why: "Everything else builds on it.", kind: "setup" },
  { id: "offer", title: "Settle your offer", why: "People pay for one clear thing at one clear price.", kind: "task", agent: "elena",
    brief: "Write a one-page offer: who it is for, the problem, exactly what version one does, the price, and a one-sentence pitch." },
  { id: "page", title: "Publish your page", why: "Collect emails before you build, to see if anyone wants it.", kind: "publish" },
  { id: "build", title: "Get your build instructions", why: "Paste them into an AI app builder and it makes the first version.", kind: "task", agent: "sam",
    brief: "Write a ready-to-paste prompt for an AI app builder (such as Lovable, Bolt or Claude Code) that builds version one of this product: who it is for, the screens, the data, sign-in, payment, and what to leave out. Put the prompt in one code block, then three short steps for using it." },
  { id: "ship", title: "Build the first version", why: "Small and working beats big and unfinished.", kind: "you" },
  { id: "prospects", title: "Find where your users are", why: "Go where they already talk.", kind: "task", agent: "marcus",
    brief: "Find up to 10 real online places (communities, forums, groups, directories, newsletters) where people who need this gather. For each give the name, why it fits, the rules about promoting, and the source link. List only what you found in search results." },
  { id: "outreach", title: "Write your launch post", why: "Short, honest and about their problem.", kind: "task", agent: "maya",
    brief: "Write a short launch post in three lengths, plus a friendly direct message. Use [square brackets] for anything the owner must fill in." },
  { id: "flyer", title: "Make a launch graphic", why: "Posts with a picture get seen.", kind: "flyer" },
  { id: "send", title: "Post it in three places", why: "Nothing happens until someone sees it.", kind: "you" },
  { id: "signup", title: "Get your first signup", why: "A real person wants it.", kind: "signup" },
  { id: "dollar", title: "Earn your first dollar", why: "Now it is a business.", kind: "you" },
];

/** Works on saved data or the copy the browser gets. */
export type Progressable = Pick<State, "business" | "page" | "tasks" | "checked" | "signups">;

export function isDone(state: Progressable, quest: Quest): boolean {
  if (quest.kind === "setup") return Boolean(state.business);
  if (quest.kind === "publish") return Boolean(state.page?.published);
  if (quest.kind === "signup") return state.signups.length > 0;
  if (quest.kind === "task") return state.tasks.some((t) => t.quest === quest.id && t.status === "done");
  return state.checked.includes(quest.id);
}

export function progress(state: Progressable) {
  return { done: QUESTS.filter((q) => isDone(state, q)).length, current: QUESTS.find((q) => !isDone(state, q)) };
}
