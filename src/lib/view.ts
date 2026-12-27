// What the browser is told: the saved data minus Stripe's ids, plus who you are and your allowance.
import type { Account } from "./auth";
import { allowance, paymentsOn } from "./billing";
import { getState } from "./store";

export function view(user: Account) {
  const { billing, usage: _usage, ...state } = getState();
  const { used, limit } = allowance();
  return { ...state, account: { email: user.email, pro: billing.pro, billable: Boolean(billing.customerId), used, limit, paymentsOn: paymentsOn() } };
}
export type View = ReturnType<typeof view>;
