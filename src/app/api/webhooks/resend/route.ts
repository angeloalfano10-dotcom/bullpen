// Resend webhook: fails closed without RESEND_WEBHOOK_SECRET, enforces global + account suppression on bounces/complaints.
import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { decodeOwner, ownerForProviderEmail, runWithData, suppressEmail, suppressEmailGlobal } from "@/lib/data";
import { getState, save } from "@/lib/store";
import { logTelemetry, reportError } from "@/lib/telemetry";

export const dynamic = "force-dynamic";

function verifySvix(raw: string, req: NextRequest, secret: string): boolean {
  const id = req.headers.get("svix-id");
  const timestamp = req.headers.get("svix-timestamp");
  const signature = req.headers.get("svix-signature");
  if (!id || !timestamp || !signature) return false;
  const ts = Number.parseInt(timestamp, 10);
  if (!Number.isFinite(ts) || Math.abs(Date.now() / 1000 - ts) > 300) return false;
  const keyBytes = Buffer.from(secret.replace(/^whsec_/, ""), "base64");
  const expected = crypto.createHmac("sha256", keyBytes).update(`${id}.${timestamp}.${raw}`).digest("base64");
  const candidates = signature
    .split(" ")
    .map((p) => p.split(",")[1])
    .filter(Boolean);
  return candidates.some((c) => {
    const a = Buffer.from(c, "utf8");
    const b = Buffer.from(expected, "utf8");
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  });
}

export async function POST(req: NextRequest) {
  const secret = process.env.RESEND_WEBHOOK_SECRET?.trim();
  if (!secret) {
    return NextResponse.json({ error: "Resend webhook secret is not configured." }, { status: 503 });
  }
  const raw = await req.text();
  if (!verifySvix(raw, req, secret)) {
    return NextResponse.json({ error: "Invalid webhook signature." }, { status: 400 });
  }

  let payload: { type?: string; data?: { email_id?: string; to?: string[] | string } };
  try {
    payload = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }

  const eventType = payload.type ?? "";
  if (eventType !== "email.bounced" && eventType !== "email.complained") {
    return NextResponse.json({ received: true });
  }

  try {
    const emailId = payload.data?.email_id;
    const rawTo = payload.data?.to;
    const recipients = Array.isArray(rawTo) ? rawTo : typeof rawTo === "string" ? [rawTo] : [];

    // Always suppress globally across all tenants to protect shared sender domain reputation.
    for (const addr of recipients) await suppressEmailGlobal(addr, eventType);

    const owner = emailId ? await ownerForProviderEmail(emailId) : null;
    if (owner) {
      const { userId } = decodeOwner(owner);
      for (const addr of recipients) await suppressEmail(userId, addr);
      await runWithData(owner, "", async () => {
        const state = getState();
        const entry = state.outbox.find((e) => e.providerId === emailId);
        if (entry) {
          entry.status = "failed";
          entry.error = eventType === "email.complained" ? "Recipient marked as spam (suppressed)." : "Email bounced (suppressed).";
          save();
        }
      });
      logTelemetry("resend.suppressed", { eventType, count: recipients.length });
    }
    return NextResponse.json({ received: true });
  } catch (err) {
    reportError(err, { route: "/api/webhooks/resend", eventType });
    return NextResponse.json({ error: "Webhook processing failed." }, { status: 500 });
  }
}
