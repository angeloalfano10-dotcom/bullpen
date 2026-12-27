// What the browser is told: the saved data minus Stripe's ids, plus who you are and your allowance.
import type { Account } from "./auth";
import { allowance, paymentsOn } from "./billing";
import type { Mode } from "./state";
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

export function view(user: Account, extraVisits?: Record<string, { count: number }>) {
  const { billing, usage: _usage, site, visits, mode, sprint, ...state } = getState();
  const { used, limit } = allowance();
  const { text: _text, ...check } = site ?? { text: "" };
  const resolvedMode: Mode = mode === "start" ? "start" : "scale";
  return {
    ...state,
    mode: resolvedMode,
    sprint: sprint ?? null,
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
