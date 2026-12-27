// Subscriptions through Stripe, plus the monthly AI allowance that protects the owner's bill.
// Plan status is read back from Stripe every few minutes, so no webhook has to be set up.
import Stripe from "stripe";
import type { Account } from "./auth";
import { hosted } from "./data";
import { LlmError } from "./llm";
import { PLANS } from "./plans";
import { getState, save } from "./store";

export const paymentsOn = () => Boolean(process.env.STRIPE_SECRET_KEY);
const stripe = () => {
  if (!paymentsOn()) throw new LlmError("Payments are not switched on yet.", 503);
  return new Stripe(process.env.STRIPE_SECRET_KEY!);
};

export async function syncBilling(force = false): Promise<void> {
  const { billing } = getState();
  if (!paymentsOn() || !billing.customerId) return;
  if (!force && Date.now() - (billing.checkedAt ?? 0) < 10 * 60_000) return;
  try {
    const subs = await stripe().subscriptions.list({ customer: billing.customerId, status: "all", limit: 10 });
    const pro = subs.data.some((s) => ["active", "trialing", "past_due"].includes(s.status));
    Object.assign(getState().billing, { pro, checkedAt: Date.now() });
    save();
  } catch (err) {
    console.error("Could not check the subscription:", err);
  }
}

export async function checkout(user: Account, origin: string): Promise<string> {
  const client = stripe();
  await syncBilling(true);
  const { billing } = getState();
  if (billing.pro) throw new LlmError("You're already on Pro.", 400);
  if (!billing.customerId) {
    billing.customerId = (await client.customers.create({ email: user.email, metadata: { userId: user.id } })).id;
    save();
  }
  const session = await client.checkout.sessions.create({
    mode: "subscription",
    customer: billing.customerId,
    allow_promotion_codes: true,
    line_items: [{ quantity: 1, price_data: { currency: "usd", unit_amount: PLANS.pro.cents, recurring: { interval: "month" }, product_data: { name: "Bullpen Pro" } } }],
    success_url: `${origin}/app/account?upgraded=1`,
    cancel_url: `${origin}/app/account`,
  });
  return session.url!;
}

export async function portal(origin: string): Promise<string> {
  const { customerId } = getState().billing;
  if (!customerId) throw new LlmError("There's no subscription to manage yet.", 400);
  return (await stripe().billingPortal.sessions.create({ customer: customerId, return_url: `${origin}/app/account` })).url;
}

export function allowance() {
  const state = getState();
  const month = new Date().toISOString().slice(0, 7);
  return { used: state.usage.month === month ? state.usage.count : 0, limit: PLANS[state.billing.pro ? "pro" : "free"].actions, month };
}

/** Count one AI action, or refuse if this month's are used up. */
export async function spend(): Promise<void> {
  await syncBilling();
  const { used, limit, month } = allowance();
  if (hosted() && used >= limit) {
    throw new LlmError(getState().billing.pro ? "You've used this month's AI actions. They reset on the 1st." : "You've used your free AI actions for this month. Upgrade on the Account screen for more.", 402);
  }
  getState().usage = { month, count: used + 1 };
  save();
}
