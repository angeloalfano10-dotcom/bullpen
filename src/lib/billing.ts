// Subscriptions through Stripe, plus the monthly AI allowance that protects the owner's bill.
// Plan status is read back from Stripe every few minutes, so no webhook has to be set up.
import Stripe from "stripe";
import type { Account } from "./auth";
import { commit, hosted, refresh } from "./data";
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

async function ensureCustomer(client: Stripe, user: Account): Promise<string> {
  const { billing } = getState();
  if (billing.customerId) return billing.customerId;
  if (user.email) {
    const existing = await client.customers.list({ email: user.email, limit: 5 });
    const match = existing.data.find((c) => !c.deleted && (!c.metadata?.userId || c.metadata.userId === user.id));
    if (match) {
      billing.customerId = match.id;
      save();
      return match.id;
    }
  }
  const created = await client.customers.create(
    { email: user.email, metadata: { userId: user.id } },
    { idempotencyKey: `bullpen-customer-${user.id}` }
  );
  billing.customerId = created.id;
  save();
  return created.id;
}

export async function checkout(user: Account, origin: string): Promise<string> {
  const client = stripe();
  await ensureCustomer(client, user);
  await syncBilling(true);
  const { billing } = getState();
  if (billing.pro) throw new LlmError("You're already on Pro.", 400);
  const priceId = process.env.STRIPE_PRICE_ID?.trim();
  const lineItem: Stripe.Checkout.SessionCreateParams.LineItem = priceId
    ? { quantity: 1, price: priceId }
    : {
        quantity: 1,
        price_data: {
          currency: "usd",
          unit_amount: PLANS.pro.cents,
          recurring: { interval: "month" },
          product_data: { name: "Bullpen Pro" },
        },
      };
  const session = await client.checkout.sessions.create({
    mode: "subscription",
    customer: billing.customerId!,
    allow_promotion_codes: true,
    line_items: [lineItem],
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
    throw new LlmError(
      getState().billing.pro
        ? "You've used this month's AI actions. They reset on the 1st."
        : "You've used your free AI actions for this month. Upgrade on the Account screen for more.",
      402
    );
  }
  getState().usage = { month, count: used + 1 };
  save();
}

/** Refunds one AI action when an AI request fails before delivering output. */
export async function refundSpend(): Promise<void> {
  try {
    await refresh();
    const state = getState();
    const month = new Date().toISOString().slice(0, 7);
    if (state.usage.month === month && state.usage.count > 0) {
      state.usage = { month, count: state.usage.count - 1 };
      save();
      await commit();
    }
  } catch {
    // Never mask the original failure when refunding.
  }
}
