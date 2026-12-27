// What the browser is told: the saved data minus Stripe's ids, plus who you are, your allowance, outbox, autopilot & workspaces.
import type { Account } from "./auth";
import { allowance, paymentsOn } from "./billing";
import { emailConfigured } from "./email";
import type { Mode, WorkspaceSummary } from "./state";
import { getState } from "./store";

function mergeVisits(
  saved: Record<string, { count: number }>,
  extra?: Record<string, { count: number }>
): Record<string, { count: number }> {
  if (!extra) return saved;
  const merged: Record<string, { count: number }> = { ...saved };
  for (const [d, v] of Object.entries(extra)) {
    merged[d] = { count: (merged[d]?.count ?? 0) + v.count };
  }
  return merged;
}

export function view(
  user: Account,
  extraVisits?: Record<string, { count: number }>,
  workspaces?: WorkspaceSummary[]
) {
  const { billing, usage: _usage, site, visits, mode, sprint, outbox, autopilot, ...state } = getState();
  const { used, limit } = allowance();
  const { text: _text, ...check } = site ?? { text: "" };
  const resolvedMode: Mode = mode === "start" ? "start" : "scale";
  return {
    ...state,
    mode: resolvedMode,
    sprint: sprint ?? null,
    outbox: (outbox ?? []).slice(0, 50),
    autopilot,
    emailConfigured: emailConfigured(),
    ...(workspaces ? { workspaces } : {}),
    visits: mergeVisits(visits, extraVisits),
    site: site ? (check as Omit<typeof site, "text">) : null,
    quota: { used, limit, pro: billing.pro },
    account: {
      email: user.email,
      pro: billing.pro,
      billable: Boolean(billing.customerId),
      used,
      limit,
      paymentsOn: paymentsOn(),
    },
  };
}
export type View = ReturnType<typeof view>;
