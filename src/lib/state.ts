// Everything the app saves for one person: their business, tasks, chat, page and plan.
export type AgentId = "elena" | "marcus" | "sam" | "maya";

export interface Business {
  name: string;
  pitch: string;
  offer: string;
  /** The details that came with a suggested idea. */
  price?: string;
  town?: string;
  country?: string;
  whoBuys?: string;
  whatTheyGet?: string;
  whyTheyPay?: string;
  freeSample?: string;
  aiWorkflow?: string;
  whereToFind?: string;
  messageToSend?: string;
  sixtyDayPath?: string;
  risk?: string;
  viability?: number;
}

export interface Task {
  id: string;
  agent: AgentId;
  title: string;
  brief: string;
  status: "proposed" | "running" | "done" | "failed";
  /** The step of the path this task completes, if any. */
  quest?: string;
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
  tasks: Task[];
  messages: Message[];
  page: Page | null;
  /** Steps you have ticked off yourself. */
  checked: string[];
  /** People who left their email on your public page. */
  signups: { email: string; at: string }[];
  billing: { pro: boolean; customerId?: string; checkedAt?: number };
  /** AI actions used in the current month. */
  usage: { month: string; count: number };
}

export const emptyState = (): State => ({
  business: null,
  tasks: [],
  messages: [],
  page: null,
  checked: [],
  signups: [],
  billing: { pro: false },
  usage: { month: "", count: 0 },
});
