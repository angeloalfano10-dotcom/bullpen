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

export const STAGES = ["new", "talking", "quoted", "won", "lost"] as const;

export interface Customer {
  id: string;
  name: string;
  email: string;
  phone: string;
  /** What they want, in a sentence. */
  need: string;
  link: string;
  source: "page" | "you" | "search";
  stage: (typeof STAGES)[number];
  value?: number;
  /** The day to get back to them, as 2026-12-31. */
  followUp?: string;
  wonAt?: string;
  createdAt: string;
  log: { id: string; at: string; text: string }[];
}

export interface Quote {
  /** Hard to guess: it is also the private link the client opens. */
  id: string;
  customerId: string;
  title: string;
  intro: string;
  lines: { id: string; text: string; qty: number; price: number }[];
  note: string;
  currency: string;
  status: "draft" | "sent" | "accepted" | "declined";
  createdAt: string;
  updatedAt: string;
  sentAt?: string;
  openedAt?: string;
  answeredAt?: string;
  signedBy?: string;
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
  customers: Customer[];
  quotes: Quote[];
  /** Visits to the public page, by day. */
  visits: Record<string, { count: number }>;
  currency: string;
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
  customers: [],
  quotes: [],
  visits: {},
  currency: "USD",
  billing: { pro: false },
  usage: { month: "", count: 0 },
});

/** Fills in anything a record saved by an older version is missing. */
export function upgrade(saved: State & { signups?: { email: string; at: string }[] }): State {
  const { signups = [], ...rest } = saved;
  const state = { ...emptyState(), ...rest };
  // Emails once collected in a plain list are customers now.
  const known = new Set(state.customers.map((c) => c.email));
  const moved = signups.filter((s) => !known.has(s.email)).map((s): Customer => ({ id: `signup-${s.email}`, name: s.email.split("@")[0], email: s.email, phone: "", need: "", link: "", source: "page", stage: "new", createdAt: s.at, log: [{ id: "joined", at: s.at, text: "Left their email on your page" }] }));
  return moved.length ? { ...state, customers: [...moved, ...state.customers] } : state;
}
