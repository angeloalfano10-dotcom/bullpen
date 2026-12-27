import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { refundSpend, slowly, withUser } from "@/lib/api";
import { spend } from "@/lib/billing";
import { commit, refresh } from "@/lib/data";
import { SCALE_GOALS, START_GOALS } from "@/lib/goals";
import { requireKey } from "@/lib/llm";
import { CURRENCIES } from "@/lib/money";
import { writeNextWave, writePlan } from "@/lib/plan";
import { claimSlug, readVisits } from "@/lib/public";
import { checkSite } from "@/lib/site-check";
import { emptyState, type BusinessIdea, type Mode, type Quote } from "@/lib/state";
import { getState, save } from "@/lib/store";
import { view } from "@/lib/view";

const ideaSchema = z.object({
  id: z.string().max(80).default("idea"),
  name: z.string().max(120),
  pitch: z.string().max(300).default(""),
  whoBuys: z.string().max(400).default(""),
  whatTheyGet: z.string().max(500).default(""),
  price: z.string().max(140).default(""),
  currency: z.string().max(10).optional(),
  whyTheyPay: z.string().max(400).default(""),
  freeSample: z.string().max(500).default(""),
  aiWorkflow: z.string().max(500).default(""),
  whereToFind: z.string().max(400).default(""),
  messageToSend: z.string().max(600).default(""),
  sixtyDayPath: z.string().max(400).default(""),
  points: z.array(z.string().max(140)).max(8).default([]),
  viability: z.number().int().min(1).max(10).default(7),
  risk: z.string().max(300).default(""),
  firstLeadSearch: z.object({ who: z.string().max(140).default(""), where: z.string().max(120).default("") }).default({ who: "", where: "" }),
  starterQuote: z
    .object({
      title: z.string().max(120).default(""),
      intro: z.string().max(600).default(""),
      lines: z.array(z.object({ label: z.string().max(160), amount: z.number().min(0) })).max(10).default([]),
    })
    .default({ title: "", intro: "", lines: [] }),
});

const body = z
  .object({
    mode: z.enum(["start", "scale"]).optional(),
    nextWave: z.boolean().optional(),
    url: z.string().trim().max(300).default(""),
    about: z.string().trim().max(1500).default(""),
    hard: z.string().trim().max(1000).default(""),
    goal: z.string().trim().max(160).default(""),
    idea: ideaSchema.optional(),
    customIdea: z.string().trim().max(1500).default(""),
    location: z.string().trim().max(120).default(""),
    country: z.string().trim().max(80).default(""),
  })
  .refine(
    (b) => {
      if (b.nextWave) return true;
      if (b.mode === "start" || b.idea || b.customIdea) {
        return Boolean(b.idea || b.customIdea.length >= 6 || b.about.length >= 6);
      }
      return Boolean(b.url || b.about.length >= 10);
    },
    { message: "Give us your website, your business idea, or a sentence or two about your business." }
  );

const VALID_CURRENCIES = new Set<string>(CURRENCIES);

/** Generates a Start launch plan, a Scale growth plan, or the next wave of 5 moves. */
export const POST = withUser(async (req, user) => {
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Give us your website, or a sentence or two about your business." },
      { status: 400 }
    );
  }

  const input = parsed.data;
  const current = getState();

  if (input.nextWave) {
    if (!current.business) {
      return NextResponse.json({ error: "Set up your business first before generating the next 5 moves." }, { status: 400 });
    }
    requireKey();
    await spend();
    await commit();

    return await slowly(async () => {
      try {
        const nextFixes = await writeNextWave({
          state: getState(),
          goal: input.goal || current.business?.goal,
          hard: input.hard,
        });
        await refresh();
        const state = getState();
        state.fixes = nextFixes;
        if (input.goal && state.business) state.business.goal = input.goal;
        save();
        await commit();
        return view(user, await readVisits(user.id));
      } catch (err) {
        await refundSpend();
        throw err;
      }
    });
  }

  const mode: Mode = input.mode ?? (input.idea || input.customIdea ? "start" : "scale");
  const goal = input.goal || (mode === "start" ? START_GOALS[0] : SCALE_GOALS[0]);

  requireKey();
  // Read the live site BEFORE spend() so a mistyped URL never burns an AI action.
  const site = mode === "scale" && input.url ? await checkSite(input.url) : null;
  await spend();
  await commit();

  return await slowly(async () => {
    try {
      const plan = await writePlan({
        mode,
        about: input.about,
        goal,
        hard: input.hard,
        site,
        idea: input.idea as BusinessIdea | undefined,
        customIdea: input.customIdea,
        location: input.location,
        country: input.country,
      });

      await refresh();
      const old = getState();
      const wanted =
        plan.business.name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "")
          .slice(0, 40) || "business";
      const slug = old.page?.published ? old.page.slug : await claimSlug(wanted, user.id);

      await refresh();
      const state = getState();
      const { billing, usage, customers, quotes, visits } = state;
      const currency = plan.currency && VALID_CURRENCIES.has(plan.currency) ? plan.currency : state.currency;
      const now = new Date().toISOString();

      // Seed 1 draft starter quote in Start mode if the user doesn't have any quotes yet.
      let nextQuotes: Quote[] = quotes;
      if (mode === "start" && quotes.length === 0 && plan.starterQuote && plan.starterQuote.lines.length > 0) {
        const seeded: Quote = {
          id: crypto.randomUUID(),
          customerId: customers[0]?.id ?? "",
          title: plan.starterQuote.title.slice(0, 120),
          intro: plan.starterQuote.intro.slice(0, 1500),
          lines: plan.starterQuote.lines.slice(0, 6).map((l) => ({
            id: crypto.randomUUID(),
            text: l.label.slice(0, 300),
            qty: 1,
            price: Math.max(0, l.amount),
          })),
          note: "",
          currency,
          status: "draft",
          createdAt: now,
          updatedAt: now,
        };
        nextQuotes = [seeded];
      }

      // Preserve site.history when re-scanning the same URL/host in Scale mode.
      const sameSite = Boolean(
        site && state.site && (state.site.url === site.check.url || state.site.host === site.check.host)
      );
      const nextSite = site
        ? {
            ...site.check,
            text: site.text,
            history: sameSite
              ? [...state.site!.history.slice(-29), { at: now, score: site.check.score }]
              : [{ at: now, score: site.check.score }],
          }
        : null;

      Object.assign(state, emptyState(), {
        mode,
        billing,
        usage,
        customers,
        quotes: nextQuotes,
        visits,
        currency,
        business: plan.business,
        fixes: plan.fixes,
        // A page that is already live stays untouched.
        page: state.page?.published
          ? state.page
          : { ...plan.page, slug, contact: state.page?.contact ?? "", published: false },
        site: nextSite,
      });

      save();
      await commit();
      return view(user, await readVisits(user.id));
    } catch (err) {
      await refundSpend();
      throw err;
    }
  });
});
