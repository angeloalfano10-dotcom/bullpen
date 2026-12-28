// Launch health probe: cached 60s storage check, redacted internal errors, verifies OpenRouter, Resend, EMAIL_FROM, Stripe & Turnstile.
import { NextResponse } from "next/server";
import { paymentsOn } from "@/lib/billing";
import { blobs, hosted } from "@/lib/data";
import { emailReadiness } from "@/lib/email";
import { aiStatus } from "@/lib/llm";
import { reportError } from "@/lib/telemetry";

export const dynamic = "force-dynamic";

const healthGlobals = globalThis as { __storageHealth?: { ok: boolean; checkedAt: number } };

async function checkStorage(): Promise<boolean> {
  if (!hosted()) return true;
  const cached = healthGlobals.__storageHealth;
  if (cached && Date.now() - cached.checkedAt < 60_000) return cached.ok;
  try {
    await blobs().get("health/probe", { type: "text" });
    healthGlobals.__storageHealth = { ok: true, checkedAt: Date.now() };
    return true;
  } catch (err) {
    reportError(err, { route: "/api/health" });
    healthGlobals.__storageHealth = { ok: false, checkedAt: Date.now() };
    return false;
  }
}

export async function GET() {
  const ai = aiStatus();
  const email = emailReadiness();
  const stripe = paymentsOn();
  const storageOk = await checkStorage();

  const healthy = ai.configured && storageOk;
  return NextResponse.json(
    {
      status: healthy ? "ok" : "degraded",
      hosted: hosted(),
      checks: {
        openrouter: { ok: ai.configured, model: ai.model },
        storage: { ok: storageOk },
        email: { ok: email.ready, hasResendKey: email.hasResendKey, from: email.from, reason: email.reason },
        stripe: { ok: stripe, webhookConfigured: Boolean(process.env.STRIPE_WEBHOOK_SECRET?.trim()) },
        turnstile: { enabled: Boolean(process.env.TURNSTILE_SECRET_KEY?.trim()) },
      },
      ts: new Date().toISOString(),
    },
    { status: healthy ? 200 : 503, headers: { "Cache-Control": "no-store" } }
  );
}
