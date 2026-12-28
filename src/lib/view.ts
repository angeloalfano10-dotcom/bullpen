// What the browser is told: the saved data minus Stripe's ids, plus who you are, allowance, outbox, autopilot, funnel & workspaces.
import type { Account } from "./auth";
import { allowance, paymentsOn } from "./billing";
import { currentWorkspaceId, dailyEmailLimit, dailyEmailSent, getAccount } from "./data";
import { emailReadiness } from "./email";
import { emptyFunnel, type FunnelStats, type Mode, type WorkspaceSummary } from "./state";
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
  workspaces?: WorkspaceSummary[],
  funnel?: FunnelStats
) {
  const { billing: _stateBilling, usage: _usage, site, visits, mode, sprint, outbox, autopilot, pastPlans, ...state } = getState();
  const acc = getAccount();
  const { used, limit, pro } = allowance();
  const { text: _text, ...check } = site ?? { text: "" };
  const resolvedMode: Mode = mode === "start" ? "start" : "scale";
  const readiness = emailReadiness();
  const mergedVisits = mergeVisits(visits, extraVisits);
  const resolvedFunnel: FunnelStats = funnel ?? {
    ...emptyFunnel(),
    visits: Object.values(mergedVisits).reduce((sum, v) => sum + (v?.count ?? 0), 0),
    enquiries: state.customers.filter((c) => c.source === "page").length,
  };
  const manualSentCount = (outbox ?? []).filter((e) => e.mode === "manual" && e.status === "sent").length;

  return {
    ...state,
    mode: resolvedMode,
    activeWorkspaceId: currentWorkspaceId(),
    sprint: sprint ?? null,
    pastPlans: (pastPlans ?? []).slice(0, 5),
    outbox: (outbox ?? []).slice(0, 50),
    autopilot,
    emailConfigured: readiness.ready,
    emailReadiness: readiness,
    emailDaily: { sent: dailyEmailSent(), limit: dailyEmailLimit() },
    manualSentCount,
    billingStatus: acc.billing.status ?? (pro ? "active" : "none"),
    currentPeriodEnd: acc.billing.currentPeriodEnd,
    funnel: resolvedFunnel,
    ...(workspaces ? { workspaces } : {}),
    visits: mergedVisits,
    site: site ? (check as Omit<typeof site, "text">) : null,
    quota: { used, limit, pro },
    account: {
      email: user.email,
      pro,
      billable: Boolean(acc.billing.customerId),
      used,
      limit,
      paymentsOn: paymentsOn(),
    },
  };
}
export type View = ReturnType<typeof view>;
