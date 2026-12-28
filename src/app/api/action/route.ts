import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { launchDepartmentSprint, recoverStaleRuns, runUserNightshift, startTask } from "@/lib/ai";
import { withUser, WS_COOKIE } from "@/lib/api";
import { allowance, cancelActiveSubscriptions, refundSpend, spend } from "@/lib/billing";
import {
  acquireNightshiftLease,
  blobs,
  checkAndIncrementDailyEmail,
  cleanWsId,
  commit,
  currentOwnerKey,
  currentWorkspaceId,
  dailyEmailLimit,
  deleteAccountData,
  getAccount,
  hosted,
  listWorkspaces,
  purgeWorkspaceAnalytics,
  registerAutopilotTarget,
  registerWorkspace,
  releaseNightshiftLease,
  removeWorkspace,
  runWithData,
} from "@/lib/data";
import { emailReadiness, sendBusinessEmail } from "@/lib/email";
import { LlmError, requireKey } from "@/lib/llm";
import { CURRENCIES, day, money, total } from "@/lib/money";
import { COSTS } from "@/lib/plans";
import {
  claimDomain,
  claimExactSlug,
  claimSlug,
  readFunnel,
  readVisits,
  releaseDomain,
  releaseQuote,
  releaseSlug,
} from "@/lib/public";
import { runKey } from "@/lib/run-key";
import { findCustomer, findQuote, record, runSales, salesActions, type SalesAction } from "@/lib/sales";
import { checkSite } from "@/lib/site-check";
import { emptyState, isOutreachLog, PAGE_THEMES, type OutboxEntry, type Task } from "@/lib/state";
import { getState, newId, save } from "@/lib/store";
import { view } from "@/lib/view";

const text = (max: number) => z.string().trim().max(max);
const optionalUrl = z.union([z.literal(""), z.string().trim().url().regex(/^https?:/)]);
// SVG intentionally excluded to eliminate stored-XSS vectors.
const optionalImage = z.union([
  z.literal(""),
  z.string().trim().regex(/^\/api\/media\/[a-f0-9]{12,40}$/i),
  z.string().trim().url().regex(/^https?:/),
  z.string().max(700_000).regex(/^data:image\/(png|jpeg|jpg|webp);base64,/i),
]);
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
  logoUrl: optionalImage.optional(),
  heroImageUrl: optionalImage.optional(),
  testimonials: z.array(z.object({ quote: text(400), author: text(80), role: text(80).optional() })).max(6).optional(),
  customDomain: text(120).optional(),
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
  z.object({ type: z.literal("clearChat"), agent: z.enum(["elena", "marcus", "sam", "maya"]) }),
  z.object({ type: z.literal("tick"), id: z.string(), on: z.boolean() }),
  z.object({
    type: z.literal("uploadMedia"),
    dataUrl: z.string().max(750_000).regex(/^data:image\/(png|jpeg|jpg|webp);base64,/i, "Upload a PNG, JPG, or WebP image under 500 KB."),
  }),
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
  z.object({ type: z.literal("updateSlug"), slug: z.string().trim().min(2).max(60) }),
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
  z.object({ type: z.literal("sendTestEmail") }),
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
  z.object({ type: z.literal("exportAll") }),
  z.object({ type: z.literal("deleteAccount"), confirm: z.literal("DELETE") }),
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
    secure: hosted(),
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
  const ownerKey = currentOwnerKey();
  let extra: Record<string, unknown> | undefined;

  // --- Binary Media Upload (stored outside State JSON) ---
  if (input.type === "uploadMedia") {
    const m = input.dataUrl.match(/^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=]+)$/i);
    if (!m) throw new LlmError("Only PNG, JPG, or WebP images are supported.", 400);
    const mime = m[1].toLowerCase() === "image/jpg" ? "image/jpeg" : m[1].toLowerCase();
    const buf = Buffer.from(m[2], "base64");
    if (buf.byteLength === 0 || buf.byteLength > 520_000) {
      throw new LlmError("Image must be under 500 KB.", 400);
    }
    const id = crypto.createHash("sha256").update(buf).digest("hex").slice(0, 24);
    if (hosted()) {
      await blobs().set(`media/${id}`, buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), {
        metadata: { mime, owner: user.id },
      });
    } else {
      const dir = path.join(process.cwd(), ".data", "media");
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, id), buf);
      fs.writeFileSync(path.join(dir, `${id}.json`), JSON.stringify({ mime, owner: user.id }));
    }
    return NextResponse.json({ ok: true, url: `/api/media/${id}` });
  }

  // --- Data Export & Self-Serve Account Deletion ---
  if (input.type === "exportAll") {
    const [visits, workspaces, funnel] = await Promise.all([
      readVisits(user.id, 30, wsId),
      listWorkspaces(user.id, wsId),
      readFunnel(user.id, wsId),
    ]);
    return NextResponse.json({
      exportedAt: new Date().toISOString(),
      workspaceId: wsId,
      data: view(user, visits, workspaces, funnel),
    });
  }

  if (input.type === "deleteAccount") {
    const customerId = getAccount().billing.customerId;
    if (customerId) {
      try {
        await cancelActiveSubscriptions(customerId);
      } catch (err) {
        throw new LlmError(
          err instanceof Error
            ? `Could not cancel your Stripe subscription (${err.message}). Cancel via Billing Portal first, then retry deletion.`
            : "Could not cancel your Stripe subscription. Cancel via Billing Portal first, then retry deletion.",
          502
        );
      }
    }
    await deleteAccountData(user.id);
    const res = NextResponse.json({ ok: true, deleted: true });
    return setWsCookie(res, "default");
  }

  // --- Multi-Business Workspace Switching ---
  if (input.type === "newWorkspace") {
    const existing = await listWorkspaces(user.id, wsId);
    if (hosted() && !allowance().pro && existing.length >= 1) {
      throw new LlmError("Running multiple businesses is a Pro feature. Upgrade on the Account screen to add another workspace.", 402);
    }
    const newWsId = `ws-${newId().slice(0, 10)}`;
    if (state.business?.name) await registerWorkspace(user.id, wsId, state.business.name, state.mode);
    const label = input.name || "New business";
    const newMode = input.mode ?? "start";
    await registerWorkspace(user.id, newWsId, label, newMode);
    await commit();
    const payload = await runWithData(
      user.id,
      req.nextUrl.origin,
      async () => {
        const next = getState();
        Object.assign(next, emptyState(), { mode: newMode });
        save();
        const [visits, workspaces, funnel] = await Promise.all([
          readVisits(user.id, 30, newWsId),
          listWorkspaces(user.id, newWsId),
          readFunnel(user.id, newWsId),
        ]);
        return view(user, visits, workspaces, funnel);
      },
      newWsId
    );
    return setWsCookie(NextResponse.json(payload), newWsId);
  }

  if (input.type === "switchWorkspace") {
    const targetId = cleanWsId(input.id);
    if (state.business?.name) await registerWorkspace(user.id, wsId, state.business.name, state.mode);
    await commit();
    const payload = await runWithData(
      user.id,
      req.nextUrl.origin,
      async () => {
        const [visits, workspaces, funnel] = await Promise.all([
          readVisits(user.id, 30, targetId),
          listWorkspaces(user.id, targetId),
          readFunnel(user.id, targetId),
        ]);
        return view(user, visits, workspaces, funnel);
      },
      targetId
    );
    return setWsCookie(NextResponse.json(payload), targetId);
  }

  if (input.type === "deleteWorkspace") {
    const targetId = cleanWsId(input.id);
    if (targetId === "default") throw new LlmError("Use Delete my work to reset your main workspace.", 400);
    await removeWorkspace(user.id, targetId);
    await commit();
    const nextWsId = wsId === targetId ? "default" : wsId;
    const payload = await runWithData(
      user.id,
      req.nextUrl.origin,
      async () => {
        const [visits, workspaces, funnel] = await Promise.all([
          readVisits(user.id, 30, nextWsId),
          listWorkspaces(user.id, nextWsId),
          readFunnel(user.id, nextWsId),
        ]);
        return view(user, visits, workspaces, funnel);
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
      await spend(COSTS.task);
      state.tasks = [task, ...state.tasks.filter((t) => !(t.fix === fix.id && t.status === "failed"))];
      startTask(task);
    }
  } else if (input.type === "runSprint") {
    if (!state.business) throw new LlmError("Set up your business first.", 400);
    recoverStaleRuns();
    const activeSprint =
      state.sprint &&
      state.tasks.some((t) => t.sprintId === state.sprint!.id && (t.status === "running" || t.status === "queued"));
    if (activeSprint) throw new LlmError("Your team is already running a sprint.", 409);
    requireKey();
    await spend(COSTS.sprint);
    await commit();
    try {
      await launchDepartmentSprint(resolveOrigin(req), "sprint");
    } catch (err) {
      await refundSpend(COSTS.sprint);
      throw err;
    }
  } else if (input.type === "runNightshift") {
    if (!state.business) throw new LlmError("Set up your business first.", 400);
    const staleRunning = state.autopilot.runningAt && Date.now() - Date.parse(state.autopilot.runningAt) < 15 * 60_000;
    if (staleRunning) throw new LlmError("Nightshift is already running.", 409);
    requireKey();
    const acquired = await acquireNightshiftLease(ownerKey);
    if (!acquired) throw new LlmError("Nightshift is already running.", 409);
    try {
      await spend(COSTS.nightshift);
    } catch (err) {
      await releaseNightshiftLease(ownerKey);
      throw err;
    }
    state.autopilot.runningAt = new Date().toISOString();
    state.autopilot.lastSummary = "Nightshift is running in the background…";
    save();
    await commit();
    const origin = resolveOrigin(req);
    if (hosted()) {
      const dispatched = await fetch(`${origin}/.netlify/functions/run-nightshift`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-run-key": await runKey() },
        body: JSON.stringify({ ownerKey, origin, chargeQuota: false, hasLease: true }),
      }).catch(() => null);
      if (!dispatched?.ok) {
        state.autopilot.runningAt = undefined;
        save();
        await releaseNightshiftLease(ownerKey);
        await refundSpend(COSTS.nightshift);
        throw new LlmError("Could not start Nightshift right now. Try again.", 502);
      }
      extra = { queued: true };
    } else {
      void runWithData(
        user.id,
        origin,
        async () => {
          try {
            await runUserNightshift(origin);
          } finally {
            await releaseNightshiftLease(ownerKey);
          }
        },
        wsId
      ).catch((err) => {
        console.error("Local Nightshift error:", err);
      });
      extra = { queued: true };
    }
  } else if (input.type === "saveAutopilot") {
    if (input.enabled === true && hosted() && !allowance().pro) {
      throw new LlmError("Daily Nightshift Autopilot is a Pro feature. Upgrade on the Account screen to switch it on.", 402);
    }
    if (input.autoSend === true) {
      const readiness = emailReadiness();
      if (!readiness.ready) {
        throw new LlmError(readiness.reason || "Configure a verified EMAIL_FROM domain before enabling Auto-send.", 400);
      }
      const senderName = state.business?.senderName?.trim();
      const replyTo = (state.business?.replyToEmail || state.business?.ownerEmail || "").trim();
      if (!senderName || !replyTo) {
        throw new LlmError("Set your Sender name and Reply-To email before enabling Auto-send.", 400);
      }
      const manualSentCount = (state.outbox ?? []).filter((e) => e.mode === "manual" && e.status === "sent").length;
      if (!state.autopilot.testSentAt && manualSentCount < 3) {
        throw new LlmError("Send yourself a test email first (or send 3 manual emails) before turning on Auto-send.", 400);
      }
    }
    if (input.enabled !== undefined) state.autopilot.enabled = input.enabled;
    if (input.autoSend !== undefined) state.autopilot.autoSend = input.autoSend;
    if (input.dailySendCap !== undefined) state.autopilot.dailySendCap = input.dailySendCap;
    await registerAutopilotTarget(user.id, wsId, state.autopilot.enabled, state.autopilot.lastRunAt);
  } else if (input.type === "sendTestEmail") {
    const to = (state.business?.replyToEmail || state.business?.ownerEmail || (user.email.includes("@this-computer") ? "" : user.email)).trim();
    if (!to) throw new LlmError("Add a Reply-To / Alert email address first so we know where to send the preview.", 400);
    const bizName = state.business?.name || "Your business";
    const sender = state.business?.senderName || bizName;
    const subject = `[Test] How your emails from ${sender} look`;
    const bodyText = [
      `Hi there,`,
      `This is a preview of how outbound emails from ${bizName} arrive in a buyer's inbox.`,
      `Sender name: ${sender}\nReply-To: ${to}`,
      `If everything looks right, you can safely enable Auto-send in Bullpen's Outbox & Autopilot panel.`,
      `Best,\n${sender}`,
    ].join("\n\n");
    const res = await sendBusinessEmail({
      to,
      subject,
      text: bodyText,
      fromName: sender,
      replyTo: to,
      allowSandbox: true,
    });
    const entry: OutboxEntry = {
      id: newId(),
      to: to.toLowerCase(),
      toName: "Test preview",
      subject,
      body: bodyText,
      mode: "notification",
      status: res.ok ? "sent" : res.simulated ? "simulated" : "failed",
      error: res.error,
      providerId: res.id,
      sentAt: new Date().toISOString(),
    };
    state.outbox = [entry, ...(state.outbox ?? [])].slice(0, 100);
    if (!res.ok) {
      save();
      throw new LlmError(res.error || "Could not send test email.", res.simulated ? 503 : 502);
    }
    state.autopilot.testSentAt = new Date().toISOString();
  } else if (input.type === "sendEmail") {
    const cap = dailyEmailLimit();
    if (!checkAndIncrementDailyEmail(cap)) {
      throw new LlmError(
        allowance().pro
          ? `You've reached today's ${cap}-email sending limit. It resets tomorrow.`
          : `Free accounts can send up to ${cap} emails per day. Upgrade to Pro for 50/day.`,
        429
      );
    }
    const customer = input.customerId ? state.customers.find((x) => x.id === input.customerId) : undefined;
    const isCold = Boolean(customer && customer.source === "search" && !customer.log.some(isOutreachLog));
    const res = await sendBusinessEmail({
      to: input.to,
      subject: input.subject,
      text: input.body,
      fromName: state.business?.senderName || state.business?.name,
      replyTo: state.business?.replyToEmail || state.business?.ownerEmail || (user.email.includes("@this-computer") ? undefined : user.email),
      cold: isCold,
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
      throw new LlmError(res.error || "Could not send email.", res.simulated ? 503 : res.suppressed ? 400 : 502);
    }
    if (customer) {
      record(customer, `Sent email (${input.subject}): ${input.body.slice(0, 400)}`, "outreach");
      customer.draftMessage = undefined;
      if (customer.stage === "new") customer.stage = "talking";
      if (customer.stage !== "lost") customer.followUp = day(3);
    }
  } else if (input.type === "sendQuoteEmail") {
    const q = findQuote(input.id);
    if (!q.customerId) throw new LlmError("Pick a customer before emailing this quote.", 400);
    const c = findCustomer(q.customerId);
    if (!c.email) throw new LlmError("Add an email address for this customer first.", 400);
    const cap = dailyEmailLimit();
    if (!checkAndIncrementDailyEmail(cap)) {
      throw new LlmError(
        allowance().pro
          ? `You've reached today's ${cap}-email sending limit. It resets tomorrow.`
          : `Free accounts can send up to ${cap} emails per day. Upgrade to Pro for 50/day.`,
        429
      );
    }
    const readiness = emailReadiness();
    if (!readiness.ready) {
      const entry: OutboxEntry = {
        id: newId(),
        to: c.email.toLowerCase(),
        toName: c.name,
        customerId: c.id,
        quoteId: q.id,
        subject: `Quote: ${q.title}`,
        body: "Quote email skipped because verified email sending is not configured.",
        mode: "manual",
        status: "simulated",
        error: readiness.reason,
        sentAt: new Date().toISOString(),
      };
      state.outbox = [entry, ...(state.outbox ?? [])].slice(0, 100);
      save();
      throw new LlmError(readiness.reason || "Email sending is not configured yet.", 503);
    }
    if (q.status === "draft") {
      await runSales({ type: "sendQuote", id: q.id }, ownerKey);
    }
    const quoteUrl = `${resolveOrigin(req)}/q/${q.id}`;
    const totalLabel = money(total(q), q.currency);
    const bizName = state.business?.name || "Our team";
    const subject = `Quote: ${q.title} (${totalLabel})`;
    const bodyText = [
      `Hi ${c.name},`,
      q.intro ? `\n${q.intro}` : "",
      `\nHere is your quote for ${q.title} (${totalLabel}). You can review the breakdown and accept it online here:\n${quoteUrl}`,
      q.validUntil ? `\nValid until: ${q.validUntil}` : "",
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
    record(c, `Emailed quote link (${q.title}, ${totalLabel}) to ${c.email}`, "outreach");
  } else if (input.type === "recheck") {
    if (!state.site) throw new LlmError("There's no website to check.", 400);
    const { check, text: siteText } = await checkSite(state.site.url);
    state.site = { ...check, text: siteText, history: [...state.site.history, { at: new Date().toISOString(), score: check.score }].slice(-30) };
  } else if (input.type === "startTask") {
    const task = state.tasks.find((t) => t.id === input.id);
    if (!task) throw new LlmError("That task is gone.", 404);
    if (task.status !== "running") {
      requireKey();
      await spend(COSTS.task);
      startTask(task);
    }
  } else if (input.type === "deleteTask") {
    state.tasks = state.tasks.filter((t) => t.id !== input.id);
  } else if (input.type === "clearChat") {
    state.messages = state.messages.filter((m) => m.agent !== input.agent);
  } else if (input.type === "tick") {
    const rest = state.checked.filter((id) => id !== input.id);
    state.checked = input.on && state.fixes.some((f) => f.id === input.id) ? [...rest, input.id] : rest;
  } else if (input.type === "savePage") {
    if (!state.page) throw new LlmError("Tell us about your business first.", 400);
    const prevDomain = state.page.customDomain?.trim().toLowerCase() ?? "";
    const nextDomain = input.page.customDomain?.trim().toLowerCase() ?? "";
    if (nextDomain && hosted() && !allowance().pro) {
      throw new LlmError("Custom domains are a Pro feature. Upgrade on the Account screen to connect yours.", 402);
    }
    if (nextDomain !== prevDomain) {
      if (nextDomain) {
        const claimed = await claimDomain(nextDomain, state.page.slug, ownerKey);
        if (!claimed) throw new LlmError("That custom domain is invalid or already linked to another site.", 409);
      }
      if (prevDomain) await releaseDomain(prevDomain, ownerKey);
    }
    Object.assign(state.page, input.page, { points: input.page.points.filter(Boolean) });
  } else if (input.type === "updateSlug") {
    if (!state.page) throw new LlmError("Tell us about your business first.", 400);
    const wanted = input.slug.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
    if (wanted.length < 2) throw new LlmError("Pick a URL address with at least 2 letters or numbers.", 400);
    if (wanted !== state.page.slug) {
      const ok = await claimExactSlug(wanted, ownerKey);
      if (!ok) throw new LlmError("That address is already taken. Try another one.", 409);
      const oldSlug = state.page.slug;
      state.page.slug = wanted;
      if (state.page.customDomain) await claimDomain(state.page.customDomain, wanted, ownerKey);
      if (oldSlug) await releaseSlug(oldSlug, ownerKey);
    }
  } else if (input.type === "applyPageDraft") {
    const patch = input.page;
    if (!state.page) {
      const wanted = state.business?.name || patch.headline || "business";
      const slug = await claimSlug(wanted, ownerKey);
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
        ...(patch.logoUrl !== undefined ? { logoUrl: patch.logoUrl } : {}),
        ...(patch.heroImageUrl !== undefined ? { heroImageUrl: patch.heroImageUrl } : {}),
        ...(patch.testimonials ? { testimonials: patch.testimonials } : {}),
        ...(patch.customDomain !== undefined ? { customDomain: patch.customDomain } : {}),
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
    const oldDomain = state.page?.customDomain;
    const oldQuotes = state.quotes.map((q) => q.id);
    Object.assign(state, emptyState());
    await Promise.all([
      oldSlug ? releaseSlug(oldSlug, ownerKey) : Promise.resolve(),
      oldDomain ? releaseDomain(oldDomain, ownerKey) : Promise.resolve(),
      ...oldQuotes.map((id) => releaseQuote(id, ownerKey)),
      purgeWorkspaceAnalytics(user.id, wsId),
      registerAutopilotTarget(user.id, wsId, false),
    ]);
  } else {
    const res = await runSales(input as SalesAction, ownerKey);
    if (input.type === "contacted") {
      const c = state.customers.find((x) => x.id === input.id);
      if (c) c.draftMessage = undefined;
    }
    if (input.type === "duplicateQuote" && res?.id) {
      extra = { ok: true, id: res.id };
    }
  }
  save();
  const [visits, workspaces, funnel] = await Promise.all([
    readVisits(user.id, 30, wsId),
    listWorkspaces(user.id, wsId),
    readFunnel(user.id, wsId),
  ]);
  const payload = view(user, visits, workspaces, funnel);
  return NextResponse.json(extra ? { ...payload, ...extra } : payload);
});
