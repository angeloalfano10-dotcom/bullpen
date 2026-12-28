import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { launchDepartmentSprint } from "@/lib/ai";
import { refundSpend, slowly, withUser } from "@/lib/api";
import { spend } from "@/lib/billing";
import { commit, currentOwnerKey, currentWorkspaceId, listWorkspaces, refresh, registerWorkspace } from "@/lib/data";
import { SCALE_GOALS, START_GOALS } from "@/lib/goals";
import { requireKey } from "@/lib/llm";
import { CURRENCIES } from "@/lib/money";
import { writeNextWave, writePlan } from "@/lib/plan";
import { COSTS } from "@/lib/plans";
import { claimSlug, readFunnel, readVisits, releaseSlug } from "@/lib/public";
import { checkSite } from "@/lib/site-check";
import type { BusinessIdea, Mode, PastPlan, Quote } from "@/lib/state";
import { getState, save } from "@/lib/store";
import { view } from "@/lib/view";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const ideaSchema = z.object({
  id: z.string().max(80).default("idea"),
  name: z.string().max(120),
  pitch: z.string().max(300).default(""),
  whyNotAi: z.string().max(400).optional(),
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

function resolveOrigin(req: NextRequest): string {
  const envUrl =
    process.env.CONTEXT === "production" ? process.env.URL : process.env.DEPLOY_PRIME_URL || process.env.URL;
  if (envUrl) {
    try {
      return new URL(envUrl).origin;
    } catch {}
  }
  return req.nextUrl.origin;
}

/** Generates a Start launch plan or Scale growth plan, auto-launches the 4-department kickoff sprint, or writes the next wave of 5 moves.
 *  Non-destructive: archives old fixes to pastPlans and preserves messages, tasks, checked items, customers, quotes, outbox, and autopilot. */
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
  const origin = resolveOrigin(req);

  if (input.nextWave) {
    if (!current.business) {
      return NextResponse.json({ error: "Set up your business first before generating the next 5 moves." }, { status: 400 });
    }
    requireKey();
    await spend(COSTS.plan);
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
        if (state.fixes.length) {
          const archived: PastPlan = {
            goal: state.business?.goal || "Previous wave",
            createdAt: new Date().toISOString(),
            fixes: state.fixes,
          };
          state.pastPlans = [archived, ...(state.pastPlans ?? [])].slice(0, 5);
        }
        state.fixes = nextFixes;
        if (input.goal && state.business) state.business.goal = input.goal;
        save();
        await commit();
        const wsId = currentWorkspaceId();
        const [visits, workspaces, funnel] = await Promise.all([
          readVisits(user.id, 30, wsId),
          listWorkspaces(user.id, wsId),
          readFunnel(user.id, wsId),
        ]);
        return view(user, visits, workspaces, funnel);
      } catch (err) {
        await refundSpend(COSTS.plan);
        throw err;
      }
    }, req.signal);
  }

  const mode: Mode = input.mode ?? (input.idea || input.customIdea ? "start" : "scale");
  const goal = input.goal || (mode === "start" ? START_GOALS[0] : SCALE_GOALS[0]);

  requireKey();
  // Read the live site BEFORE spend() so a mistyped URL never burns AI credits.
  const site = mode === "scale" && input.url ? await checkSite(input.url) : null;
  await spend(COSTS.plan);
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
      const ownerKey = currentOwnerKey();
      const wanted =
        plan.business.name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "")
          .slice(0, 40) || "business";

      // Release any old unpublished slug before claiming a fresh one (#11).
      const oldUnpublishedSlug = old.page && !old.page.published ? old.page.slug : undefined;
      const slug = old.page?.published ? old.page.slug : await claimSlug(wanted, ownerKey);
      if (oldUnpublishedSlug && oldUnpublishedSlug !== slug) {
        await releaseSlug(oldUnpublishedSlug, ownerKey);
      }

      await refresh();
      const state = getState();
      const currency = plan.currency && VALID_CURRENCIES.has(plan.currency) ? plan.currency : state.currency;
      const now = new Date().toISOString();

      // Archive previous plan moves instead of wiping history (#18).
      if (state.fixes.length) {
        const archived: PastPlan = {
          goal: state.business?.goal || "Previous plan",
          createdAt: now,
          fixes: state.fixes,
        };
        state.pastPlans = [archived, ...(state.pastPlans ?? [])].slice(0, 5);
      }

      // Auto-seed ownerEmail & replyToEmail from logged-in user's email when valid (#6).
      const userEmail = user.email && EMAIL_RE.test(user.email) ? user.email.trim() : undefined;
      const prevBiz = state.business;
      const mergedBusiness = {
        ...plan.business,
        senderName: prevBiz?.senderName || plan.business.name,
        ownerEmail: prevBiz?.ownerEmail || userEmail,
        replyToEmail: prevBiz?.replyToEmail || userEmail,
        ...(prevBiz?.paymentLink ? { paymentLink: prevBiz.paymentLink } : {}),
        ...(prevBiz?.bookingLink ? { bookingLink: prevBiz.bookingLink } : {}),
        ...(prevBiz?.monthlyGoal ? { monthlyGoal: prevBiz.monthlyGoal } : {}),
      };

      // Persist starterQuote directly in Start mode if user has 0 quotes so Elena refines/briefs without duplicating (#10).
      let nextQuotes: Quote[] = state.quotes;
      if (
        mode === "start" &&
        state.quotes.length === 0 &&
        plan.starterQuote &&
        plan.starterQuote.lines.length > 0
      ) {
        const seeded: Quote = {
          id: crypto.randomUUID(),
          customerId: state.customers[0]?.id ?? "",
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
          ...(mergedBusiness.paymentLink ? { paymentLink: mergedBusiness.paymentLink } : {}),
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
        : state.site;

      // Non-destructive update: keep messages, tasks, checked, customers, outbox, autopilot, visits!
      state.mode = mode;
      state.currency = currency;
      state.business = mergedBusiness;
      state.fixes = plan.fixes;
      state.quotes = nextQuotes;
      state.site = mode === "scale" ? nextSite : null;
      if (!state.page?.published) {
        state.page = {
          ...plan.page,
          slug,
          contact: state.page?.contact ?? "",
          published: false,
          ...(mergedBusiness.replyToEmail ? { email: mergedBusiness.replyToEmail } : {}),
          ...(mergedBusiness.bookingLink ? { bookingLink: mergedBusiness.bookingLink } : {}),
        };
      }

      save();
      await commit();
      const wsId = currentWorkspaceId();
      await registerWorkspace(user.id, wsId, mergedBusiness.name, mode);

      // Automatically launch all 4 departments (Sam, Marcus -> Maya, Elena) toward first dollar.
      try {
        await launchDepartmentSprint(origin, "kickoff");
      } catch (err) {
        console.error("Kickoff department sprint failed to launch:", err);
      }

      const [mergedVisits, workspaces, funnel] = await Promise.all([
        readVisits(user.id, 30, wsId),
        listWorkspaces(user.id, wsId),
        readFunnel(user.id, wsId),
      ]);
      return view(user, mergedVisits, workspaces, funnel);
    } catch (err) {
      await refundSpend(COSTS.plan);
      throw err;
    }
  }, req.signal);
});
