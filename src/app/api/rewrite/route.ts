import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { refundSpend, slowly, withUser } from "@/lib/api";
import { spend } from "@/lib/billing";
import { commit } from "@/lib/data";
import { complete, LlmError, readJson, requireKey } from "@/lib/llm";
import { normalizeRichPage, RICH_PAGE_PROMPT_GUIDE, RICH_PAGE_SCHEMA, richPageZod } from "@/lib/plan";
import { COSTS } from "@/lib/plans";
import { PAGE_THEMES } from "@/lib/state";
import { getState } from "@/lib/store";

const inputPage = z.object({
  headline: z.string().default(""),
  subheadline: z.string().default(""),
  points: z.array(z.string()).default([]),
  price: z.string().default(""),
  button: z.string().default("Get in touch"),
  theme: z.enum(PAGE_THEMES).optional(),
  badge: z.string().optional(),
  proofStats: z.array(z.object({ value: z.string(), label: z.string() })).optional(),
  steps: z.array(z.object({ title: z.string(), detail: z.string() })).optional(),
  packages: z
    .array(
      z.object({
        name: z.string(),
        price: z.string(),
        summary: z.string(),
        deliverables: z.array(z.string()),
        featured: z.boolean().optional(),
      })
    )
    .optional(),
  guarantee: z.string().optional(),
  faqs: z.array(z.object({ q: z.string(), a: z.string() })).optional(),
});

const body = z
  .object({
    instruction: z.string().trim().max(800).default(""),
    fullUpgrade: z.boolean().optional(),
    page: inputPage,
  })
  .refine((d) => d.fullUpgrade || d.instruction.length >= 1, {
    message: "Tell Sam what to change, or use Full Website Upgrade.",
  });

/** Sam rewrites or fully upgrades the hosted multi-section website using business & site-audit context. */
export const POST = withUser(async (req: NextRequest) => {
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Tell Sam what to change." },
      { status: 400 }
    );
  }

  requireKey();
  await spend(COSTS.rewrite);
  await commit();

  const { page: currentPage, fullUpgrade } = parsed.data;
  const instruction =
    parsed.data.instruction ||
    "Upgrade this into a complete, agency-grade multi-section business website with sharp copy, trust stats, 3-step process, priced packages, guarantee, and objection-busting FAQs.";

  const state = getState();
  const b = state.business;
  const gaps = state.site?.findings.filter((f) => !f.ok).slice(0, 6) ?? [];

  const context = [
    b
      ? [
          `Mode: ${state.mode === "start" ? "Starting a new business" : "Scaling an existing business"}.`,
          `Business: ${b.name}. ${b.pitch}`,
          `Offer: ${b.offer}`,
          b.whyNotAi ? `Why buyers pay for this instead of AI: ${b.whyNotAi}` : "",
          b.customers ? `Target buyers: ${b.customers}` : "",
          b.location ? `Location: ${b.location}${b.country ? `, ${b.country}` : ""}` : "",
          b.pricing ? `Pricing: ${b.pricing}` : "",
          b.freeSample ? `Risk-free opener / proof: ${b.freeSample}` : "",
          `Workspace currency: ${state.currency}.`,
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
        maxTokens: 3200,
        maxAttempts: 2,
        timeoutMs: 22_000,
        signal: req.signal,
        route: fullUpgrade ? "rewrite.full" : "rewrite.edit",
        schema: RICH_PAGE_SCHEMA,
        messages: [
          {
            role: "system",
            content: fullUpgrade
              ? "You are Sam, an agency-grade web designer and conversion copywriter. Build a complete, sharp, multi-section business website that looks and reads like a $5,000 studio site. Plain, direct words. No em dashes, no fluff, no fake reviews or fabricated past revenue stats."
              : "You are Sam, a sharp web copywriter. Apply the owner's instruction cleanly to their website while preserving every other section intact (and filling any missing rich sections thoughtfully). Plain, clear words. No em dashes, no buzzwords. Never invent fake reviews or fabricated past revenue stats.",
          },
          {
            role: "user",
            content: `${context ? `<business_context>\n${context}\n</business_context>\n\n` : ""}Current page JSON:\n${JSON.stringify(currentPage)}\n\nOwner's instruction: ${instruction}\n\n${RICH_PAGE_PROMPT_GUIDE}\n\nReply as JSON matching the full page schema.`,
          },
        ],
      });
      try {
        const parsedRich = richPageZod.parse(readJson(reply.text));
        return normalizeRichPage(parsedRich, {
          points: currentPage.points,
          price: currentPage.price,
          button: currentPage.button || "Get in touch",
          location: b?.location && !/^(online|global)$/i.test(b.location) ? b.location : undefined,
        });
      } catch {
        throw new LlmError("Sam's rewrite didn't come out cleanly. Please try again.");
      }
    } catch (err) {
      await refundSpend(COSTS.rewrite);
      throw err;
    }
  }, req.signal);
});
