// The plan to a first paying customer. A step only counts when something real happened.
import type { AgentId, State } from "./state";

export interface Quest {
  id: string;
  title: string;
  why: string;
  /** "task": the team writes it. "publish": your page goes live. "flyer": you make it. "you": you do it and tick it off. */
  kind: "setup" | "task" | "publish" | "flyer" | "you";
  agent?: AgentId;
  brief?: string;
}

export const QUESTS: Quest[] = [
  { id: "business", title: "Choose your business", why: "Everything else builds on it.", kind: "setup" },
  {
    id: "offer",
    title: "Settle your offer",
    why: "People buy one clear thing at one clear price.",
    kind: "task",
    agent: "elena",
    brief: "Write a one-page offer: who it is for, the problem, exactly what they get, the price, and a one-sentence pitch to say out loud.",
  },
  { id: "page", title: "Publish your page", why: "Somewhere to send people who are interested.", kind: "publish" },
  { id: "flyer", title: "Make your flyer", why: "Something to post online, hand out or pin up.", kind: "flyer" },
  {
    id: "prospects",
    title: "Find people to contact",
    why: "Real names beat a big audience.",
    kind: "task",
    agent: "marcus",
    brief: "Find up to 10 real local businesses or places to find buyers for this offer. For each give the name, why they fit, how to reach them and the source link. List only what you found in search results.",
  },
  {
    id: "outreach",
    title: "Write your first message",
    why: "A good message is short and about them.",
    kind: "task",
    agent: "maya",
    brief: "Write a short first message (email and text versions), plus one follow-up. Use [square brackets] for anything the owner must fill in.",
  },
  { id: "send", title: "Send it to 10 people", why: "Nothing happens until someone hears from you.", kind: "you" },
  { id: "reply", title: "Get your first reply", why: "A reply, even a no, tells you what to fix.", kind: "you" },
  { id: "dollar", title: "Earn your first dollar", why: "Now it is a business.", kind: "you" },
];

export function isDone(state: State, quest: Quest): boolean {
  if (quest.kind === "setup") return Boolean(state.business);
  if (quest.kind === "publish") return Boolean(state.page?.published);
  if (quest.kind === "task") return state.tasks.some((t) => t.quest === quest.id && t.status === "done");
  return state.checked.includes(quest.id);
}

export function progress(state: State) {
  return { done: QUESTS.filter((q) => isDone(state, q)).length, current: QUESTS.find((q) => !isDone(state, q)) };
}
