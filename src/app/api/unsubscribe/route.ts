// RFC 8058 One-Click Unsubscribe endpoint (GET for browser link, POST for email client List-Unsubscribe-Post).
import { NextRequest, NextResponse } from "next/server";
import { decodeOwner, runWithData, suppressEmail, suppressEmailGlobal } from "@/lib/data";
import { verifyUnsubscribeToken } from "@/lib/email";
import { getState, save } from "@/lib/store";
import { logTelemetry } from "@/lib/telemetry";

export const dynamic = "force-dynamic";

async function processUnsubscribe(token: string): Promise<{ ok: boolean; email?: string }> {
  const verified = verifyUnsubscribeToken(token);
  if (!verified) return { ok: false };
  await suppressEmailGlobal(verified.email, "unsubscribe");
  if (verified.ownerKey) {
    const { userId } = decodeOwner(verified.ownerKey);
    await suppressEmail(userId, verified.email);
    await runWithData(verified.ownerKey, "", async () => {
      const state = getState();
      const c = state.customers.find((x) => x.email.toLowerCase() === verified.email);
      if (c) {
        c.sequence = { ...(c.sequence ?? { step: 0 }), paused: true };
        c.draftMessage = undefined;
        c.log = [
          ...c.log,
          { id: `unsub-${Date.now()}`, at: new Date().toISOString(), text: "Unsubscribed from outreach emails", kind: "note" as const },
        ].slice(-100);
        save();
      }
    }).catch(() => {});
  }
  logTelemetry("email.unsubscribed", { hasOwner: Boolean(verified.ownerKey) });
  return { ok: true, email: verified.email };
}

export async function POST(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("token")?.trim() ?? "";
  const res = await processUnsubscribe(token);
  if (!res.ok) return NextResponse.json({ error: "Invalid unsubscribe link." }, { status: 400 });
  return NextResponse.json({ ok: true, unsubscribed: true });
}

export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("token")?.trim() ?? "";
  const res = await processUnsubscribe(token);
  const body = res.ok
    ? `<!doctype html><html lang="en"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>Unsubscribed</title></head><body style="font-family:system-ui,sans-serif;max-width:480px;margin:80px auto;padding:0 20px;color:#18181b;line-height:1.6;"><h1 style="font-size:22px;margin:0 0 12px;">You're unsubscribed</h1><p style="color:#52525b;">We've removed your email address from future outreach messages and won't follow up again.</p></body></html>`
    : `<!doctype html><html lang="en"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>Invalid link</title></head><body style="font-family:system-ui,sans-serif;max-width:480px;margin:80px auto;padding:0 20px;color:#18181b;line-height:1.6;"><h1 style="font-size:22px;margin:0 0 12px;">Invalid unsubscribe link</h1><p style="color:#52525b;">This link appears incomplete or invalid. Reply "no thanks" to the email and we'll stop right away.</p></body></html>`;
  return new NextResponse(body, {
    status: res.ok ? 200 : 400,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
  });
}
