import type {
  Agent,
  ApprovalCard,
  ApprovalStatus,
  ApprovalType,
  TaskCategory,
  TaskPriority,
  TaskStatus,
} from "@/types/polsia";

export const TASK_CATEGORY_LABELS: Record<TaskCategory, string> = {
  engineering: "Website",
  marketing: "Marketing",
  design: "Design",
  support: "Inbox",
  nightshift: "Scheduled Shift",
  infra: "Operations",
  analytics: "Money",
  billing: "Billing",
  research: "Local Research",
  finance: "Finance",
};

export const APPROVAL_TYPE_LABELS: Record<ApprovalType, string> = {
  deploy: "Website Update",
  ad_campaign: "Ad Test",
  email_reply: "Inbox Reply",
  site_change: "Page Edit",
  budget: "Budget",
  task: "Task",
  nightshift: "Scheduled Shift",
  infra: "Operations",
  outreach: "Outreach",
  research: "Local Research",
};

export const APPROVAL_STATUS_LABELS: Record<ApprovalStatus, string> = {
  pending: "Needs you",
  approved: "Approved",
  tweaked: "Edited & Approved",
  edited: "Edited & Approved",
  rejected: "Skipped",
  expired: "Expired",
};

export const APPROVAL_STATUS_META: Record<
  ApprovalStatus,
  {
    label: string;
    variant: "neutral" | "live" | "success" | "danger" | "warning" | "info";
  }
> = {
  pending: { label: "Needs you", variant: "warning" },
  approved: { label: "Approved", variant: "success" },
  tweaked: { label: "Edited & Approved", variant: "success" },
  edited: { label: "Edited & Approved", variant: "success" },
  rejected: { label: "Skipped", variant: "neutral" },
  expired: { label: "Expired", variant: "neutral" },
};

export const RISK_VARIANT_MAP: Record<
  ApprovalCard["riskLevel"],
  "success" | "warning" | "danger"
> = {
  low: "success",
  medium: "warning",
  high: "danger",
};

export const TASK_STATUS_META: Record<
  TaskStatus,
  {
    label: string;
    variant: "neutral" | "live" | "success" | "danger" | "warning" | "info";
    pulse?: boolean;
  }
> = {
  queued: { label: "Not started", variant: "warning", pulse: false },
  running: { label: "Running", variant: "warning", pulse: true },
  completed: { label: "Done ✓", variant: "success" },
  failed: { label: "Refunded", variant: "danger" },
  cancelled: { label: "Stopped", variant: "neutral" },
};

export const TASK_PRIORITY_META: Record<
  TaskPriority,
  { label: string; dotClass: string; className: string }
> = {
  low: { label: "Low", dotClass: "bg-slate-400", className: "text-slate-500" },
  medium: { label: "Normal", dotClass: "bg-sky-500", className: "text-sky-700" },
  high: { label: "High", dotClass: "bg-amber-500", className: "text-amber-700" },
  urgent: { label: "Urgent", dotClass: "bg-rose-500", className: "text-rose-700" },
};

export const PRIORITY_META = TASK_PRIORITY_META;

export interface DiffLine {
  type: "add" | "remove" | "hunk" | "meta" | "context";
  text: string;
}

export function extractDiffLines(diff?: string): DiffLine[] {
  if (!diff) return [];
  return diff.split("\n").map((line) => {
    if (line.startsWith("+") && !line.startsWith("+++")) {
      return { type: "add", text: line };
    }
    if (line.startsWith("-") && !line.startsWith("---")) {
      return { type: "remove", text: line };
    }
    if (line.startsWith("@@") || line.startsWith("+++") || line.startsWith("---")) {
      return { type: "hunk", text: line };
    }
    return { type: "context", text: line };
  });
}

export function findAgent(agents: Agent[], agentId?: string): Agent | undefined {
  if (!agentId) return undefined;
  return agents.find((a) => a.id === agentId);
}

export function unwrapData<T>(payload: unknown): T {
  if (payload && typeof payload === "object" && "data" in payload) {
    return (payload as { data: T }).data;
  }
  return payload as T;
}
