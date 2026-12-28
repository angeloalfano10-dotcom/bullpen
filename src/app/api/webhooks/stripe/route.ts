// Stripe webhook: idempotent event deduplication, Pro subscription sync, payment_failed alerts, and quote auto-paid reconciliation.
import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { blobs, hosted, linkStripeCustomer, runWithData, updateAccountById, userIdForStripeCustomer } from "@/lib/data";
import { sendOwnerNotification } from "@/lib/email";
import { runSales } from "@/lib/sales";
import type { BillingStatus } from "@/lib/state";
import { getState, save } from "@/lib/store";
import { logTelemetry, reportError } from "@/lib/telemetry";

export const dynamic = "force-dynamic";

const localSeen = new Set<string>();

async function claimEventId(id: string): Promise<boolean> {
  if (!id) return true;
  if (!hosted()) {
    if (localSeen.has(id)) return false;
    localSeen.add(id);
    if (localSeen.size > 500) localSeen.clear();
    return true;
  }
  try {
    const res = await blobs().set(`stripe-event/${id}`, new Date().toISOString(), { onlyIfNew: true });
    return res.modified;
  } catch {
    return true;
  }
}

function toBillingStatus(status?: string): BillingStatus {
  if (status === "active" || status === "trialing" || status === "past_due" || status === "canceled" || status === "incomplete") {
    return status;
  }
  return "none";
}

function periodEndIso(sub: Stripe.Subscription): string | undefined {
  const raw = sub as unknown as { current_period_end?: number; items?: { data?: { current_period_end?: number }[] } };
  const ts = raw.current_period_end ?? raw.items?.data?.[0]?.current_period_end;
  return typeof ts === "number" && ts > 0 ? new Date(ts * 1000).toISOString() : undefined;
}

export async function POST(req: NextRequest) {
  const secretKey = process.env.STRIPE_SECRET_KEY?.trim();
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  if (!secretKey || !webhookSecret) {
    return NextResponse.json({ error: "Stripe webhook is not configured." }, { status: 503 });
  }
  const sig = req.headers.get("stripe-signature");
  if (!sig) return NextResponse.json({ error: "Missing stripe-signature header." }, { status: 400 });

  const raw = await req.text();
  const client = new Stripe(secretKey);
  let event: Stripe.Event;
  try {
    event = client.webhooks.constructEvent(raw, sig, webhookSecret);
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Invalid signature." }, { status: 400 });
  }

  if (!(await claimEventId(event.id))) {
    return NextResponse.json({ received: true, duplicate: true });
  }

  try {
    if (event.type === "checkout.session.completed") {
      const session = event.data.object as Stripe.Checkout.Session;
      const customerId = typeof session.customer === "string" ? session.customer : session.customer?.id;
      const userId = session.metadata?.userId || (customerId ? await userIdForStripeCustomer(customerId) : null);

      if (session.mode === "subscription" && userId) {
        if (customerId) await linkStripeCustomer(customerId, userId);
        await updateAccountById(userId, (acc) => {
          acc.billing = { pro: true, status: "active", customerId: customerId || acc.billing.customerId, checkedAt: Date.now() };
        });
        logTelemetry("stripe.pro_activated", { userId });
      }

      const quoteId = session.metadata?.quoteId || session.client_reference_id;
      if (quoteId && /^[0-9a-f-]{36}$/i.test(quoteId)) {
        const owner = hosted() ? await blobs().get(`quote/${quoteId}`, { type: "text" }) : "local";
        if (owner) {
          await runWithData(owner, "", async () => {
            await runSales({ type: "markQuotePaid", id: quoteId }, owner);
            save();
          });
          logTelemetry("stripe.quote_paid", { quoteId });
        }
      }
    } else if (
      event.type === "customer.subscription.created" ||
      event.type === "customer.subscription.updated" ||
      event.type === "customer.subscription.deleted"
    ) {
      const sub = event.data.object as Stripe.Subscription;
      const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer?.id;
      const userId = sub.metadata?.userId || (customerId ? await userIdForStripeCustomer(customerId) : null);
      if (userId) {
        const status = toBillingStatus(sub.status);
        const pro = status === "active" || status === "trialing" || status === "past_due";
        await updateAccountById(userId, (acc) => {
          acc.billing = {
            pro,
            status,
            currentPeriodEnd: periodEndIso(sub),
            customerId: customerId || acc.billing.customerId,
            checkedAt: Date.now(),
          };
        });
        logTelemetry("stripe.subscription_sync", { userId, status, pro });
      }
    } else if (event.type === "invoice.payment_failed") {
      const invoice = event.data.object as Stripe.Invoice;
      const customerId = typeof invoice.customer === "string" ? invoice.customer : invoice.customer?.id;
      const userId = customerId ? await userIdForStripeCustomer(customerId) : null;
      if (userId) {
        await updateAccountById(userId, (acc) => {
          acc.billing = { ...acc.billing, status: "past_due", checkedAt: Date.now() };
        });
        const base = process.env.URL?.trim()?.replace(/\/$/, "");
        await runWithData(userId, base || "", async () => {
          const st = getState();
          const to = st.business?.ownerEmail || st.business?.replyToEmail || invoice.customer_email || "";
          if (to) {
            await sendOwnerNotification({
              to,
              subject: "Action needed: your Bullpen Pro payment failed",
              heading: "Your latest Bullpen Pro payment didn't go through",
              lines: [
                "Update your card in the Billing Portal so your Pro features (Daily Nightshift, multiple workspaces, and custom domains) stay active.",
              ],
              actionUrl: base ? `${base}/app/account` : undefined,
              actionLabel: "Update payment method",
            });
          }
        });
        logTelemetry("stripe.payment_failed", { userId });
      }
    }
    return NextResponse.json({ received: true });
  } catch (err) {
    reportError(err, { route: "/api/webhooks/stripe", eventType: event.type });
    return NextResponse.json({ error: "Webhook handler failed." }, { status: 500 });
  }
}
