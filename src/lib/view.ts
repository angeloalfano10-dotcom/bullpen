// What the browser is told: the saved data minus Stripe's ids, plus who you are and your allowance.
import type { Account } from "./auth";
import { allowance, paymentsOn } from "./billing";
import { getState } from "./store";

export function view(user: Account) {
  const { billing, usage: _usage, site, ...state } = getState();
  const { used, limit } = allowance();
  const { text: _text, ...check } = site ?? { text: "" };
  return { ...state, site: site ? (check as Omit<typeof site, "text">) : null, account: { email: user.email, pro: billing.pro, billable: Boolean(billing.customerId), used, limit, paymentsOn: paymentsOn() } };
}
export type View = ReturnType<typeof view>;
