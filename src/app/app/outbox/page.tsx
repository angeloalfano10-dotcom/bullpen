"use client";

// Outbox & Autopilot: configure autonomous email sending with deliverability guardrails, daily Nightshift, and review every sent email.
import * as React from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Check, ChevronDown, Mail, Play, Send } from "lucide-react";
import { ThinkingLoader } from "@/components/affect/thinking-loader";
import { useApp } from "@/components/app";
import { enter } from "@/components/fx";
import { day, niceDay } from "@/lib/money";
import type { OutboxEntry } from "@/lib/state";

export default function OutboxPage() {
  const { state, act } = useApp();
  const ap = state.autopilot;
  const biz = state.business;
  const readiness = state.emailReadiness ?? { ready: state.emailConfigured };
  const manualSentCount = state.manualSentCount ?? 0;

  const defaultReply = biz?.replyToEmail ?? biz?.ownerEmail ?? (state.account.email.includes(".") ? state.account.email : "");
  const [enabled, setEnabled] = React.useState(ap.enabled);
  const [autoSend, setAutoSend] = React.useState(ap.autoSend);
  const [dailySendCap, setDailySendCap] = React.useState(ap.dailySendCap);
  const [senderName, setSenderName] = React.useState(biz?.senderName ?? biz?.name ?? "");
  const [replyToEmail, setReplyToEmail] = React.useState(defaultReply);
  const [saving, setSaving] = React.useState(false);
  const [saved, setSaved] = React.useState(false);
  const [testing, setTesting] = React.useState(false);
  const [testSentMsg, setTestSentMsg] = React.useState("");
  const [startingShift, setStartingShift] = React.useState(false);
  const [shiftCompletedMsg, setShiftCompletedMsg] = React.useState("");
  const [openId, setOpenId] = React.useState<string | null>(null);

  // Sync form fields whenever workspace or saved settings change (#73).
  React.useEffect(() => {
    setEnabled(ap.enabled);
    setAutoSend(ap.autoSend);
    setDailySendCap(ap.dailySendCap);
    setSenderName(biz?.senderName ?? biz?.name ?? "");
    setReplyToEmail(defaultReply);
  }, [state.activeWorkspaceId, ap.enabled, ap.autoSend, ap.dailySendCap, biz?.senderName, biz?.name, defaultReply]);

  // Surface a crisp completion notice when Nightshift finishes (#74).
  const prevLastRunRef = React.useRef(ap.lastRunAt);
  React.useEffect(() => {
    if (ap.lastRunAt && prevLastRunRef.current && ap.lastRunAt !== prevLastRunRef.current) {
      setShiftCompletedMsg(ap.lastSummary || "Nightshift finished.");
      const t = setTimeout(() => setShiftCompletedMsg(""), 8000);
      prevLastRunRef.current = ap.lastRunAt;
      return () => clearTimeout(t);
    }
    prevLastRunRef.current = ap.lastRunAt;
  }, [ap.lastRunAt, ap.lastSummary]);

  const nightshiftRunning = Boolean(ap.runningAt) || startingShift;
  const todayPrefix = day();
  const sentToday =
    state.emailDaily?.sent ??
    state.outbox.filter((e) => e.status === "sent" && e.mode !== "notification" && e.sentAt.startsWith(todayPrefix)).length;
  const accountDailyLimit = state.emailDaily?.limit ?? dailySendCap;

  const hasSender = Boolean(senderName.trim());
  const hasReplyTo = Boolean(replyToEmail.trim());
  const hasProof = Boolean(ap.testSentAt) || manualSentCount >= 3;
  const canSendTest = Boolean(readiness.hasResendKey ?? readiness.ready) && hasReplyTo;
  const canEnableAutoSend = readiness.ready && hasSender && hasReplyTo && hasProof;

  const dirty =
    enabled !== ap.enabled ||
    autoSend !== ap.autoSend ||
    dailySendCap !== ap.dailySendCap ||
    senderName.trim() !== (biz?.senderName ?? biz?.name ?? "") ||
    replyToEmail.trim() !== defaultReply;

  const saveAll = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setSaved(false);
    const cap = Math.min(25, Math.max(1, Math.round(Number(dailySendCap) || 5)));
    const okBiz = biz
      ? await act({
          type: "updateBusiness",
          business: {
            senderName: senderName.trim(),
            replyToEmail: replyToEmail.trim(),
            ownerEmail: replyToEmail.trim(),
          },
        })
      : true;
    const okAp = okBiz ? await act({ type: "saveAutopilot", enabled, autoSend: canEnableAutoSend ? autoSend : false, dailySendCap: cap }) : false;
    setSaving(false);
    if (okBiz && okAp) {
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    }
  };

  const sendTest = async () => {
    if (testing || !canSendTest) return;
    setTesting(true);
    setTestSentMsg("");
    if (biz && (senderName.trim() !== (biz.senderName ?? "") || replyToEmail.trim() !== defaultReply)) {
      await act({
        type: "updateBusiness",
        business: {
          senderName: senderName.trim(),
          replyToEmail: replyToEmail.trim(),
          ownerEmail: replyToEmail.trim(),
        },
      });
    }
    const ok = await act({ type: "sendTestEmail" });
    if (ok) setTestSentMsg(`Test email sent to ${replyToEmail.trim()}. Check your inbox!`);
    setTesting(false);
  };

  const runNightshift = async () => {
    if (nightshiftRunning) return;
    setStartingShift(true);
    setShiftCompletedMsg("");
    await act({ type: "runNightshift" });
    setStartingShift(false);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-5xl md:text-6xl">Outbox &amp; Autopilot</h1>
          <p className="mt-2 text-muted">Send verified emails on behalf of {biz?.name || "your business"} and run your daily AI manager.</p>
        </div>
        <button className="btn btn-accent" disabled={nightshiftRunning} onClick={runNightshift}>
          <Play className="h-4 w-4" /> {nightshiftRunning ? "Nightshift running…" : "Run Nightshift now"}
        </button>
      </div>

      {nightshiftRunning && (
        <div className="card halo p-5" role="status">
          <ThinkingLoader
            phases={[
              "Checking your pipeline and untouched leads",
              "Finding fresh verified buyers if needed",
              "Advancing follow-up sequences within your daily cap",
            ]}
            interval={2800}
          />
        </div>
      )}

      {shiftCompletedMsg && !nightshiftRunning && (
        <div className="card flex items-center gap-2.5 px-4 py-3 text-sm" role="status">
          <Check className="h-4 w-4 shrink-0 text-accent" />
          <span><strong className="font-medium">Nightshift complete:</strong> <span className="text-label">{shiftCompletedMsg}</span></span>
        </div>
      )}

      <motion.form {...enter()} onSubmit={saveAll} className="card space-y-5 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
          <div className="flex items-center gap-2.5 text-sm">
            <span className={`h-2 w-2 rounded-full ${readiness.ready ? "bg-accent" : "bg-muted"}`} aria-hidden="true" />
            <span className="font-medium">
              {readiness.ready ? `Verified sender ready (${readiness.from})` : "Verified domain sender required for buyer outreach"}
            </span>
          </div>
          <span className="text-xs text-muted tabular-nums">
            {sentToday} / {accountDailyLimit} account daily emails · cap {dailySendCap}/day
          </span>
        </div>

        {!readiness.ready && (
          <p className="rounded border border-line bg-night/60 px-4 py-3 text-sm text-label">
            {readiness.reason || "Add RESEND_API_KEY and a verified EMAIL_FROM domain (not onboarding@resend.dev) in Netlify environment variables to send real emails directly from Bullpen."}
          </p>
        )}

        {/* Exact From / Reply-To Preview */}
        <div className="rounded border border-line bg-night/50 px-4 py-3 text-xs">
          <p className="text-muted">How your outgoing emails appear to buyers</p>
          <p className="mt-1.5 text-label">
            <span className="text-muted">From:</span>{" "}
            <span className="font-medium text-ink">
              {senderName.trim() || biz?.name || "Your Business"} &lt;{readiness.from || "hello@yourdomain.com"}&gt;
            </span>
          </p>
          <p className="mt-1 text-label">
            <span className="text-muted">Reply-To:</span>{" "}
            <span className="font-medium text-ink">{replyToEmail.trim() || "Not set — add below"}</span>
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <label className="label">Daily send cap (1–25)
            <input
              type="number"
              min={1}
              max={25}
              className="field mt-1.5"
              value={dailySendCap}
              onChange={(e) => setDailySendCap(Math.min(25, Math.max(1, Math.round(Number(e.target.value)) || 1)))}
            />
          </label>
          <label className="label">Sender name
            <input
              maxLength={80}
              className="field mt-1.5"
              value={senderName}
              onChange={(e) => setSenderName(e.target.value)}
              placeholder={biz?.name || "Your business"}
            />
          </label>
          <label className="label">Reply-To &amp; alert email
            <input
              type="email"
              maxLength={200}
              className="field mt-1.5"
              value={replyToEmail}
              onChange={(e) => setReplyToEmail(e.target.value)}
              placeholder="you@yourdomain.com"
            />
          </label>
        </div>

        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              className="btn btn-quiet"
              disabled={testing || !canSendTest}
              onClick={sendTest}
            >
              <Send className="h-4 w-4" /> {testing ? "Sending test…" : "Send test email to myself"}
            </button>
            {ap.testSentAt && (
              <span className="inline-flex items-center gap-1 text-xs text-accent">
                <Check className="h-3.5 w-3.5" /> Test verified {niceDay(ap.testSentAt)}
              </span>
            )}
            {testSentMsg && <span className="text-xs text-accent" role="status">{testSentMsg}</span>}
          </div>
          {!canSendTest && (
            <p className="text-xs text-muted">
              {!(readiness.hasResendKey ?? readiness.ready)
                ? "Add RESEND_API_KEY in Netlify to enable sending test previews."
                : "Enter your Reply-To & alert email above to send yourself a test preview."}
            </p>
          )}
        </div>

        <div className="space-y-3 border-t border-line pt-4">
          <label className="flex cursor-pointer items-start gap-3 rounded border border-line p-4 transition-colors hover:border-strong">
            <input
              type="checkbox"
              className="mt-1 h-4 w-4 accent-[var(--color-accent)]"
              checked={enabled}
              onChange={(e) => setEnabled(e.target.checked)}
            />
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-2 font-medium">
                Daily Nightshift Autopilot
                <span className="rounded border border-accent/40 px-1.5 py-0.5 text-[10px] text-accent">Pro</span>
              </span>
              <span className="mt-0.5 block text-sm text-muted">
                Every day, Marcus tops up verified buyers when leads run low, Maya advances 3-step follow-up sequences and nudges quiet or expiring quotes, and you receive a Morning Briefing email.
              </span>
            </span>
          </label>

          <label className={`flex items-start gap-3 rounded border border-line p-4 transition-colors ${canEnableAutoSend ? "cursor-pointer hover:border-strong" : "opacity-75"}`}>
            <input
              type="checkbox"
              className="mt-1 h-4 w-4 accent-[var(--color-accent)]"
              disabled={!canEnableAutoSend}
              checked={canEnableAutoSend && autoSend}
              onChange={(e) => setAutoSend(e.target.checked)}
            />
            <span className="min-w-0 flex-1">
              <span className="block font-medium">Auto-send outreach emails on my behalf</span>
              <span className="mt-0.5 block text-sm text-muted">
                Let Maya and Nightshift send personalized emails directly within your daily cap (with RFC 8058 one-click unsubscribe &amp; global bounce suppression).
              </span>
              {!canEnableAutoSend && (
                <span className="mt-2 block text-xs text-accent">
                  Safety checklist to unlock auto-send:{" "}
                  {[
                    !readiness.ready && "configure verified EMAIL_FROM",
                    !hasSender && "add a sender name",
                    !hasReplyTo && "add a reply-to email",
                    !hasProof && `send a test email to yourself (or ${Math.max(0, 3 - manualSentCount)} more manual sends)`,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              )}
            </span>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button className="btn" disabled={saving || !dirty}>
            {saving ? "Saving…" : saved ? <><Check className="h-4 w-4" /> Saved</> : "Save autopilot settings"}
          </button>
          {saved && <span className="text-xs text-accent">Updated</span>}
        </div>

        {(ap.lastRunAt || ap.lastSummary) && (
          <div className="border-t border-line pt-4 text-sm">
            <p className="text-xs text-muted">
              Last Nightshift{ap.lastRunAt ? ` · ${niceDay(ap.lastRunAt)}` : ""}
            </p>
            {ap.lastSummary && <p className="mt-1 text-label">{ap.lastSummary}</p>}
          </div>
        )}
      </motion.form>

      <section aria-label="Sent emails">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-2xl">Sent emails</h2>
          <span className="text-xs text-muted tabular-nums">{state.outbox.length} logged</span>
        </div>

        {state.outbox.length === 0 ? (
          <div className="card mt-3 p-8 text-center">
            <Mail className="mx-auto h-6 w-6 text-muted" />
            <p className="mt-3 font-medium">No emails sent from Bullpen yet</p>
            <p className="mt-1 text-sm text-muted">
              Send a test email above, send a pitch from Today or Customers, or email a quote directly.
            </p>
            <Link href="/app/customers" className="btn btn-quiet mt-4">
              Open Customers <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        ) : (
          <ul className="mt-3 border-t border-line">
            {state.outbox.map((entry, i) => (
              <OutboxRow
                key={entry.id}
                entry={entry}
                index={i}
                open={openId === entry.id}
                toggle={() => setOpenId((cur) => (cur === entry.id ? null : entry.id))}
              />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function OutboxRow({ entry, index, open, toggle }: { entry: OutboxEntry; index: number; open: boolean; toggle: () => void }) {
  const modeLabel = { auto: "Auto", manual: "Manual", notification: "Alert" }[entry.mode];
  const statusLabel = { sent: "Sent", failed: "Failed", simulated: "Not configured" }[entry.status];

  return (
    <motion.li {...enter(Math.min(index, 8))} className="border-b border-line">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        className="flex w-full cursor-pointer items-start gap-4 py-4 text-left"
      >
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="truncate font-medium">{entry.toName ? `${entry.toName} (${entry.to})` : entry.to}</span>
            <span className="rounded border border-line px-1.5 py-0.5 text-[11px] text-muted">{modeLabel}</span>
            <span className={`text-xs ${entry.status === "sent" ? "text-accent" : "text-muted"}`}>{statusLabel}</span>
          </div>
          <p className="mt-1 truncate text-sm text-label">{entry.subject}</p>
        </div>
        <span className="shrink-0 text-xs text-muted">{niceDay(entry.sentAt)}</span>
        <ChevronDown className={`mt-0.5 h-4 w-4 shrink-0 text-muted transition-transform duration-200 ${open ? "rotate-180" : ""}`} />
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="overflow-hidden"
          >
            <div className="pb-4">
              {entry.error && <p className="bad mb-3">{entry.error}</p>}
              <p className="whitespace-pre-wrap rounded border border-line bg-night/60 p-4 text-sm leading-relaxed text-label">
                {entry.body}
              </p>
              <div className="mt-3 flex flex-wrap gap-3 text-xs">
                {entry.customerId && (
                  <Link href={`/app/customers/${entry.customerId}`} className="text-label underline underline-offset-4 hover:text-ink">
                    Open customer
                  </Link>
                )}
                {entry.quoteId && (
                  <Link href={`/app/quotes/${entry.quoteId}`} className="text-label underline underline-offset-4 hover:text-ink">
                    Open quote
                  </Link>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.li>
  );
}
