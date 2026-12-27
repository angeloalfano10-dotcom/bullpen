import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { launchDepartmentSprint, runUserNightshift, startTask } from "@/lib/ai";
import { withUser, WS_COOKIE } from "@/lib/api";
import { refundSpend, spend } from "@/lib/billing";
import {
  cleanWsId,
  commit,
  currentWorkspaceId,
  listWorkspaces,
  registerAutopilotTarget,
  registerWorkspace,
  removeWorkspace,
  runWithData,
} from "@/lib/data";
import { emailConfigured, sendBusinessEmail, sentTodayCount } from "@/lib/email";
import { LlmError, requireKey } from "@/lib/llm";
import { CURRENCIES, day, money, total } from "@/lib/money";
import { claimSlug, readVisits, releaseQuote, releaseSlug } from "@/lib/public";
import { findCustomer, findQuote, record, runSales, salesActions, type SalesAction } from "@/lib/sales";
import { checkSite } from "@/lib/site-check";
import { emptyState, PAGE_THEMES, type OutboxEntry, type Task } from "@/lib/state";
import { getState, newId, save } from "@/lib/store";
import { view } from "@/lib/view";

const text = (max: number) => z.string().trim().max(max);
const optionalUrl = z.union([z.literal(""), z.string().trim().url().regex(/^https?:/)]);
const optionalEmail = z.union([z.literal(""), z.string().trim().email().max(200)]);

const richPageExtras = {
  theme: z.enum(PAGE_THEMES).optional(),
  accent: text(30).optional(),
  badge: text(120).optional(),
  proofStats: z.array(z.object({ value: text(30), label: text(80) })).max(6).optional(),
  steps: z.array(z.object({ title: text(90), detail: text(260) })).max(6).optional(),
  packages: z
    .array(
      z.object({
        name: text(80),
        price: text(60),
        summary: text(240),
        deliverables: z.array(text(160)).max(10),
        featured: z.boolean().optional(),
      })
    )
    .max(4)
    .optional(),
  guarantee: text(300).optional(),
  faqs: z.array(z.object({ q: text(180), a: text(500) })).max(8).optional(),
  bookingLink: optionalUrl.optional(),
  phone: text(40).optional(),
  whatsapp: text(60).optional(),
  email: optionalEmail.optional(),
  location: text(120).optional(),
};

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
    senderName: text(80),
    replyToEmail: optionalEmail,
    ownerEmail: optionalEmail,
    paymentLink: optionalUrl,
    bookingLink: optionalUrl,
    monthlyGoal: z.number().min(0).max(1e9).nullable(),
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
      ...richPageExtras,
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
        ...richPageExtras,
      })
      .partial(),
  }),
  z.object({
    type: z.literal("updateBusiness"),
    business: businessPatch.optional(),
    currency: z.enum(CURRENCIES).optional(),
    mode: z.enum(["start", "scale"]).optional(),
  }),
  z.object({
    type: z.literal("sendEmail"),
    to: z.string().trim().email("Enter a valid email address.").max(200),
    toName: text(120).optional(),
    customerId: z.string().optional(),
    subject: text(200).min(1, "Add a subject line."),
    body: text(6000).min(1, "Write your message first."),
  }),
  z.object({ type: z.literal("sendQuoteEmail"), id: z.string() }),
  z.object({
    type: z.literal("saveAutopilot"),
    enabled: z.boolean().optional(),
    autoSend: z.boolean().optional(),
    dailySendCap: z.number().int().min(1).max(25).optional(),
  }),
  z.object({ type: z.literal("runNightshift") }),
  z.object({ type: z.literal("newWorkspace"), name: text(80).optional(), mode: z.enum(["start", "scale"]).optional() }),
  z.object({ type: z.literal("switchWorkspace"), id: z.string().min(1).max(40) }),
  z.object({ type: z.literal("deleteWorkspace"), id: z.string().min(1).max(40) }),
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

function setWsCookie(res: NextResponse, wsId: string) {
  res.cookies.set(WS_COOKIE, wsId, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
  return res;
}

export const POST = withUser(async (req: NextRequest, user) => {
  const parsed = action.safeParse(await req.json().catch(() => null));
  if (!parsed.success) throw new LlmError(parsed.error.issues[0]?.message ?? "That didn't work.", 400);
  const input = parsed.data;
  const state = getState();
  const wsId = currentWorkspaceId();
  let extra: Record<string, unknown> | undefined;

  // --- Multi-Business Workspace Switching ---
  if (input.type === "newWorkspace") {
    const newWsId = `ws-${newId().slice(0, 10)}`;
    const { billing, usage } = state;
    if (state.business?.name) await registerWorkspace(user.id, wsId, state.business.name, state.mode);
    const label = input.name || "New business";
    const newMode = input.mode ?? "start";
    await registerWorkspace(user.id, newWsId, label, newMode);
    const payload = await runWithData(
      user.id,
      req.nextUrl.origin,
      async () => {
        const next = getState();
        Object.assign(next, emptyState(), { billing, usage, mode: newMode });
        save();
        const [visits, workspaces] = await Promise.all([readVisits(user.id, 30, newWsId), listWorkspaces(user.id, newWsId)]);
        return view(user, visits, workspaces);
      },
      newWsId
    );
    return setWsCookie(NextResponse.json(payload), newWsId);
  }

  if (input.type === "switchWorkspace") {
    const targetId = cleanWsId(input.id);
    if (state.business?.name) await registerWorkspace(user.id, wsId, state.business.name, state.mode);
    const payload = await runWithData(
      user.id,
      req.nextUrl.origin,
      async () => {
        const [visits, workspaces] = await Promise.all([readVisits(user.id, 30, targetId), listWorkspaces(user.id, targetId)]);
        return view(user, visits, workspaces);
      },
      targetId
    );
    return setWsCookie(NextResponse.json(payload), targetId);
  }

  if (input.type === "deleteWorkspace") {
    const targetId = cleanWsId(input.id);
    if (targetId === "default") throw new LlmError("Use Delete my work to reset your main workspace.", 400);
    await removeWorkspace(user.id, targetId);
    const nextWsId = wsId === targetId ? "default" : wsId;
    const payload = await runWithData(
      user.id,
      req.nextUrl.origin,
      async () => {
        const [visits, workspaces] = await Promise.all([readVisits(user.id, 30, nextWsId), listWorkspaces(user.id, nextWsId)]);
        return view(user, visits, workspaces);
      },
      nextWsId
    );
    return setWsCookie(NextResponse.json(payload), nextWsId);
  }

  // --- Standard & Autopilot Actions ---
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
  } else if (input.type === "runNightshift") {
    if (!state.business) throw new LlmError("Set up your business first.", 400);
    requireKey();
    await spend();
    await commit();
    try {
      await runUserNightshift(resolveOrigin(req));
    } catch (err) {
      await refundSpend();
      throw err;
    }
  } else if (input.type === "saveAutopilot") {
    if (input.enabled !== undefined) state.autopilot.enabled = input.enabled;
    if (input.autoSend !== undefined) state.autopilot.autoSend = input.autoSend;
    if (input.dailySendCap !== undefined) state.autopilot.dailySendCap = input.dailySendCap;
    await registerAutopilotTarget(user.id, wsId, state.autopilot.enabled);
  } else if (input.type === "sendEmail") {
    const manualCeiling = Math.max(50, state.autopilot.dailySendCap || 5);
    if (sentTodayCount(state.outbox) >= manualCeiling) {
      throw new LlmError("Daily email sending limit reached for today. Try again tomorrow.", 429);
    }
    const res = await sendBusinessEmail({
      to: input.to,
      subject: input.subject,
      text: input.body,
      fromName: state.business?.senderName || state.business?.name,
      replyTo: state.business?.replyToEmail || state.business?.ownerEmail || (user.email.includes("@this-computer") ? undefined : user.email),
    });
    const entry: OutboxEntry = {
      id: newId(),
      to: input.to.toLowerCase(),
      toName: input.toName,
      customerId: input.customerId,
      subject: input.subject,
      body: input.body,
      mode: "manual",
      status: res.ok ? "sent" : res.simulated ? "simulated" : "failed",
      error: res.error,
      providerId: res.id,
      sentAt: new Date().toISOString(),
    };
    state.outbox = [entry, ...(state.outbox ?? [])].slice(0, 100);
    if (!res.ok) {
      save();
      throw new LlmError(res.error || "Could not send email.", res.simulated ? 503 : 502);
    }
    if (input.customerId) {
      const c = state.customers.find((x) => x.id === input.customerId);
      if (c) {
        record(c, `Sent email (${input.subject}): ${input.body.slice(0, 400)}`);
        c.draftMessage = undefined;
        if (c.stage === "new") c.stage = "talking";
        if (c.stage !== "lost") c.followUp = day(3);
      }
    }
  } else if (input.type === "sendQuoteEmail") {
    const q = findQuote(input.id);
    if (!q.customerId) throw new LlmError("Pick a customer before emailing this quote.", 400);
    const c = findCustomer(q.customerId);
    if (!c.email) throw new LlmError("Add an email address for this customer first.", 400);
    if (!emailConfigured()) {
      const entry: OutboxEntry = {
        id: newId(),
        to: c.email.toLowerCase(),
        toName: c.name,
        customerId: c.id,
        quoteId: q.id,
        subject: `Quote: ${q.title}`,
        body: "Quote email skipped because RESEND_API_KEY is not configured.",
        mode: "manual",
        status: "simulated",
        error: "Set RESEND_API_KEY to send emails directly from Bullpen.",
        sentAt: new Date().toISOString(),
      };
      state.outbox = [entry, ...(state.outbox ?? [])].slice(0, 100);
      save();
      throw new LlmError("Set RESEND_API_KEY to send emails directly from Bullpen.", 503);
    }
    if (q.status === "draft") {
      await runSales({ type: "sendQuote", id: q.id }, user.id);
    }
    const quoteUrl = `${resolveOrigin(req)}/q/${q.id}`;
    const totalLabel = money(total(q), q.currency);
    const bizName = state.business?.name || "Our team";
    const subject = `Quote: ${q.title} (${totalLabel})`;
    const bodyText = [
      `Hi ${c.name},`,
      q.intro ? `\n${q.intro}` : "",
      `\nHere is your quote for ${q.title} (${totalLabel}). You can review the breakdown and accept it online here:\n${quoteUrl}`,
      q.note ? `\n${q.note}` : "",
      `\nBest,\n${state.business?.senderName || bizName}`,
    ]
      .filter(Boolean)
      .join("\n");

    const res = await sendBusinessEmail({
      to: c.email,
      subject,
      text: bodyText,
      fromName: state.business?.senderName || bizName,
      replyTo: state.business?.replyToEmail || state.business?.ownerEmail || (user.email.includes("@this-computer") ? undefined : user.email),
    });
    const entry: OutboxEntry = {
      id: newId(),
      to: c.email.toLowerCase(),
      toName: c.name,
      customerId: c.id,
      quoteId: q.id,
      subject,
      body: bodyText,
      mode: "manual",
      status: res.ok ? "sent" : res.simulated ? "simulated" : "failed",
      error: res.error,
      providerId: res.id,
      sentAt: new Date().toISOString(),
    };
    state.outbox = [entry, ...(state.outbox ?? [])].slice(0, 100);
    if (!res.ok) {
      save();
      throw new LlmError(res.error || "Could not email quote.", res.simulated ? 503 : 502);
    }
    record(c, `Emailed quote link (${q.title}, ${totalLabel}) to ${c.email}`);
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
        ...(patch.theme ? { theme: patch.theme } : {}),
        ...(patch.accent ? { accent: patch.accent } : {}),
        ...(patch.badge !== undefined ? { badge: patch.badge } : {}),
        ...(patch.proofStats ? { proofStats: patch.proofStats } : {}),
        ...(patch.steps ? { steps: patch.steps } : {}),
        ...(patch.packages ? { packages: patch.packages } : {}),
        ...(patch.guarantee !== undefined ? { guarantee: patch.guarantee } : {}),
        ...(patch.faqs ? { faqs: patch.faqs } : {}),
        ...(patch.bookingLink !== undefined ? { bookingLink: patch.bookingLink } : {}),
        ...(patch.phone !== undefined ? { phone: patch.phone } : {}),
        ...(patch.whatsapp !== undefined ? { whatsapp: patch.whatsapp } : {}),
        ...(patch.email !== undefined ? { email: patch.email } : {}),
        ...(patch.location !== undefined ? { location: patch.location } : {}),
      };
    } else {
      for (const [k, v] of Object.entries(patch)) {
        if (v === undefined) continue;
        if (k === "points" && Array.isArray(v)) state.page.points = (v as string[]).filter(Boolean);
        else if (k === "headline" || k === "button") {
          if (v) (state.page as unknown as Record<string, unknown>)[k] = v;
        } else {
          (state.page as unknown as Record<string, unknown>)[k] = v;
        }
      }
    }
  } else if (input.type === "updateBusiness") {
    if (input.currency) state.currency = input.currency;
    if (input.mode) state.mode = input.mode;
    if (input.business) {
      const { monthlyGoal, ...restBiz } = input.business;
      if (state.business) {
        Object.assign(state.business, restBiz);
        if (monthlyGoal !== undefined) state.business.monthlyGoal = monthlyGoal ?? undefined;
      } else if (restBiz.name) {
        state.business = {
          name: restBiz.name,
          pitch: restBiz.pitch ?? "",
          offer: restBiz.offer ?? "",
          ...restBiz,
          ...(monthlyGoal ? { monthlyGoal } : {}),
        };
      }
    }
    if (state.business?.name) {
      await registerWorkspace(user.id, wsId, state.business.name, state.mode);
    }
  } else if (input.type === "publish") {
    if (!state.page) throw new LlmError("Tell us about your business first.", 400);
    state.page.published = input.on;
  } else if (input.type === "reset") {
    const oldSlug = state.page?.slug;
    const oldQuotes = state.quotes.map((q) => q.id);
    const { billing, usage } = state;
    Object.assign(state, emptyState(), { billing, usage });
    await Promise.all([
      oldSlug ? releaseSlug(oldSlug, user.id) : Promise.resolve(),
      ...oldQuotes.map((id) => releaseQuote(id, user.id)),
      registerAutopilotTarget(user.id, wsId, false),
    ]);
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
  const [visits, workspaces] = await Promise.all([readVisits(user.id, 30, wsId), listWorkspaces(user.id, wsId)]);
  const payload = view(user, visits, workspaces);
  return NextResponse.json(extra ? { ...payload, ...extra } : payload);
});
