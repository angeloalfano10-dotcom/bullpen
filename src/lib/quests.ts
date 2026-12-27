// The path to a first paying customer. A step only counts when something real happened.
import type { AgentId, State } from "./state";

export interface Quest {
  id: string;
  title: string;
  why: string;
  xp: number;
  /** "task": the team writes it. "publish": your page goes live. "you": you do it and tick it off. */
  kind: "setup" | "task" | "publish" | "you";
  agent?: AgentId;
  brief?: string;
}

export const QUESTS: Quest[] = [
  { id: "business", title: "Choose your business", why: "Everything else builds on it.", xp: 50, kind: "setup" },
  {
    id: "offer",
    title: "Lock in your offer",
    why: "People buy one clear thing at one clear price.",
    xp: 100,
    kind: "task",
    agent: "elena",
    brief: "Write a one-page offer: who it is for, the problem, exactly what they get, the price, and a one-sentence pitch to say out loud.",
  },
  { id: "page", title: "Publish your page", why: "Somewhere to send people who are interested.", xp: 150, kind: "publish" },
  {
    id: "prospects",
    title: "Find people to contact",
    why: "Real names beat a big audience.",
    xp: 100,
    kind: "task",
    agent: "marcus",
    brief: "Find up to 10 real local businesses or places to find buyers for this offer. For each give the name, why they fit, how to reach them and the source link. List only what you found in search results.",
  },
  {
    id: "outreach",
    title: "Write your first message",
    why: "A good message is short and about them.",
    xp: 100,
    kind: "task",
    agent: "maya",
    brief: "Write a short first message (email and text versions), plus one follow-up. Use [square brackets] for anything the owner must fill in.",
  },
  { id: "send", title: "Send it to 10 people", why: "Nothing happens until someone hears from you.", xp: 200, kind: "you" },
  { id: "reply", title: "Get your first reply", why: "A reply, even a no, tells you what to fix.", xp: 150, kind: "you" },
  { id: "dollar", title: "Earn your first dollar", why: "Now it is a business.", xp: 300, kind: "you" },
];

const LEVELS = [
  { at: 0, name: "Starter" },
  { at: 150, name: "Builder" },
  { at: 500, name: "Seller" },
  { at: 850, name: "Earner" },
];

export function isDone(state: State, quest: Quest): boolean {
  if (quest.kind === "setup") return Boolean(state.business);
  if (quest.kind === "publish") return Boolean(state.page?.published);
  if (quest.kind === "task") return state.tasks.some((t) => t.quest === quest.id && t.status === "done");
  return state.checked.includes(quest.id);
}

export function progress(state: State) {
  const done = QUESTS.filter((q) => isDone(state, q));
  const xp = done.reduce((sum, q) => sum + q.xp, 0);
  const index = LEVELS.reduce((found, level, i) => (xp >= level.at ? i : found), 0);
  const next = LEVELS[index + 1];
  const total = QUESTS.reduce((sum, q) => sum + q.xp, 0);
  return {
    xp,
    level: index + 1,
    name: LEVELS[index].name,
    toNext: next ? next.at - xp : 0,
    fill: next ? (xp - LEVELS[index].at) / (next.at - LEVELS[index].at) : (xp - LEVELS[index].at) / (total - LEVELS[index].at),
    done: done.length,
    current: QUESTS.find((q) => !isDone(state, q)),
  };
}
