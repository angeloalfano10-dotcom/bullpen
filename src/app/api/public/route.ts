import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { rateLimit } from "@/lib/api";
import { fail } from "@/lib/http";
import { addEnquiry, answerQuote, askQuoteQuestion, openQuote, recordPageEvent, resolveDomain } from "@/lib/public";

const slug = z.string().regex(/^[a-z0-9-]{1,60}$/);
const text = (max: number) => z.string().trim().max(max);
const body = z.discriminatedUnion("type", [
  z.object({ type: z.literal("visit"), slug, source: text(200).optional() }),
  z.object({ type: z.literal("event"), slug, event: z.enum(["visit", "package_click", "booking_click"]), source: text(200).optional() }),
  // "company" is a trap field: people never see it, bots fill it in (silently accepted with 200 to not tip off bots).
  z.object({
    type: z.literal("enquiry"),
    slug,
    name: text(120).min(1, "Add your name."),
    email: z.string().trim().toLowerCase().email("Enter a valid email address.").max(200),
    phone: text(40),
    message: text(2000),
    packageName: text(120).optional(),
    company: z.string().max(200).optional(),
  }),
  z.object({ type: z.literal("open"), id: z.string().uuid() }),
  z.object({ type: z.literal("question"), id: z.string().uuid(), text: text(1000).min(2, "Write your question first.") }),
  z.object({ type: z.literal("answer"), id: z.string().uuid(), version: z.string(), yes: z.boolean(), name: text(120).min(1, "Type your name.") }),
]);

const LIMITS = {
  enquiry: { bucket: "pub-enquiry", max: 10, windowSec: 600 },
  answer: { bucket: "pub-answer", max: 20, windowSec: 600 },
  question: { bucket: "pub-question", max: 15, windowSec: 600 },
  visit: { bucket: "pub-visit", max: 120, windowSec: 60 },
  event: { bucket: "pub-event", max: 120, windowSec: 60 },
  open: { bucket: "pub-open", max: 120, windowSec: 60 },
} as const;

/** Resolves a custom hostname to a hosted page slug for middleware rewriting. */
export async function GET(req: NextRequest) {
  const domain = req.nextUrl.searchParams.get("domain")?.trim() ?? "";
  if (!domain) return NextResponse.json({ error: "Missing domain." }, { status: 400 });
  const resolved = await resolveDomain(domain);
  return resolved ? NextResponse.json({ slug: resolved }) : NextResponse.json({ error: "Not found." }, { status: 404 });
}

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
    if (input.type === "enquiry") {
      // Silent honeypot sink: bots receive a plausible 200 without creating CRM spam.
      if (input.company && input.company.trim().length > 0) {
        return NextResponse.json({ ok: true, confirmedEmail: false });
      }
      const res = await addEnquiry(input.slug, input);
      return res ? NextResponse.json(res) : NextResponse.json({ error: "This isn't available any more." }, { status: 404 });
    }
    const done =
      input.type === "visit"
        ? await recordPageEvent(input.slug, "visit", input.source)
        : input.type === "event"
          ? await recordPageEvent(input.slug, input.event, input.source)
          : input.type === "open"
            ? await openQuote(input.id)
            : input.type === "question"
              ? await askQuoteQuestion(input.id, input.text)
              : await answerQuote(input.id, input.version, input.yes, input.name);
    return done ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "This isn't available any more." }, { status: 404 });
  } catch (err) {
    return fail(err);
  }
}
