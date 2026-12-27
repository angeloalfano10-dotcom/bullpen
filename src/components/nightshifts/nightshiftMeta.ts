import type {
  AutonomyLevel,
  NightshiftCadence,
  NightshiftLoopType,
  NightshiftRun,
} from "@/types/polsia";

export interface LoopMeta {
  label: string;
  shortLabel: string;
  defaultSummary: string;
  accentClass: string;
  iconKey:
    | "search"
    | "bug"
    | "megaphone"
    | "mail"
    | "trending"
    | "shield";
}

export const LOOP_META: Record<NightshiftLoopType, LoopMeta> = {
  seo_check: {
    label: "SEO Check",
    shortLabel: "SEO",
    defaultSummary:
      "Audits meta tags, sitemaps, broken links, and Core Web Vitals.",
    accentClass: "text-sky-600 bg-sky-50 border-sky-200/80 dark:text-sky-400 dark:bg-sky-500/10 dark:border-sky-500/20",
    iconKey: "search",
  },
  bug_sweep: {
    label: "Bug Sweep",
    shortLabel: "Bugs",
    defaultSummary:
      "Scans runtime logs, failed requests, and flaky UI paths overnight.",
    accentClass: "text-rose-600 bg-rose-50 border-rose-200/80 dark:text-rose-400 dark:bg-rose-500/10 dark:border-rose-500/20",
    iconKey: "bug",
  },
  ad_optimization: {
    label: "Ad Optimization",
    shortLabel: "Ads",
    defaultSummary:
      "Adjusts budgets, pauses weak ads, and tracks profit.",
    accentClass: "text-orange-600 bg-orange-50 border-orange-200/80 dark:text-orange-400 dark:bg-orange-500/10 dark:border-orange-500/20",
    iconKey: "megaphone",
  },
  email_triage: {
    label: "Email Triage",
    shortLabel: "Inbox",
    defaultSummary:
      "Categorizes inbound threads, drafts replies, and flags urgent tickets.",
    accentClass: "text-emerald-600 bg-emerald-50 border-emerald-200/80 dark:text-emerald-400 dark:bg-emerald-500/10 dark:border-emerald-500/20",
    iconKey: "mail",
  },
  conversion_audit: {
    label: "Conversion Audit",
    shortLabel: "CRO",
    defaultSummary:
      "Reviews funnel drop-offs and proposes high-impact landing edits.",
    accentClass: "text-amber-700 bg-amber-50 border-amber-200/80 dark:text-amber-300 dark:bg-amber-500/10 dark:border-amber-500/20",
    iconKey: "trending",
  },
  security_patch: {
    label: "Security Patch",
    shortLabel: "Security",
    defaultSummary:
      "Checks dependency CVEs, headers, and exposed env configurations.",
    accentClass: "text-zinc-700 bg-zinc-100 border-zinc-200/80 dark:text-zinc-300 dark:bg-zinc-800 dark:border-zinc-700",
    iconKey: "shield",
  },
};

export const CADENCE_OPTIONS: Array<{
  value: NightshiftCadence;
  label: string;
  description: string;
}> = [
  {
    value: "nightly",
    label: "Nightly",
    description: "Every night during your window",
  },
  {
    value: "weekdays",
    label: "Weekdays",
    description: "Mon–Fri overnight runs only",
  },
  {
    value: "twice_daily",
    label: "Twice daily",
    description: "Overnight + midday sweep",
  },
  {
    value: "weekly",
    label: "Weekly",
    description: "Once per week on Sunday night",
  },
];

export const AUTONOMY_OPTIONS: Array<{
  value: AutonomyLevel;
  label: string;
  description: string;
}> = [
  {
    value: "supervised",
    label: "Supervised",
    description: "Queue every change as a \"Just say yes\" card.",
  },
  {
    value: "balanced",
    label: "Balanced",
    description: "Auto-run safe checks; ask before deploys or spend.",
  },
  {
    value: "autonomous",
    label: "Autonomous",
    description: "Ship fixes and tune bids within guardrail caps.",
  },
];

export const TIMEZONE_OPTIONS = [
  "UTC",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "Europe/London",
  "Europe/Berlin",
  "Asia/Tokyo",
  "Australia/Sydney",
];

export const TIME_OPTIONS = Array.from({ length: 24 }, (_, hour) => {
  const value = `${String(hour).padStart(2, "0")}:00`;
  return { value, label: value };
});

export function formatCadenceLabel(cadence: NightshiftCadence): string {
  return CADENCE_OPTIONS.find((o) => o.value === cadence)?.label ?? cadence;
}

export function formatAutonomyLabel(level: AutonomyLevel): string {
  return AUTONOMY_OPTIONS.find((o) => o.value === level)?.label ?? level;
}

export function getRunStatusVariant(
  status: NightshiftRun["status"]
): "success" | "info" | "danger" | "neutral" {
  switch (status) {
    case "completed":
      return "success";
    case "running":
      return "info";
    case "failed":
      return "danger";
    default:
      return "neutral";
  }
}

export function computeWindowHours(start: string, end: string): number {
  const s = Number.parseInt(start.split(":")[0] ?? "0", 10);
  const e = Number.parseInt(end.split(":")[0] ?? "0", 10);
  if (Number.isNaN(s) || Number.isNaN(e)) return 4;
  const diff = (e - s + 24) % 24;
  return diff === 0 ? 24 : diff;
}
