// The plan to a first paying client. A step only counts when something real happened.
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
  { id: "offer", title: "Settle your offer", why: "A shop owner should get it in one sentence.", kind: "task", agent: "elena",
    brief: "Write a one-page offer: which local businesses it is for, exactly what they get each month, the price in local currency, and a one-sentence pitch. Keep it plain." },
  { id: "build", title: "Learn to make your sample", why: "Owners buy what they can see.", kind: "task", agent: "sam",
    brief: "Write simple step-by-step instructions for making the free sample for one business in under 45 minutes using only public information: which free AI tools to open, the exact prompts to paste (in code blocks), and what the finished sample should look like." },
  { id: "ship", title: "Make your first sample", why: "Pick one real business and do it.", kind: "you" },
  { id: "page", title: "Publish your page", why: "Somewhere owners can check you out and ask for a sample.", kind: "publish" },
  { id: "prospects", title: "Find 30 businesses", why: "Real ones, near you.", kind: "task", agent: "marcus",
    brief: "Find up to 30 real local businesses in the owner's town that fit this offer. For each give the name, type, what looks weak in their public online presence, and the source link. List only what you found in search results; if you find fewer, say so." },
  { id: "outreach", title: "Get your messages", why: "Short, friendly, no pushing.", kind: "task", agent: "maya",
    brief: "Write the first message to send with a free sample, a gentle follow-up, and replies to 'how much?' and 'not now'. Suit the channel owners in this country answer. Use [square brackets] for anything the owner must fill in." },
  { id: "flyer", title: "Make a graphic", why: "Something good-looking to post or print.", kind: "flyer" },
  { id: "send", title: "Send 10 samples", why: "Nothing happens until someone sees it.", kind: "you" },
  { id: "signup", title: "Get your first enquiry", why: "Someone leaves their email on your page.", kind: "signup" },
  { id: "dollar", title: "Get your first paying client", why: "Now it is a business.", kind: "you" },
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
