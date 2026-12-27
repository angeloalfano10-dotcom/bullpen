import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { withUser } from "@/lib/api";
import { checkout, portal } from "@/lib/billing";

const body = z.object({ type: z.enum(["checkout", "portal"]) });

function verifiedOrigin(req: NextRequest): string {
  const envUrl = process.env.CONTEXT === "production" ? process.env.URL : process.env.DEPLOY_PRIME_URL || process.env.URL;
  if (envUrl) {
    try {
      return new URL(envUrl).origin;
    } catch {}
  }
  const host = req.headers.get("x-forwarded-host")?.split(",")[0]?.trim() || req.headers.get("host")?.trim();
  const proto = req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() || "https";
  if (host && /^[a-z0-9.-]+(?::\d+)?$/i.test(host)) return `${proto}://${host}`;
  return req.nextUrl.origin;
}

/** Returns a Stripe page to send the person to. Card details never touch this app. */
export const POST = withUser(async (req, user) => {
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "That didn't work." }, { status: 400 });
  const origin = verifiedOrigin(req);
  return NextResponse.json({ url: parsed.data.type === "checkout" ? await checkout(user, origin) : await portal(origin) });
});
