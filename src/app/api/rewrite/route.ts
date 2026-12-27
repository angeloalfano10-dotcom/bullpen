import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { refundSpend, slowly, withUser } from "@/lib/api";
import { spend } from "@/lib/billing";
import { commit } from "@/lib/data";
import { complete, LlmError, readJson, requireKey } from "@/lib/llm";
import { getState } from "@/lib/store";

const page = z.object({
  headline: z.string().transform((s) => s.trim().slice(0, 120)),
  subheadline: z.string().transform((s) => s.trim().slice(0, 240)),
  points: z.array(z.string().transform((s) => s.trim().slice(0, 160))).transform((arr) => arr.filter(Boolean).slice(0, 6)),
  price: z.string().transform((s) => s.trim().slice(0, 60)),
  button: z.string().transform((s) => s.trim().slice(0, 40) || "Get in touch"),
});
const body = z.object({ instruction: z.string().trim().min(1).max(600), page });
const str = { type: "string" };
const schema = {
  type: "object",
  properties: { headline: str, subheadline: str, points: { type: "array", items: str }, price: str, button: str },
  required: ["headline", "subheadline", "points", "price", "button"],
  additionalProperties: false,
};

/** Sam rewrites the page text using full business & site-audit context. Nothing is saved until the owner presses Save. */
export const POST = withUser(async (req: NextRequest) => {
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Tell Sam what to change." }, { status: 400 });

  requireKey();
  await spend();
  await commit();

  const state = getState();
  const b = state.business;
  const gaps = state.site?.findings.filter((f) => !f.ok).slice(0, 6) ?? [];

  const context = [
    b
      ? [
          `Mode: ${state.mode === "start" ? "Starting a new business" : "Scaling an existing business"}.`,
          `Business: ${b.name}. ${b.pitch}`,
          `Offer: ${b.offer}`,
          b.customers ? `Target buyers: ${b.customers}` : "",
          b.pricing ? `Pricing: ${b.pricing}` : "",
          b.freeSample ? `Free sample / proof: ${b.freeSample}` : "",
        ]
          .filter(Boolean)
          .join("\n")
      : "",
    state.site
      ? `Current website ${state.site.host} scored ${state.site.score}/100.${
          gaps.length ? ` Gaps visitors notice: ${gaps.map((g) => g.title).join("; ")}.` : ""
        }`
      : "",
  ]
    .filter(Boolean)
    .join("\n\n");

  return await slowly(async () => {
    try {
      const reply = await complete({
        effort: "none",
        maxTokens: 1600,
        maxAttempts: 2,
        schema,
        messages: [
          {
            role: "system",
            content:
              "You are Sam, a sharp web copywriter. Apply the owner's instruction to improve their offer page copy using the business context provided, and keep everything else faithful. Plain, clear words. No em dashes, no buzzwords. Never invent prices, statistics, reviews or guarantees.",
          },
          {
            role: "user",
            content: `${context ? `<business_context>\n${context}\n</business_context>\n\n` : ""}Current page JSON:\n${JSON.stringify(parsed.data.page)}\n\nOwner's instruction: ${parsed.data.instruction}\n\nReply as JSON.`,
          },
        ],
      });
      try {
        return page.parse(readJson(reply.text));
      } catch {
        throw new LlmError("Sam's rewrite didn't come out cleanly. Please try again.");
      }
    } catch (err) {
      await refundSpend();
      throw err;
    }
  });
});
