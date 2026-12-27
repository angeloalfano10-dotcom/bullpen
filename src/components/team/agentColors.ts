import type { Agent, AgentDotColor } from "@/types/polsia";

export interface EmployeeColorStyle {
  dot: string;
  softBg: string;
  ring: string;
  text: string;
  bar: string;
}

const DOT_STYLES: Record<AgentDotColor, EmployeeColorStyle> = {
  indigo: {
    dot: "bg-indigo-500",
    softBg: "bg-indigo-50",
    ring: "ring-indigo-200/80",
    text: "text-indigo-700",
    bar: "bg-indigo-500",
  },
  sky: {
    dot: "bg-sky-500",
    softBg: "bg-sky-50",
    ring: "ring-sky-200/80",
    text: "text-sky-700",
    bar: "bg-sky-500",
  },
  violet: {
    dot: "bg-violet-500",
    softBg: "bg-violet-50",
    ring: "ring-violet-200/80",
    text: "text-violet-700",
    bar: "bg-violet-500",
  },
  amber: {
    dot: "bg-amber-500",
    softBg: "bg-amber-50",
    ring: "ring-amber-200/80",
    text: "text-amber-700",
    bar: "bg-amber-500",
  },
  emerald: {
    dot: "bg-emerald-500",
    softBg: "bg-emerald-50",
    ring: "ring-emerald-200/80",
    text: "text-emerald-700",
    bar: "bg-emerald-500",
  },
  slate: {
    dot: "bg-slate-500",
    softBg: "bg-slate-100",
    ring: "ring-slate-200",
    text: "text-slate-700",
    bar: "bg-slate-600",
  },
};

export function getEmployeeStyle(agent: Pick<Agent, "dotColor" | "role">): EmployeeColorStyle {
  if (agent.dotColor && agent.dotColor in DOT_STYLES) {
    return DOT_STYLES[agent.dotColor];
  }
  switch (agent.role) {
    case "cofounder":
      return DOT_STYLES.indigo;
    case "research":
      return DOT_STYLES.sky;
    case "engineering":
    case "design":
      return DOT_STYLES.violet;
    case "growth":
      return DOT_STYLES.amber;
    case "support":
      return DOT_STYLES.emerald;
    default:
      return DOT_STYLES.slate;
  }
}

export function getPlainRoleLabel(agent: Pick<Agent, "title" | "role">): string {
  if (agent.title) return agent.title;
  switch (agent.role) {
    case "cofounder":
      return "Boss / Strategy";
    case "research":
      return "Local Research";
    case "engineering":
      return "Builder / Website";
    case "growth":
      return "Marketing & Sales";
    case "support":
      return "Inbox & Follow-Up";
    case "finance":
      return "Finance";
    default:
      return "Team Member";
  }
}

export function getPlainStatusMeta(agent: Pick<Agent, "status" | "enabled">): {
  label: string;
  pillClass: string;
  dotClass: string;
  pulse?: boolean;
} {
  const isPaused = agent.enabled === false || agent.status === "paused";
  if (isPaused) {
    return {
      label: "Paused",
      pillClass: "border-slate-200 bg-slate-100 text-slate-500",
      dotClass: "bg-slate-400",
    };
  }
  if (agent.status === "working") {
    return {
      label: "Working",
      pillClass: "border-amber-200 bg-amber-50 text-amber-800",
      dotClass: "bg-amber-500",
      pulse: true,
    };
  }
  if (agent.status === "active") {
    return {
      label: "Active",
      pillClass: "border-emerald-200 bg-emerald-50 text-emerald-700",
      dotClass: "bg-emerald-500",
    };
  }
  return {
    label: "Ready",
    pillClass: "border-slate-200 bg-white text-slate-600",
    dotClass: "bg-emerald-400",
  };
}
