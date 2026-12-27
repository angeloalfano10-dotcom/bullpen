// Everything the app saves for one person: their business, plan, tasks, chat and page.
import type { SiteCheck } from "./site-check";

export type AgentId = "elena" | "marcus" | "sam" | "maya";

export interface Business {
  name: string;
  pitch: string;
  offer: string;
  customers?: string;
  /** The one thing holding it back. */
  problem?: string;
  goal?: string;
}

/** One change in the growth plan. */
export interface Fix {
  id: string;
  title: string;
  why: string;
  /** What we noticed that proves it. */
  seen: string;
  /** The finished thing the owner receives. */
  get: string;
  kind: "page" | "graphic" | "work";
  agent: AgentId;
  brief: string;
}

export interface Task {
  id: string;
  agent: AgentId;
  title: string;
  brief: string;
  status: "proposed" | "running" | "done" | "failed";
  /** The fix this task belongs to, if any. */
  fix?: string;
  result?: string;
  error?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Message {
  id: string;
  agent: AgentId;
  from: "you" | "agent";
  text: string;
  taskId?: string;
  createdAt: string;
}

export interface Page {
  slug: string;
  headline: string;
  subheadline: string;
  points: string[];
  price: string;
  button: string;
  contact: string;
  published: boolean;
}

export interface State {
  business: Business | null;
  fixes: Fix[];
  /** The latest check of their website, with past scores. */
  site: (SiteCheck & { text: string; history: { at: string; score: number }[] }) | null;
  tasks: Task[];
  messages: Message[];
  page: Page | null;
  /** Fixes the owner says are live. */
  checked: string[];
  /** People who left their email on your public page. */
  signups: { email: string; at: string }[];
  billing: { pro: boolean; customerId?: string; checkedAt?: number };
  /** AI actions used in the current month. */
  usage: { month: string; count: number };
}

export const emptyState = (): State => ({
  business: null,
  fixes: [],
  site: null,
  tasks: [],
  messages: [],
  page: null,
  checked: [],
  signups: [],
  billing: { pro: false },
  usage: { month: "", count: 0 },
});
