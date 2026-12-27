import { NextResponse } from "next/server";
import { z } from "zod";
import { withUser } from "@/lib/api";
import { checkout, portal } from "@/lib/billing";

const body = z.object({ type: z.enum(["checkout", "portal"]) });

/** Returns a Stripe page to send the person to. Card details never touch this app. */
export const POST = withUser(async (req, user) => {
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "That didn't work." }, { status: 400 });
  const origin = req.nextUrl.origin;
  return NextResponse.json({ url: parsed.data.type === "checkout" ? await checkout(user, origin) : await portal(origin) });
});
