"use client";

// Executive Dashboard: live 4-department command deck, milestones, KPIs, 1-click outreach, pipeline, and AI command bar.
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import {
  AlertCircle,
  ArrowRight,
  Check,
  Clock,
  Copy,
  ExternalLink,
  FileText,
  Globe,
  Image as ImageIcon,
  Mail,
  MessageCircle,
  MessagesSquare,
  Play,
  RotateCw,
  Search,
  Send,
  Users,
} from "lucide-react";
import { ThinkingOrb } from "thinking-orbs";
import { useApp } from "@/components/app";
import { enter } from "@/components/fx";
import { SlidingNumber } from "@/components/kit/sliding-number";
import { useTheme } from "@/components/theme";
import { day, money, niceDay, total, totals, whatsappNumber } from "@/lib/money";
import { progress } from "@/lib/progress";
import { isOutreachLog, type AgentId, type Customer, type Task, type TaskKind } from "@/lib/state";
import { agent, TEAM } from "@/lib/team";
import { todos } from "@/lib/today";

const WEEK = 7 * 86_400_000;

const COMMAND_CHIPS: Record<AgentId, { start: string[]; scale: string[] }> = {
  elena: {
    start: ["Draft a starter quote for my first client", "Sharpen my pricing tiers", "Write replies to top 3 buyer objections"],
    scale: ["Audit my pricing for higher margins", "Draft an upsell quote for past clients", "What is the #1 bottleneck to fix next?"],
  },
  marcus: {
    start: ["Find 8 real buyers I can pitch today", "Research what local competitors charge", "List 5 places my buyers already gather"],
    scale: ["Find 8 new high-value prospects", "Compare my offer against top 3 competitors", "Uncover an untapped buyer segment"],
  },
  sam: {
    start: ["Sharpen my offer page headline", "Rewrite my page points for faster trust", "Draft a punchy launch post for X"],
    scale: ["Fix the top conversion leaks on my page", "Rewrite my opening hook for more enquiries", "Draft a case-study proof block"],
  },
  maya: {
    start: ["Write a short cold email to my top buyer", "Write a friendly WhatsApp intro", "Draft a 3-day follow-up script"],
    scale: ["Follow up on quiet open quotes", "Write a win-back note to past customers", "Handle 'your price is too high'"],
  },
};

function Sparkline({ values }: { values: number[] }) {
  const max = Math.max(1, ...values);
  const w = 120;
  const h = 32;
  const step = values.length > 1 ? w / (values.length - 1) : w;
  const points = values.map((v, i) => `${(i * step).toFixed(1)},${(h - 3 - (v / max) * (h - 6)).toFixed(1)}`).join(" ");
  const area = `0,${h} ${points} ${w},${h}`;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-8 w-full overflow-visible" aria-hidden="true">
      <polygon points={area} fill="var(--color-accent)" opacity="0.12" />
      <polyline points={points} fill="none" stroke="var(--color-accent)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function Dashboard() {
  const { state, act } = useApp();
  const router = useRouter();
  const theme = useTheme();

  const [copiedSlug, setCopiedSlug] = React.useState(false);
  const [sprintBusy, setSprintBusy] = React.useState(false);
  const [retryingId, setRetryingId] = React.useState("");
  const [copiedId, setCopiedId] = React.useState("");
  const [sendingId, setSendingId] = React.useState("");
  const [directSendingId, setDirectSendingId] = React.useState("");
  const [cmdAgent, setCmdAgent] = React.useState<AgentId>("elena");
  const [cmdText, setCmdText] = React.useState("");

  const isStart = state.mode === "start";
  const sum = totals(state);
  const planProgress = progress(state);
  const [firstTodo, ...moreTodos] = todos(state);

  const quota = state.quota ?? { used: state.account.used, limit: state.account.limit, pro: state.account.pro };
  const remaining = Math.max(0, quota.limit - quota.used);
  const lowQuota = quota.used >= quota.limit - 3;

  // Sprint tracking (live polling is handled centrally by AppFrame with visibility-aware backoff).
  const sprint = state.sprint;
  const sprintTasks: Task[] = sprint
    ? sprint.taskIds.map((id) => state.tasks.find((t) => t.id === id)).filter((t): t is Task => Boolean(t))
    : [];
  const sprintActive = sprintTasks.some((t) => t.status === "running" || t.status === "queued");
  const sprintDoneCount = sprintTasks.filter((t) => t.status === "done").length;

  // Weekly free site recheck.
  const checked = state.site?.history.at(-1)?.at;
  const asked = React.useRef(false);
  React.useEffect(() => {
    if (!checked || asked.current || Date.now() - Date.parse(checked) < WEEK) return;
    asked.current = true;
    void act({ type: "recheck" });
  }, [checked, act]);

  // Core derived metrics.
  const draftBuyers = state.customers.filter((c) => Boolean(c.draftMessage) && c.stage !== "lost");
  const newLeadCount = state.customers.filter((c) => c.stage === "new").length;
  const contactedCount = state.customers.filter((c) => c.log.some((l) => isOutreachLog(l))).length;
  const emailReady = state.emailReadiness?.ready ?? state.emailConfigured;
  const wonCustomers = state.customers.filter((c) => c.stage === "won");
  const enquiries = state.customers.filter((c) => c.source === "page").length;
  const sentQuotes = state.quotes.filter((q) => q.status === "sent");
  const draftQuotes = state.quotes.filter((q) => q.status === "draft");
  const latestQuote = draftQuotes[0] ?? sentQuotes[0] ?? state.quotes[0];
  const openPipelineValue = sum.waiting > 0
    ? sum.waiting
    : draftQuotes.filter((q) => q.currency === state.currency).reduce((n, q) => n + total(q), 0);

  // 14-day visits sparkline.
  const visitSeries = Array.from({ length: 14 }, (_, i) => state.visits[day(i - 13)]?.count ?? 0);
  const visits14d = visitSeries.reduce((a, b) => a + b, 0);

  // 5-step Milestones.
  const milestones = isStart
    ? [
        { label: "Offer page live", done: Boolean(state.page?.published), href: "/app/website" },
        { label: "Real buyers found", done: state.customers.length > 0, href: "/app/customers?find=1" },
        { label: "First pitch sent", done: contactedCount > 0, href: "/app/customers" },
        { label: "First quote sent", done: state.quotes.some((q) => q.status !== "draft"), href: latestQuote ? `/app/quotes/${latestQuote.id}` : "/app/quotes/new" },
        { label: "First dollar won", done: wonCustomers.length > 0 || sum.won > 0, href: "/app/customers" },
      ]
    : [
        { label: "Site audited", done: Boolean(state.site), href: "/app/website" },
        { label: "Offer page live", done: Boolean(state.page?.published), href: "/app/website" },
        { label: "Plan moves live", done: planProgress.done > 0, href: "/app/plan" },
        { label: "Quotes out", done: state.quotes.some((q) => q.status !== "draft"), href: "/app/quotes" },
        { label: "Revenue won", done: wonCustomers.length > 0 || sum.won > 0, href: "/app/customers" },
      ];
  const milestonesDone = milestones.filter((m) => m.done).length;
  const activeMilestoneIdx = milestones.findIndex((m) => !m.done);

  // Pipeline funnel buckets (each non-lost customer counted once).
  const activeCustomers = state.customers.filter((c) => c.stage !== "lost");
  const bucketNew = activeCustomers.filter((c) => c.stage === "new" && !c.draftMessage);
  const bucketPitch = activeCustomers.filter((c) => c.stage === "new" && Boolean(c.draftMessage));
  const bucketTalking = activeCustomers.filter((c) => c.stage === "talking");
  const bucketQuoted = activeCustomers.filter((c) => c.stage === "quoted");
  const bucketWon = activeCustomers.filter((c) => c.stage === "won");
  const sumBucket = (list: Customer[]) => list.reduce((n, c) => n + (c.value ?? 0), 0);
  const funnel = [
    { label: "New", count: bucketNew.length, value: sumBucket(bucketNew), tone: "bg-muted/40", href: "/app/customers" },
    { label: "Pitch ready", count: bucketPitch.length, value: sumBucket(bucketPitch), tone: "bg-accent/55", href: "/app/customers" },
    { label: "Talking", count: bucketTalking.length, value: sumBucket(bucketTalking), tone: "bg-label/55", href: "/app/customers" },
    { label: "Quoted", count: bucketQuoted.length, value: sum.waiting || sumBucket(bucketQuoted), tone: "bg-accent", href: "/app/quotes" },
    { label: "Won", count: bucketWon.length, value: sum.won || sumBucket(bucketWon), tone: "bg-ink", href: "/app/customers" },
  ];
  const funnelTotal = funnel.reduce((n, f) => n + f.count, 0);

  // Helper to locate latest department task (prefer current sprint, fallback to most recent by kind).
  const deptTask = (kind: TaskKind): Task | undefined =>
    sprintTasks.find((t) => t.kind === kind) ?? state.tasks.find((t) => t.kind === kind);

  const departments = [
    {
      id: "sam" as AgentId,
      dept: "Web & Offer",
      icon: Globe,
      task: deptTask("dept_page"),
      metric: state.page?.published
        ? `Live at /s/${state.page.slug}`
        : state.page
          ? "Offer page drafted (not live)"
          : "No offer page yet",
      actionHref: state.page?.published ? `/s/${state.page.slug}` : "/app/website",
      actionLabel: state.page?.published ? "Open live page" : "Edit & publish",
      external: Boolean(state.page?.published),
    },
    {
      id: "marcus" as AgentId,
      dept: "Lead Gen",
      icon: Search,
      task: deptTask("dept_leads"),
      metric: `${state.customers.length} ${state.customers.length === 1 ? "real buyer" : "real buyers"} in CRM`,
      actionHref: "/app/customers?find=1",
      actionLabel: "Find buyers",
      external: false,
    },
    {
      id: "maya" as AgentId,
      dept: "Outreach",
      icon: Send,
      task: deptTask("dept_outreach"),
      metric:
        draftBuyers.length > 0
          ? `${draftBuyers.length} ready ${draftBuyers.length === 1 ? "pitch" : "pitches"} · ${contactedCount} sent`
          : `${contactedCount} ${contactedCount === 1 ? "pitch" : "pitches"} sent`,
      actionHref: "/app/customers",
      actionLabel: draftBuyers.length > 0 ? "Send pitches" : "Open Customers",
      external: false,
    },
    {
      id: "elena" as AgentId,
      dept: "Revenue & Deals",
      icon: FileText,
      task: deptTask("dept_quote"),
      metric: latestQuote
        ? `${latestQuote.title || "Draft quote"} · ${money(total(latestQuote), latestQuote.currency)}`
        : "No quote drafted yet",
      actionHref: latestQuote ? `/app/quotes/${latestQuote.id}` : "/app/quotes/new",
      actionLabel: latestQuote ? "Open quote" : "New quote",
      external: false,
    },
  ];

  // Unified recent activity feed (tasks + customer logs + quote milestones).
  const activity = [
    ...state.tasks
      .filter((t) => t.status === "done")
      .slice(0, 6)
      .map((t) => ({
        id: `task-${t.id}`,
        at: t.updatedAt || t.createdAt,
        who: agent(t.agent).name,
        text: t.meta?.outcome || t.title,
        href: t.meta?.link && !t.meta.link.startsWith("/s/") ? t.meta.link : `/app/work#${t.id}`,
      })),
    ...state.customers.flatMap((c) =>
      c.log.slice(-3).map((l) => ({
        id: `log-${c.id}-${l.id}`,
        at: l.at,
        who: c.name,
        text: l.text,
        href: `/app/customers/${c.id}`,
      }))
    ),
    ...state.outbox.slice(0, 6).map((e) => ({
      id: `outbox-${e.id}`,
      at: e.sentAt,
      who: e.toName || e.to,
      text: `${e.mode === "auto" ? "Auto-sent email" : e.mode === "notification" ? "Alert email" : "Sent email"}: ${e.subject}`,
      href: e.customerId ? `/app/customers/${e.customerId}` : e.quoteId ? `/app/quotes/${e.quoteId}` : "/app/outbox",
    })),
    ...state.quotes.flatMap((q) => {
      const items: { id: string; at: string; who: string; text: string; href: string }[] = [];
      const who = state.customers.find((c) => c.id === q.customerId)?.name || q.title || "Quote";
      if (q.answeredAt) {
        items.push({
          id: `qa-${q.id}`,
          at: q.answeredAt,
          who,
          text: q.status === "accepted" ? `Accepted quote (${money(total(q), q.currency)})` : `Declined quote (${q.title})`,
          href: `/app/quotes/${q.id}`,
        });
      } else if (q.openedAt) {
        items.push({
          id: `qo-${q.id}`,
          at: q.openedAt,
          who,
          text: `Opened quote ${q.title || ""}`.trim(),
          href: `/app/quotes/${q.id}`,
        });
      } else if (q.sentAt) {
        items.push({
          id: `qs-${q.id}`,
          at: q.sentAt,
          who,
          text: `Quote sent (${money(total(q), q.currency)})`,
          href: `/app/quotes/${q.id}`,
        });
      }
      return items;
    }),
  ]
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 8);

  // Actions.
  const copyLiveLink = async () => {
    if (!state.page?.slug) return;
    await navigator.clipboard.writeText(`${window.location.origin}/s/${state.page.slug}`);
    setCopiedSlug(true);
    setTimeout(() => setCopiedSlug(false), 1600);
  };

  const runSprint = async () => {
    if (sprintBusy || sprintActive) return;
    setSprintBusy(true);
    await act({ type: "runSprint" });
    setSprintBusy(false);
  };

  const retryTask = async (id: string) => {
    setRetryingId(id);
    await act({ type: "startTask", id });
    setRetryingId("");
  };

  const copyPitch = async (c: Customer) => {
    if (!c.draftMessage) return;
    await navigator.clipboard.writeText(c.draftMessage.body);
    setCopiedId(c.id);
    setTimeout(() => setCopiedId((prev) => (prev === c.id ? "" : prev)), 1600);
  };

  const markPitchSent = async (c: Customer) => {
    if (!c.draftMessage || sendingId === c.id) return;
    setSendingId(c.id);
    await act({ type: "contacted", id: c.id, text: c.draftMessage.body.slice(0, 3000) });
    setSendingId("");
  };

  const sendDirectEmail = async (c: Customer) => {
    if (!c.draftMessage || !c.email || directSendingId === c.id) return;
    setDirectSendingId(c.id);
    await act({
      type: "sendEmail",
      customerId: c.id,
      to: c.email,
      toName: c.name,
      subject: c.draftMessage.subject?.trim() || `Quick note from ${state.business?.name || "us"}`,
      body: c.draftMessage.body,
    });
    setDirectSendingId("");
  };

  const runTeamCommand = (prompt: string, target: AgentId = cmdAgent) => {
    const clean = prompt.trim();
    if (!clean) return;
    router.push(`/app/team?agent=${target}&prompt=${encodeURIComponent(clean)}&auto=1`);
  };

  const chips = COMMAND_CHIPS[cmdAgent][isStart ? "start" : "scale"];

  return (
    <div className="space-y-8">
      {/* 1. Executive Top Bar */}
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-6">
        <div className="min-w-0 flex-1">
          <p className="text-sm text-label">
            {new Date().toLocaleDateString("en", { weekday: "long", day: "numeric", month: "long" })}
            {" · "}
            <span className="text-accent">{isStart ? "Starting" : "Scaling"}</span>
          </p>
          <h1 className="mt-1 truncate text-4xl leading-[1.04] md:text-5xl">{state.business?.name || "Today"}</h1>

          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
            {state.page?.published ? (
              <div className="inline-flex flex-wrap items-center gap-1.5 rounded border border-line bg-surface px-2.5 py-1">
                <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" />
                <span className="text-label">/s/{state.page.slug}</span>
                <button
                  type="button"
                  onClick={copyLiveLink}
                  className="ml-1 inline-flex cursor-pointer items-center gap-1 text-muted hover:text-ink"
                >
                  {copiedSlug ? <Check className="h-3 w-3 text-accent" /> : <Copy className="h-3 w-3" />}
                  {copiedSlug ? "Copied" : "Copy"}
                </button>
                <span className="text-line" aria-hidden="true">|</span>
                <a
                  href={`/s/${state.page.slug}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-muted hover:text-ink"
                >
                  Open <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            ) : state.page ? (
              <Link href="/app/website" className="inline-flex items-center gap-1.5 rounded border border-line bg-surface px-2.5 py-1 text-muted hover:border-strong hover:text-ink">
                Offer page draft off · Publish <ArrowRight className="h-3 w-3" />
              </Link>
            ) : null}

            {state.site && (
              <Link href="/app/website" className="inline-flex items-center gap-1.5 rounded border border-line bg-surface px-2.5 py-1 text-label hover:border-strong hover:text-ink">
                Site <span className="font-medium tabular-nums text-ink">{state.site.score}/100</span>
              </Link>
            )}

            <Link href="/app/outbox" className="inline-flex items-center gap-1.5 rounded border border-line bg-surface px-2.5 py-1 text-label hover:border-strong hover:text-ink">
              <span className={`h-1.5 w-1.5 rounded-full ${state.autopilot?.enabled ? "bg-accent" : "bg-muted"}`} aria-hidden="true" />
              <span>{state.autopilot?.enabled ? "Autopilot ON" : "Set up Autopilot"}</span>
            </Link>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            className={`btn ${sprintActive ? "btn-quiet" : "btn-accent"}`}
            disabled={sprintActive || sprintBusy}
            onClick={runSprint}
          >
            {sprintActive ? (
              <>
                <RotateCw className="h-4 w-4 animate-spin text-accent" /> Team running ({sprintDoneCount}/{sprintTasks.length})
              </>
            ) : (
              <>
                <Play className="h-4 w-4" /> {sprintBusy ? "Starting…" : "Run team sprint"}
              </>
            )}
          </button>
        </div>
      </header>

      {lowQuota && (
        <div className="card flex flex-wrap items-center justify-between gap-3 px-4 py-3" role="status">
          <p className="text-sm">
            <span className="font-medium text-accent">
              {remaining === 0 ? "Monthly AI limit reached." : `${remaining} AI ${remaining === 1 ? "action" : "actions"} left this month.`}
            </span>{" "}
            <span className="text-muted">({quota.used} of {quota.limit} used)</span>
          </p>
          <Link href="/app/account" className="btn btn-quiet">{quota.pro ? "View account" : "Upgrade to Pro"}</Link>
        </div>
      )}

      {/* 2. Path-to-First-Dollar / Growth Milestone Strip */}
      <section className="card p-5" aria-label={isStart ? "Path to first dollar" : "Growth milestones"}>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-sans text-sm font-medium tracking-normal text-label">
            {isStart ? "Path to first dollar" : "Growth milestones"}
          </h2>
          <p className="text-xs text-muted tabular-nums">{milestonesDone} of {milestones.length} complete</p>
        </div>
        <div className="mt-3 h-px bg-line">
          <motion.div
            className="h-px bg-accent"
            initial={false}
            animate={{ width: `${(milestonesDone / milestones.length) * 100}%` }}
            transition={{ duration: 0.5 }}
          />
        </div>
        <ol className="mt-4 grid gap-2 sm:grid-cols-5">
          {milestones.map((m, idx) => {
            const active = idx === activeMilestoneIdx;
            return (
              <li key={m.label}>
                <Link
                  href={m.href}
                  className={`group flex items-center gap-2 rounded border px-3 py-2 text-xs transition-colors ${
                    m.done
                      ? "border-line bg-night/40 text-muted hover:border-strong hover:text-ink"
                      : active
                        ? "border-strong bg-night/70 text-ink"
                        : "border-line/70 text-muted hover:border-strong hover:text-ink"
                  }`}
                >
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[11px] ${
                      m.done
                        ? "border-accent text-accent"
                        : active
                          ? "border-ink text-ink"
                          : "border-line text-muted"
                    }`}
                  >
                    {m.done ? <Check className="h-3 w-3" /> : idx + 1}
                  </span>
                  <span className={`min-w-0 truncate ${m.done ? "line-through" : active ? "font-medium" : ""}`}>
                    {m.label}
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>
      </section>

      {/* 3. Four Clickable KPI Cards */}
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-label="Key metrics">
        <Link href="/app/customers" className="card group block p-5">
          <p className="text-xs text-muted group-hover:text-label">Revenue won</p>
          <p className="font-display mt-2 text-3xl leading-none tabular-nums">{money(sum.won, state.currency)}</p>
          {state.business?.monthlyGoal && state.business.monthlyGoal > 0 ? (
            <div className="mt-3">
              <div className="h-1 overflow-hidden rounded-full bg-line">
                <div
                  className="h-full bg-accent transition-all duration-500"
                  style={{ width: `${Math.min(100, Math.round((sum.won / state.business.monthlyGoal) * 100))}%` }}
                />
              </div>
              <p className="mt-1.5 text-xs text-muted tabular-nums">
                {Math.min(100, Math.round((sum.won / state.business.monthlyGoal) * 100))}% of {money(state.business.monthlyGoal, state.currency)} goal
              </p>
            </div>
          ) : (
            <p className="mt-3 flex items-center gap-1 text-xs text-muted">
              <SlidingNumber value={wonCustomers.length} className="font-medium text-label" />
              <span>{wonCustomers.length === 1 ? "client won" : "clients won"}</span>
            </p>
          )}
        </Link>

        <Link href="/app/quotes" className="card group block p-5">
          <p className="text-xs text-muted group-hover:text-label">Open pipeline</p>
          <p className="font-display mt-2 text-3xl leading-none tabular-nums">{money(openPipelineValue, state.currency)}</p>
          <p className="mt-3 flex items-center gap-1 text-xs text-muted">
            <SlidingNumber value={sentQuotes.length + draftQuotes.length} className="font-medium text-label" />
            <span>{sentQuotes.length > 0 ? `${sentQuotes.length} sent` : `${draftQuotes.length} draft ready`}</span>
          </p>
        </Link>

        <Link href="/app/customers" className="card group block p-5">
          <p className="text-xs text-muted group-hover:text-label">Ready to pitch</p>
          <div className="font-display mt-2 text-3xl leading-none">
            <SlidingNumber value={draftBuyers.length || newLeadCount} />
          </div>
          <p className="mt-3 text-xs text-muted">
            {draftBuyers.length > 0 ? (
              <span className="text-accent">{draftBuyers.length} Maya {draftBuyers.length === 1 ? "pitch" : "pitches"} ready</span>
            ) : (
              <span>{newLeadCount === 1 ? "1 new buyer" : `${newLeadCount} new buyers`}</span>
            )}
          </p>
        </Link>

        <Link href="/app/website" className="card group block p-5">
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-xs text-muted group-hover:text-label">Page visits (14d)</p>
            <span className="text-xs text-muted tabular-nums">{state.funnel?.enquiries ?? enquiries} {(state.funnel?.enquiries ?? enquiries) === 1 ? "lead" : "leads"}</span>
          </div>
          <div className="mt-2 flex items-end justify-between gap-3">
            <div className="font-display text-3xl leading-none">
              <SlidingNumber value={visits14d} />
            </div>
            <div className="w-24 shrink-0">
              <Sparkline values={visitSeries} />
            </div>
          </div>
          {((state.funnel?.packageClicks ?? 0) > 0 || (state.funnel?.bookingClicks ?? 0) > 0) && (
            <p className="mt-2 text-[11px] text-muted tabular-nums">
              {state.funnel.packageClicks} pkg clicks · {state.funnel.bookingClicks} booking clicks
            </p>
          )}
        </Link>
      </section>

      {/* 4. Live 2x2 Department Command Deck */}
      <section aria-label="Department command deck">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-2xl">Your 4 departments</h2>
          <p className="text-xs text-muted">
            {sprintActive
              ? `${sprintDoneCount} of ${sprintTasks.length} shipped — updating live`
              : sprint
                ? "All 4 departments synced"
                : "Click Run team sprint to deploy all 4 at once"}
          </p>
        </div>

        <div className="mt-3 grid gap-3 md:grid-cols-2">
          {departments.map((d, i) => {
            const who = agent(d.id).name;
            const Icon = d.icon;
            const t = d.task;
            const running = t?.status === "running";
            const queued = t?.status === "queued";
            const failed = t?.status === "failed";
            const done = t?.status === "done";

            return (
              <motion.article
                key={d.id}
                {...enter(i)}
                className={`card flex flex-col justify-between p-5 ${running ? "halo" : ""}`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      {running ? (
                        <ThinkingOrb state="solving" size={32} theme={theme} />
                      ) : (
                        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border ${done ? "border-accent text-accent" : "border-line text-muted"}`}>
                          <Icon className="h-4 w-4" />
                        </span>
                      )}
                      <div>
                        <h3 className="font-display text-xl leading-none">
                          {who} <span className="font-sans text-xs font-normal text-muted">· {d.dept}</span>
                        </h3>
                        <p className="mt-1 text-xs text-label">{d.metric}</p>
                      </div>
                    </div>

                    <span className={`shrink-0 text-xs ${running ? "text-accent" : done ? "text-accent" : "text-muted"}`}>
                      {running ? "Working" : queued ? "Queued" : failed ? "Failed" : done ? "Shipped" : "Ready"}
                    </span>
                  </div>

                  <div className="mt-3 min-h-[1.25rem] text-sm">
                    {running && <p className="busy truncate">{t?.meta?.action || t?.title}…</p>}
                    {queued && <p className="flex items-center gap-1.5 text-muted"><Clock className="h-3.5 w-3.5" /> Waiting for Marcus&rsquo;s buyer list…</p>}
                    {failed && (
                      <p className="flex items-center gap-1.5 text-muted">
                        <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{t?.error || "Could not finish this run."}</span>
                      </p>
                    )}
                    {done && t?.meta?.outcome && <p className="truncate text-muted">{t.meta.outcome}</p>}
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
                  {failed && t ? (
                    <button
                      className="btn btn-quiet !px-3 !py-1.5 !text-xs"
                      disabled={retryingId === t.id}
                      onClick={() => void retryTask(t.id)}
                    >
                      <RotateCw className={`h-3.5 w-3.5 ${retryingId === t.id ? "animate-spin" : ""}`} /> {retryingId === t.id ? "Retrying…" : "Retry"}
                    </button>
                  ) : d.external ? (
                    <a href={d.actionHref} target="_blank" rel="noreferrer" className="btn btn-quiet !px-3 !py-1.5 !text-xs">
                      {d.actionLabel} <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  ) : (
                    <Link href={d.actionHref} className="btn btn-quiet !px-3 !py-1.5 !text-xs">
                      {d.actionLabel} <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  )}

                  <Link href={`/app/team?agent=${d.id}`} className="text-xs text-muted hover:text-ink hover:underline">
                    Ask {who}
                  </Link>
                </div>
              </motion.article>
            );
          })}
        </div>
      </section>

      {/* 5. 1-Click "Ready to Send Right Now" Outreach Queue */}
      {draftBuyers.length > 0 && (
        <section aria-label="Ready to send outreach">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2 className="text-2xl">Ready to send right now</h2>
              <p className="mt-0.5 text-sm text-muted">Personalized by Maya for real buyers — send in one click without leaving Today.</p>
            </div>
            <Link href="/app/customers" className="text-sm text-label underline underline-offset-4 hover:text-ink">
              All {draftBuyers.length} ready
            </Link>
          </div>

          <div className="mt-3 space-y-3">
            {draftBuyers.slice(0, 3).map((c, i) => {
              const draft = c.draftMessage!;
              const channelLabel = { email: "Email", whatsapp: "WhatsApp", dm: "DM" }[draft.channel] ?? draft.channel;
              const wa = whatsappNumber(c.whatsapp || c.phone);
              const sendEmail = draft.channel === "email" && Boolean(c.email);
              const sendWa = draft.channel === "whatsapp" || (!sendEmail && Boolean(wa));
              const socialHref = c.social && /^https?:\/\//i.test(c.social) ? c.social : "";
              return (
                <motion.article key={c.id} {...enter(i)} className="card p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <Link href={`/app/customers/${c.id}`} className="truncate font-medium hover:underline">
                        {c.name}
                      </Link>
                      <span className="shrink-0 rounded border border-accent/40 px-1.5 py-0.5 text-[11px] font-medium text-accent">
                        {channelLabel}
                      </span>
                    </div>
                    <span className="truncate text-xs text-muted">{c.email || c.phone || "Direct message"}</span>
                  </div>

                  {draft.subject && <p className="mt-2 truncate text-sm font-medium">{draft.subject}</p>}
                  <p className="mt-1 line-clamp-2 whitespace-pre-wrap text-sm leading-relaxed text-label">{draft.body}</p>

                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    {sendEmail && emailReady ? (
                      <button
                        className="btn btn-accent !px-3.5 !py-1.5 !text-xs"
                        disabled={directSendingId === c.id}
                        onClick={() => void sendDirectEmail(c)}
                      >
                        <Send className="h-3.5 w-3.5" /> {directSendingId === c.id ? "Sending…" : "Send email now"}
                      </button>
                    ) : sendEmail ? (
                      <a
                        className="btn btn-accent !px-3.5 !py-1.5 !text-xs"
                        href={`mailto:${c.email}?subject=${encodeURIComponent(draft.subject ?? "")}&body=${encodeURIComponent(draft.body)}`}
                      >
                        <Mail className="h-3.5 w-3.5" /> Send email
                      </a>
                    ) : sendWa ? (
                      <a
                        className="btn btn-accent !px-3.5 !py-1.5 !text-xs"
                        target="_blank"
                        rel="noreferrer"
                        href={`https://wa.me/${wa}?text=${encodeURIComponent(draft.body)}`}
                      >
                        <MessageCircle className="h-3.5 w-3.5" /> Send WhatsApp
                      </a>
                    ) : (
                      <button
                        className="btn btn-accent !px-3.5 !py-1.5 !text-xs"
                        onClick={() => void copyPitch(c)}
                      >
                        {copiedId === c.id ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                        {copiedId === c.id ? "Copied to send" : "Copy & send DM"}
                      </button>
                    )}

                    <button className="btn btn-quiet !px-3 !py-1.5 !text-xs" onClick={() => void copyPitch(c)}>
                      {copiedId === c.id ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      {copiedId === c.id ? "Copied" : "Copy"}
                    </button>

                    <button
                      className="btn btn-quiet !px-3 !py-1.5 !text-xs"
                      disabled={sendingId === c.id || directSendingId === c.id}
                      onClick={() => void markPitchSent(c)}
                    >
                      <Check className="h-3.5 w-3.5" /> {sendingId === c.id ? "Saving…" : "Mark sent"}
                    </button>

                    {sendEmail && !emailReady && (
                      <Link href="/app/outbox" className="text-xs text-muted underline underline-offset-4 hover:text-ink">
                        Enable direct send
                      </Link>
                    )}

                    {socialHref && (
                      <a href={socialHref} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-muted hover:text-ink hover:underline">
                        Social <ExternalLink className="h-3 w-3" />
                      </a>
                    )}

                    <Link href={`/app/customers/${c.id}`} className="ml-auto text-xs text-muted hover:text-ink hover:underline">
                      Edit
                    </Link>
                  </div>
                </motion.article>
              );
            })}
          </div>
        </section>
      )}

      {/* Next Prioritized Move + Quick Links */}
      <section className="card p-6" aria-label="Next move">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <p className="text-xs text-accent">Next priority</p>
            {firstTodo ? (
              <>
                <h2 className="mt-1 text-3xl leading-tight">{firstTodo.title}</h2>
                <p className="mt-2 line-clamp-2 max-w-xl text-sm text-label">{firstTodo.detail}</p>
              </>
            ) : (
              <>
                <h2 className="mt-1 text-3xl leading-tight">Pipeline is clear</h2>
                <p className="mt-2 text-sm text-label">Run another team sprint or pull fresh verified buyers to keep momentum high.</p>
              </>
            )}
          </div>
          {firstTodo ? (
            <Link href={firstTodo.href} className="btn btn-accent shrink-0">
              {firstTodo.button} <ArrowRight className="h-4 w-4" />
            </Link>
          ) : (
            <Link href="/app/customers?find=1" className="btn btn-accent shrink-0">
              <Search className="h-4 w-4" /> Find customers
            </Link>
          )}
        </div>

        {moreTodos.length > 0 && (
          <ul className="mt-5 border-t border-line">
            {moreTodos.slice(0, 3).map((t) => (
              <li key={t.id} className="border-b border-line">
                <Link href={t.href} className="group flex items-center gap-3 py-2.5 text-sm">
                  <span className="min-w-0 flex-1 truncate font-medium">{t.title}</span>
                  <span className="hidden truncate text-xs text-muted sm:block">{t.detail}</span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-muted transition-transform group-hover:translate-x-1" />
                </Link>
              </li>
            ))}
          </ul>
        )}

        <nav className="mt-4 flex flex-wrap gap-2" aria-label="Quick links">
          <Link href="/app/customers?find=1" className="btn btn-quiet !px-3 !py-1.5 !text-xs"><Search className="h-3.5 w-3.5" /> Find buyers</Link>
          <Link href="/app/quotes/new" className="btn btn-quiet !px-3 !py-1.5 !text-xs"><FileText className="h-3.5 w-3.5" /> New quote</Link>
          <Link href="/app/website" className="btn btn-quiet !px-3 !py-1.5 !text-xs"><Globe className="h-3.5 w-3.5" /> Edit page</Link>
          <Link href="/app/flyer" className="btn btn-quiet !px-3 !py-1.5 !text-xs"><ImageIcon className="h-3.5 w-3.5" /> Share graphic</Link>
        </nav>
      </section>

      {/* 6. Sales Pipeline Funnel Bar */}
      <section className="card p-6" aria-label="Sales pipeline">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-2xl">Sales pipeline</h2>
          <Link href="/app/customers" className="text-xs text-muted underline underline-offset-4 hover:text-ink">
            {activeCustomers.length} active {activeCustomers.length === 1 ? "buyer" : "buyers"}
          </Link>
        </div>

        <div className="mt-4 flex h-2 overflow-hidden rounded-full bg-line" role="img" aria-label="Pipeline stage distribution">
          {funnelTotal > 0 ? (
            funnel.map((stage) =>
              stage.count > 0 ? (
                <div
                  key={stage.label}
                  className={`${stage.tone} h-full transition-all duration-500`}
                  style={{ width: `${(stage.count / funnelTotal) * 100}%` }}
                  title={`${stage.label}: ${stage.count}`}
                />
              ) : null
            )
          ) : (
            <div className="h-full w-full bg-line" />
          )}
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
          {funnel.map((stage) => (
            <Link
              key={stage.label}
              href={stage.href}
              className="group rounded border border-line px-3 py-2.5 transition-colors hover:border-strong"
            >
              <div className="flex items-center gap-1.5 text-xs text-muted group-hover:text-label">
                <span className={`h-2 w-2 rounded-full ${stage.tone}`} aria-hidden="true" />
                <span>{stage.label}</span>
              </div>
              <p className="font-display mt-1 text-2xl leading-none tabular-nums">{stage.count}</p>
              <p className="mt-1 truncate text-xs text-muted tabular-nums">
                {stage.value > 0 ? money(stage.value, state.currency) : "—"}
              </p>
            </Link>
          ))}
        </div>
      </section>

      {/* 6b. Direct AI Team Command Bar */}
      <section className="card p-6" aria-label="Direct AI team command bar">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-2xl">Command your team</h2>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Select specialist">
            {TEAM.map((member) => (
              <button
                key={member.id}
                type="button"
                aria-pressed={cmdAgent === member.id}
                onClick={() => setCmdAgent(member.id)}
                className={`btn !px-3 !py-1.5 !text-xs ${cmdAgent === member.id ? "" : "btn-quiet"}`}
              >
                {member.name}
              </button>
            ))}
          </div>
        </div>

        <form
          className="mt-4 flex flex-col gap-2 sm:flex-row"
          onSubmit={(e) => {
            e.preventDefault();
            runTeamCommand(cmdText);
          }}
        >
          <input
            className="field"
            aria-label={`Give ${agent(cmdAgent).name} a command`}
            value={cmdText}
            onChange={(e) => setCmdText(e.target.value)}
            placeholder={`Tell ${agent(cmdAgent).name} what to do right now…`}
          />
          <button className="btn btn-accent shrink-0" disabled={!cmdText.trim()}>
            <MessagesSquare className="h-4 w-4" /> Run
          </button>
        </form>

        <div className="mt-3 flex flex-wrap gap-2">
          {chips.map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => runTeamCommand(chip)}
              className="btn btn-quiet !px-3 !py-1.5 !text-xs"
            >
              {chip}
            </button>
          ))}
        </div>
      </section>

      {/* 7. Unified Recent Activity Feed */}
      <section aria-label="Recent activity">
        <h2 className="text-2xl">Lately</h2>
        {activity.length > 0 ? (
          <ul className="mt-3 border-t border-line">
            {activity.map((item) => (
              <li key={item.id} className="border-b border-line">
                <Link href={item.href} className="group flex items-baseline gap-4 py-3 text-sm">
                  <span className="w-14 shrink-0 text-xs text-muted">{niceDay(item.at)}</span>
                  <span className="min-w-0 flex-1 truncate">
                    <span className="font-medium">{item.who}</span>{" "}
                    <span className="text-label">{item.text}</span>
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-muted opacity-0 transition-opacity group-hover:opacity-100" />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <div className="mt-3">
            <p className="text-sm text-muted">Nothing logged yet. Run a team sprint or add your first buyers to get moving.</p>
            <Link href="/app/customers?find=1" className="btn btn-quiet mt-3">
              <Users className="h-4 w-4" /> Find buyers
            </Link>
          </div>
        )}
      </section>
    </div>
  );
}
