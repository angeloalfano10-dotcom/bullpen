// Everything the app saves. One business, its tasks, chat and web page.
export type AgentId = "elena" | "marcus" | "sam" | "maya";

export interface Business {
  name: string;
  pitch: string;
  offer: string;
  city: string;
  country: string;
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
}

export const emptyState = (): State => ({ business: null, tasks: [], messages: [], page: null, checked: [] });
