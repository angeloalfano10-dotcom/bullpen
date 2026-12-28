// Everything the app saves for one person: their business, plan, tasks, chat, page, outbox and autopilot.
import { day } from "./money";
import type { SiteCheck } from "./site-check";

export type AgentId = "elena" | "marcus" | "sam" | "maya";
export type Mode = "start" | "scale";

export const PAGE_THEMES = ["editorial-dark", "editorial-light", "warm-studio", "crisp-minimal", "bold-slate"] as const;
export type PageTheme = (typeof PAGE_THEMES)[number];

export type BillingStatus = "active" | "trialing" | "past_due" | "canceled" | "incomplete" | "none";

export interface Billing {
  pro: boolean;
  customerId?: string;
  checkedAt?: number;
  status?: BillingStatus;
  currentPeriodEnd?: string;
}

export interface Usage {
  month: string;
  count: number;
}

export interface Business {
  name: string;
  pitch: string;
  offer: string;
  customers?: string;
  /** The one thing holding it back. */
  problem?: string;
  goal?: string;
  location?: string;
  country?: string;
  icp?: string;
  pricing?: string;
  freeSample?: string;
  aiWorkflow?: string;
  sixtyDayPath?: string;
  risk?: string;
  viability?: number;
  whyNotAi?: string;
  leadQuery?: { who: string; where: string };
  outreachScript?: string;
  senderName?: string;
  replyToEmail?: string;
  ownerEmail?: string;
  paymentLink?: string;
  bookingLink?: string;
  monthlyGoal?: number;
}

export interface BusinessIdea {
  id: string;
  name: string;
  pitch: string;
  whoBuys: string;
  whatTheyGet: string;
  price: string;
  currency?: string;
  whyTheyPay: string;
  whyNotAi?: string;
  freeSample: string;
  aiWorkflow: string;
  whereToFind: string;
  messageToSend: string;
  sixtyDayPath: string;
  points: string[];
  viability: number;
  risk: string;
  firstLeadSearch: { who: string; where: string };
  starterQuote: {
    title: string;
    intro: string;
    lines: { label: string; amount: number }[];
  };
}

export interface Prospect {
  name: string;
  why: string;
  link: string;
  email: string;
  phone: string;
  opener?: string;
  whatsapp?: string;
  social?: string;
  mxValid?: boolean;
}

export interface CustomerDraft {
  channel: "email" | "whatsapp" | "dm";
  subject?: string;
  body: string;
  createdAt: string;
}

export type LogKind = "outreach" | "enquiry" | "quote" | "stage" | "note";

export interface CustomerLog {
  id: string;
  at: string;
  text: string;
  kind?: LogKind;
}

export function isOutreachLog(l: Pick<CustomerLog, "text" | "kind">): boolean {
  if (l.kind === "outreach") return true;
  return /^(You wrote:|Sent email|Emailed quote|Maya auto-sent|Nightshift auto-sent)/i.test(l.text);
}

export interface CustomerSequence {
  step: 0 | 1 | 2 | 3;
  nextAt?: string;
  paused?: boolean;
  lastSentAt?: string;
}

export interface PageStat {
  value: string;
  label: string;
}

export interface PageStep {
  title: string;
  detail: string;
}

export interface PagePackage {
  name: string;
  price: string;
  summary: string;
  deliverables: string[];
  featured?: boolean;
}

export interface PageFaq {
  q: string;
  a: string;
}

export interface PageTestimonial {
  quote: string;
  author: string;
  role?: string;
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
  theme?: PageTheme;
  accent?: string;
  badge?: string;
  proofStats?: PageStat[];
  steps?: PageStep[];
  packages?: PagePackage[];
  guarantee?: string;
  faqs?: PageFaq[];
  logoUrl?: string;
  heroImageUrl?: string;
  testimonials?: PageTestimonial[];
  customDomain?: string;
  bookingLink?: string;
  phone?: string;
  whatsapp?: string;
  email?: string;
  location?: string;
}

export type ChatArtifact =
  | {
      type: "page_draft";
      draft: {
        headline: string;
        subheadline: string;
        points: string[];
        price: string;
        button: string;
        theme?: PageTheme;
        accent?: string;
        badge?: string;
        proofStats?: PageStat[];
        steps?: PageStep[];
        packages?: PagePackage[];
        guarantee?: string;
        faqs?: PageFaq[];
        testimonials?: PageTestimonial[];
      };
    }
  | {
      type: "quote_created";
      quoteId: string;
      title: string;
      total: number;
      currency?: string;
    }
  | {
      type: "outreach_draft";
      channel: "email" | "whatsapp" | "dm";
      subject?: string;
      body: string;
      customerId?: string;
      customerName?: string;
    }
  | {
      type: "prospects_found";
      prospects: Prospect[];
    };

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

export interface PastPlan {
  goal: string;
  createdAt: string;
  fixes: Fix[];
}

export type TaskKind = "standard" | "dept_page" | "dept_leads" | "dept_outreach" | "dept_quote";

export interface TaskMeta {
  dept: string;
  action: string;
  outcome?: string;
  link?: string;
  count?: number;
  quoteId?: string;
  slug?: string;
  retried?: boolean;
}

export interface Task {
  id: string;
  agent: AgentId;
  title: string;
  brief: string;
  status: "proposed" | "queued" | "running" | "done" | "failed";
  kind?: TaskKind;
  meta?: TaskMeta;
  sprintId?: string;
  /** The fix this task belongs to, if any. */
  fix?: string;
  artifact?: ChatArtifact;
  result?: string;
  error?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Sprint {
  id: string;
  startedAt: string;
  mode: "kickoff" | "sprint";
  taskIds: string[];
}

export interface Message {
  id: string;
  agent: AgentId;
  from: "you" | "agent";
  text: string;
  taskId?: string;
  artifact?: ChatArtifact;
  createdAt: string;
}

export const STAGES = ["new", "talking", "quoted", "won", "lost"] as const;

export interface Customer {
  id: string;
  name: string;
  email: string;
  phone: string;
  whatsapp?: string;
  social?: string;
  mxValid?: boolean;
  /** What they want, in a sentence. */
  need: string;
  link: string;
  source: "page" | "you" | "search";
  stage: (typeof STAGES)[number];
  value?: number;
  /** The day to get back to them, as 2026-12-31. */
  followUp?: string;
  wonAt?: string;
  draftMessage?: CustomerDraft;
  sequence?: CustomerSequence;
  createdAt: string;
  log: CustomerLog[];
}

export interface QuoteQuestion {
  text: string;
  at: string;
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
  paymentLink?: string;
  paidAt?: string;
  validUntil?: string;
  questions?: QuoteQuestion[];
  createdAt: string;
  updatedAt: string;
  sentAt?: string;
  openedAt?: string;
  answeredAt?: string;
  signedBy?: string;
}

export interface OutboxEntry {
  id: string;
  to: string;
  toName?: string;
  customerId?: string;
  quoteId?: string;
  subject: string;
  body: string;
  mode: "manual" | "auto" | "notification";
  status: "sent" | "failed" | "simulated";
  error?: string;
  providerId?: string;
  sentAt: string;
}

export interface AutopilotConfig {
  enabled: boolean;
  autoSend: boolean;
  dailySendCap: number;
  lastRunAt?: string;
  lastSummary?: string;
  testSentAt?: string;
  runningAt?: string;
}

export interface WorkspaceSummary {
  id: string;
  name: string;
  mode: Mode;
  active: boolean;
}

export interface FunnelStats {
  visits: number;
  packageClicks: number;
  bookingClicks: number;
  enquiries: number;
  sources: Record<string, number>;
}

export interface EmailReadiness {
  ready: boolean;
  hasResendKey?: boolean;
  from?: string;
  reason?: string;
}

export interface AccountRecord {
  billing: Billing;
  usage: Usage;
  dailyEmail?: { day: string; count: number };
  workspaces: { id: string; name: string; mode: Mode }[];
  suppressedEmails: string[];
  unlimited?: boolean;
}

export interface State {
  mode: Mode;
  business: Business | null;
  fixes: Fix[];
  pastPlans?: PastPlan[];
  /** The latest check of their website, with past scores. */
  site: (SiteCheck & { text: string; history: { at: string; score: number }[] }) | null;
  tasks: Task[];
  sprint: Sprint | null;
  messages: Message[];
  page: Page | null;
  /** Fixes the owner says are live. */
  checked: string[];
  customers: Customer[];
  quotes: Quote[];
  outbox: OutboxEntry[];
  autopilot: AutopilotConfig;
  /** Visits to the public page, by day. */
  visits: Record<string, { count: number }>;
  currency: string;
  billing: Billing;
  /** AI actions used in the current month. */
  usage: Usage;
}

export const defaultAutopilot = (): AutopilotConfig => ({
  enabled: false,
  autoSend: false,
  dailySendCap: 5,
});

export const emptyAccount = (): AccountRecord => ({
  billing: { pro: false, status: "none" },
  usage: { month: "", count: 0 },
  dailyEmail: { day: "", count: 0 },
  workspaces: [],
  suppressedEmails: [],
});

export const emptyFunnel = (): FunnelStats => ({
  visits: 0,
  packageClicks: 0,
  bookingClicks: 0,
  enquiries: 0,
  sources: {},
});

export const emptyState = (): State => ({
  mode: "scale",
  business: null,
  fixes: [],
  pastPlans: [],
  site: null,
  tasks: [],
  sprint: null,
  messages: [],
  page: null,
  checked: [],
  customers: [],
  quotes: [],
  outbox: [],
  autopilot: defaultAutopilot(),
  visits: {},
  currency: "USD",
  billing: { pro: false, status: "none" },
  usage: { month: "", count: 0 },
});

/** Caps finished/failed tasks so a single account record cannot grow without bound. */
export function pruneTasks(tasks: Task[], max = 60): Task[] {
  if (tasks.length <= max) return tasks;
  const active = new Set(
    tasks.filter((t) => t.status === "running" || t.status === "queued" || t.status === "proposed").map((t) => t.id)
  );
  const removable = tasks
    .filter((t) => !active.has(t.id))
    .sort((a, b) => Date.parse(a.updatedAt || a.createdAt) - Date.parse(b.updatedAt || b.createdAt));
  const dropCount = Math.max(0, tasks.length - max);
  const drop = new Set(removable.slice(0, dropCount).map((t) => t.id));
  return tasks.filter((t) => !drop.has(t.id));
}

/** Fills in anything a record saved by an older version is missing. */
export function upgrade(saved: Partial<State> & { signups?: { email: string; at: string }[] }): State {
  const { signups = [], ...rest } = saved;
  const rawAp = rest.autopilot;
  const cap =
    typeof rawAp?.dailySendCap === "number" && Number.isFinite(rawAp.dailySendCap)
      ? Math.min(25, Math.max(1, Math.round(rawAp.dailySendCap)))
      : 5;
  const cutoff = day(-90);
  const prunedVisits = Object.fromEntries(
    Object.entries(rest.visits ?? {}).filter(([d, v]) => d > cutoff && v && typeof v.count === "number" && v.count > 0)
  );
  const state: State = {
    ...emptyState(),
    ...rest,
    visits: prunedVisits,
    mode: rest.mode === "start" ? "start" : "scale",
    sprint: rest.sprint ?? null,
    pastPlans: Array.isArray(rest.pastPlans) ? rest.pastPlans.slice(0, 5) : [],
    outbox: Array.isArray(rest.outbox) ? rest.outbox.slice(0, 100) : [],
    autopilot: {
      ...defaultAutopilot(),
      ...(rawAp ?? {}),
      enabled: Boolean(rawAp?.enabled),
      autoSend: Boolean(rawAp?.autoSend),
      dailySendCap: cap,
    },
  };
  state.tasks = pruneTasks(state.tasks);
  // Emails once collected in a plain list are customers now.
  const known = new Set(state.customers.map((c) => c.email.toLowerCase()));
  const moved = signups
    .filter((s) => !known.has(s.email.toLowerCase()))
    .map(
      (s): Customer => ({
        id: `signup-${s.email.toLowerCase()}`,
        name: s.email.split("@")[0],
        email: s.email.toLowerCase(),
        phone: "",
        need: "",
        link: "",
        source: "page",
        stage: "new",
        createdAt: s.at,
        log: [{ id: "joined", at: s.at, text: "Left their email on your page", kind: "enquiry" }],
      })
    );
  return moved.length ? { ...state, customers: [...moved, ...state.customers] } : state;
}
