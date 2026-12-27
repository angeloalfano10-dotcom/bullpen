import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { rateLimit } from "@/lib/api";
import { fail } from "@/lib/http";
import { addEnquiry, answerQuote, countVisit, openQuote } from "@/lib/public";

const slug = z.string().regex(/^[a-z0-9-]{1,60}$/);
const text = (max: number) => z.string().trim().max(max);
const body = z.discriminatedUnion("type", [
  z.object({ type: z.literal("visit"), slug }),
  // "company" is a trap field: people never see it, bots fill it in.
  z.object({
    type: z.literal("enquiry"),
    slug,
    name: text(120).min(1, "Add your name."),
    email: z.string().trim().toLowerCase().email("Enter a valid email address.").max(200),
    phone: text(40),
    message: text(2000),
    company: z.string().max(0),
  }),
  z.object({ type: z.literal("open"), id: z.string().uuid() }),
  z.object({ type: z.literal("answer"), id: z.string().uuid(), version: z.string(), yes: z.boolean(), name: text(120).min(1, "Type your name.") }),
]);

const LIMITS = {
  enquiry: { bucket: "pub-enquiry", max: 10, windowSec: 600 },
  answer: { bucket: "pub-answer", max: 20, windowSec: 600 },
  visit: { bucket: "pub-visit", max: 120, windowSec: 60 },
  open: { bucket: "pub-open", max: 120, windowSec: 60 },
} as const;

/** Everything a visitor or client can do without an account. */
export async function POST(req: NextRequest) {
  try {
    const parsed = body.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "That didn't work." }, { status: 400 });
    const input = parsed.data;
    const lim = LIMITS[input.type];
    if (!(await rateLimit(req, lim.bucket, lim.max, lim.windowSec))) {
      return NextResponse.json({ error: "Too many requests. Please wait a moment and try again." }, { status: 429 });
    }
    const done =
      input.type === "visit"
        ? await countVisit(input.slug)
        : input.type === "enquiry"
          ? await addEnquiry(input.slug, input)
          : input.type === "open"
            ? await openQuote(input.id)
            : await answerQuote(input.id, input.version, input.yes, input.name);
    return done ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "This isn't available any more." }, { status: 404 });
  } catch (err) {
    return fail(err);
  }
}
