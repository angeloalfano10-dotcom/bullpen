import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { launchDepartmentSprint, startTask } from "@/lib/ai";
import { withUser } from "@/lib/api";
import { refundSpend, spend } from "@/lib/billing";
import { commit } from "@/lib/data";
import { LlmError, requireKey } from "@/lib/llm";
import { CURRENCIES } from "@/lib/money";
import { claimSlug, readVisits, releaseQuote, releaseSlug } from "@/lib/public";
import { runSales, salesActions, type SalesAction } from "@/lib/sales";
import { checkSite } from "@/lib/site-check";
import { emptyState, type Task } from "@/lib/state";
import { getState, newId, save } from "@/lib/store";
import { view } from "@/lib/view";

const text = (max: number) => z.string().trim().max(max);
const businessPatch = z
  .object({
    name: text(80).min(1),
    pitch: text(240),
    offer: text(400),
    customers: text(240),
    problem: text(240),
    goal: text(160),
    location: text(120),
    country: text(80),
    icp: text(240),
    pricing: text(160),
    freeSample: text(500),
    aiWorkflow: text(500),
    sixtyDayPath: text(500),
    risk: text(300),
    whyNotAi: text(400),
    outreachScript: text(1500),
  })
  .partial();

const action = z.discriminatedUnion("type", [
  z.object({ type: z.literal("startFix"), id: z.string() }),
  z.object({ type: z.literal("runSprint") }),
  z.object({ type: z.literal("recheck") }),
  z.object({ type: z.literal("startTask"), id: z.string() }),
  z.object({ type: z.literal("deleteTask"), id: z.string() }),
  z.object({ type: z.literal("tick"), id: z.string(), on: z.boolean() }),
  z.object({
    type: z.literal("savePage"),
    page: z.object({
      headline: text(120).min(1, "Add a headline."),
      subheadline: text(240),
      points: z.array(text(160)).max(6),
      price: text(60),
      button: text(40),
      contact: text(120),
    }),
  }),
  z.object({
    type: z.literal("applyPageDraft"),
    page: z
      .object({
        headline: text(120),
        subheadline: text(240),
        points: z.array(text(160)).max(6),
        price: text(60),
        button: text(40),
        contact: text(120),
      })
      .partial(),
  }),
  z.object({
    type: z.literal("updateBusiness"),
    business: businessPatch.optional(),
    currency: z.enum(CURRENCIES).optional(),
    mode: z.enum(["start", "scale"]).optional(),
  }),
  z.object({ type: z.literal("publish"), on: z.boolean() }),
  z.object({ type: z.literal("reset") }),
  ...salesActions,
]);

function resolveOrigin(req: NextRequest): string {
  const envUrl = process.env.CONTEXT === "production" ? process.env.URL : process.env.DEPLOY_PRIME_URL || process.env.URL;
  if (envUrl) {
    try {
      return new URL(envUrl).origin;
    } catch {}
  }
  return req.nextUrl.origin;
}

export const POST = withUser(async (req: NextRequest, user) => {
  const parsed = action.safeParse(await req.json().catch(() => null));
  if (!parsed.success) throw new LlmError(parsed.error.issues[0]?.message ?? "That didn't work.", 400);
  const input = parsed.data;
  const state = getState();
  let extra: Record<string, unknown> | undefined;

  if (input.type === "startFix") {
    const fix = state.fixes.find((f) => f.id === input.id);
    if (!fix || fix.kind !== "work") throw new LlmError("That fix can't be started.", 400);
    if (!state.tasks.some((t) => t.fix === fix.id && t.status === "running")) {
      const at = new Date().toISOString();
      const task: Task = {
        id: newId(),
        agent: fix.agent,
        title: fix.title,
        brief: `${fix.brief}\n\nWhat we noticed: ${fix.seen}\nHand over: ${fix.get}`,
        fix: fix.id,
        status: "proposed",
        createdAt: at,
        updatedAt: at,
      };
      requireKey();
      await spend();
      state.tasks = [task, ...state.tasks.filter((t) => !(t.fix === fix.id && t.status === "failed"))];
      startTask(task);
    }
  } else if (input.type === "runSprint") {
    if (!state.business) throw new LlmError("Set up your business first.", 400);
    const activeSprint =
      state.sprint &&
      state.tasks.some((t) => t.sprintId === state.sprint!.id && (t.status === "running" || t.status === "queued"));
    if (activeSprint) throw new LlmError("Your team is already running a sprint.", 409);
    requireKey();
    await spend();
    await commit();
    try {
      await launchDepartmentSprint(resolveOrigin(req), "sprint");
    } catch (err) {
      await refundSpend();
      throw err;
    }
  } else if (input.type === "recheck") {
    if (!state.site) throw new LlmError("There's no website to check.", 400);
    const { check, text: siteText } = await checkSite(state.site.url);
    state.site = { ...check, text: siteText, history: [...state.site.history, { at: new Date().toISOString(), score: check.score }].slice(-30) };
  } else if (input.type === "startTask") {
    const task = state.tasks.find((t) => t.id === input.id);
    if (!task) throw new LlmError("That task is gone.", 404);
    if (task.status !== "running") {
      requireKey();
      await spend();
      startTask(task);
    }
  } else if (input.type === "deleteTask") {
    state.tasks = state.tasks.filter((t) => t.id !== input.id);
  } else if (input.type === "tick") {
    const rest = state.checked.filter((id) => id !== input.id);
    state.checked = input.on && state.fixes.some((f) => f.id === input.id) ? [...rest, input.id] : rest;
  } else if (input.type === "savePage") {
    if (!state.page) throw new LlmError("Tell us about your business first.", 400);
    Object.assign(state.page, input.page, { points: input.page.points.filter(Boolean) });
  } else if (input.type === "applyPageDraft") {
    const patch = input.page;
    if (!state.page) {
      const wanted = state.business?.name || patch.headline || "business";
      const slug = await claimSlug(wanted, user.id);
      state.page = {
        slug,
        headline: patch.headline || state.business?.name || "Welcome",
        subheadline: patch.subheadline || state.business?.pitch || "",
        points: (patch.points ?? []).filter(Boolean),
        price: patch.price ?? "",
        button: patch.button || "Get in touch",
        contact: patch.contact ?? "",
        published: false,
      };
    } else {
      if (patch.headline) state.page.headline = patch.headline;
      if (patch.subheadline !== undefined) state.page.subheadline = patch.subheadline;
      if (patch.points !== undefined) state.page.points = patch.points.filter(Boolean);
      if (patch.price !== undefined) state.page.price = patch.price;
      if (patch.button !== undefined && patch.button) state.page.button = patch.button;
      if (patch.contact !== undefined) state.page.contact = patch.contact;
    }
  } else if (input.type === "updateBusiness") {
    if (input.currency) state.currency = input.currency;
    if (input.mode) state.mode = input.mode;
    if (input.business) {
      if (state.business) {
        Object.assign(state.business, input.business);
      } else if (input.business.name) {
        state.business = {
          name: input.business.name,
          pitch: input.business.pitch ?? "",
          offer: input.business.offer ?? "",
          ...input.business,
        };
      }
    }
  } else if (input.type === "publish") {
    if (!state.page) throw new LlmError("Tell us about your business first.", 400);
    state.page.published = input.on;
  } else if (input.type === "reset") {
    const oldSlug = state.page?.slug;
    const oldQuotes = state.quotes.map((q) => q.id);
    const { billing, usage } = state;
    Object.assign(state, emptyState(), { billing, usage });
    await Promise.all([oldSlug ? releaseSlug(oldSlug, user.id) : Promise.resolve(), ...oldQuotes.map((id) => releaseQuote(id, user.id))]);
  } else {
    const res = await runSales(input as SalesAction, user.id);
    if (input.type === "contacted") {
      const c = state.customers.find((x) => x.id === input.id);
      if (c) c.draftMessage = undefined;
    }
    if (input.type === "duplicateQuote" && res?.id) {
      extra = { ok: true, id: res.id };
    }
  }
  save();
  const visits = await readVisits(user.id);
  const payload = view(user, visits);
  return NextResponse.json(extra ? { ...payload, ...extra } : payload);
});
