// Subscriptions through Stripe, plus account-level monthly AI allowance shared across all workspaces.
import Stripe from "stripe";
import type { Account } from "./auth";
import { commit, getAccount, hosted, isUnlimitedRequest, linkStripeCustomer, refresh, saveAccount } from "./data";
import { LlmError } from "./llm";
import { PLANS } from "./plans";
import type { BillingStatus } from "./state";
import { getState } from "./store";

export const paymentsOn = () => Boolean(process.env.STRIPE_SECRET_KEY);
const stripe = () => {
  if (!paymentsOn()) throw new LlmError("Payments are not switched on yet.", 503);
  return new Stripe(process.env.STRIPE_SECRET_KEY!);
};

function toBillingStatus(status?: string): BillingStatus {
  if (status === "active" || status === "trialing" || status === "past_due" || status === "canceled" || status === "incomplete") {
    return status;
  }
  return "none";
}

function periodEndIso(sub: Stripe.Subscription): string | undefined {
  const raw = (sub as unknown as { current_period_end?: number; items?: { data?: { current_period_end?: number }[] } });
  const ts = raw.current_period_end ?? raw.items?.data?.[0]?.current_period_end;
  return typeof ts === "number" && ts > 0 ? new Date(ts * 1000).toISOString() : undefined;
}

export async function syncBilling(force = false): Promise<void> {
  const acc = getAccount();
  if (!paymentsOn() || !acc.billing.customerId) return;
  if (!force && Date.now() - (acc.billing.checkedAt ?? 0) < 10 * 60_000) return;
  try {
    const subs = await stripe().subscriptions.list({ customer: acc.billing.customerId, status: "all", limit: 10 });
    const priority = ["active", "trialing", "past_due", "incomplete", "canceled"];
    const best =
      subs.data
        .slice()
        .sort((a, b) => (priority.indexOf(a.status) === -1 ? 99 : priority.indexOf(a.status)) - (priority.indexOf(b.status) === -1 ? 99 : priority.indexOf(b.status)))[0] ??
      null;
    const status = toBillingStatus(best?.status);
    const pro = status === "active" || status === "trialing" || status === "past_due";
    Object.assign(acc.billing, {
      pro,
      status,
      currentPeriodEnd: best ? periodEndIso(best) : undefined,
      checkedAt: Date.now(),
    });
    saveAccount();
  } catch (err) {
    console.error("Could not check the subscription:", err);
  }
}

async function ensureCustomer(client: Stripe, user: Account): Promise<string> {
  const acc = getAccount();
  if (acc.billing.customerId) {
    await linkStripeCustomer(acc.billing.customerId, user.id);
    return acc.billing.customerId;
  }
  if (user.email) {
    const existing = await client.customers.list({ email: user.email, limit: 5 });
    // Security: only attach to an existing Stripe customer if metadata.userId matches OR the account email is verified.
    const match = existing.data.find(
      (c) =>
        !c.deleted &&
        (c.metadata?.userId === user.id || (!c.metadata?.userId && Boolean(user.emailVerified)))
    );
    if (match) {
      acc.billing.customerId = match.id;
      saveAccount();
      await linkStripeCustomer(match.id, user.id);
      return match.id;
    }
  }
  const created = await client.customers.create(
    { email: user.email, metadata: { userId: user.id } },
    { idempotencyKey: `bullpen-customer-${user.id}` }
  );
  acc.billing.customerId = created.id;
  saveAccount();
  await linkStripeCustomer(created.id, user.id);
  return created.id;
}

/** Cancels all active/trialing/past_due Stripe subscriptions before self-serve account deletion. */
export async function cancelActiveSubscriptions(customerId?: string): Promise<void> {
  if (!paymentsOn() || !customerId) return;
  const client = stripe();
  const subs = await client.subscriptions.list({ customer: customerId, status: "all", limit: 20 });
  const live = subs.data.filter((s) => ["active", "trialing", "past_due", "incomplete"].includes(s.status));
  for (const sub of live) {
    await client.subscriptions.cancel(sub.id);
  }
}

export async function checkout(user: Account, origin: string): Promise<string> {
  const client = stripe();
  await ensureCustomer(client, user);
  await syncBilling(true);
  const acc = getAccount();
  if (acc.billing.pro) throw new LlmError("You're already on Pro.", 400);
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
    customer: acc.billing.customerId!,
    allow_promotion_codes: true,
    metadata: { userId: user.id },
    subscription_data: { metadata: { userId: user.id } },
    line_items: [lineItem],
    success_url: `${origin}/app/account?upgraded=1`,
    cancel_url: `${origin}/app/account`,
  });
  return session.url!;
}

export async function portal(origin: string): Promise<string> {
  const { customerId } = getAccount().billing;
  if (!customerId) throw new LlmError("There's no subscription to manage yet.", 400);
  return (await stripe().billingPortal.sessions.create({ customer: customerId, return_url: `${origin}/app/account` })).url;
}

export function allowance() {
  const acc = getAccount();
  const fallback = getState();
  const billing = acc.billing.customerId || acc.billing.pro ? acc.billing : fallback.billing;
  const usage = acc.usage.month ? acc.usage : fallback.usage;
  const month = new Date().toISOString().slice(0, 7);
  const unlimited = isUnlimitedRequest();
  const pro = unlimited || billing.pro;
  return {
    used: usage.month === month ? usage.count : 0,
    limit: unlimited ? 999_999 : PLANS[billing.pro ? "pro" : "free"].actions,
    month,
    pro,
    unlimited,
  };
}

/** Count weighted AI action(s) against the account-level monthly allowance, or refuse if used up. */
export async function spend(amount = 1): Promise<void> {
  const cost = Math.max(1, Math.round(amount));
  await syncBilling();
  const acc = getAccount();
  const { used, limit, month, pro, unlimited } = allowance();
  if (!unlimited && hosted() && used + cost > limit) {
    throw new LlmError(
      pro
        ? "You've used this month's AI actions. They reset on the 1st."
        : used >= limit
          ? "You've used your free AI actions for this month. Upgrade on the Account screen for more."
          : `This action uses ${cost} AI credits, and you have ${Math.max(0, limit - used)} left this month. Upgrade on the Account screen for more.`,
      402
    );
  }
  acc.usage = { month, count: used + cost };
  saveAccount();
}

/** Refunds weighted AI action(s) when an AI request fails before delivering output. */
export async function refundSpend(amount = 1): Promise<void> {
  const cost = Math.max(1, Math.round(amount));
  try {
    await refresh();
    const acc = getAccount();
    const month = new Date().toISOString().slice(0, 7);
    if (acc.usage.month === month && acc.usage.count > 0) {
      acc.usage = { month, count: Math.max(0, acc.usage.count - cost) };
      saveAccount();
      await commit();
    }
  } catch {
    // Never mask the original failure when refunding.
  }
}
