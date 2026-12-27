"use client";

// Outbox & Autopilot: configure autonomous email sending, daily Nightshift, and review every sent email.
import * as React from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Check, ChevronDown, Mail, Play } from "lucide-react";
import { ThinkingLoader } from "@/components/affect/thinking-loader";
import { useApp } from "@/components/app";
import { enter } from "@/components/fx";
import { day, niceDay } from "@/lib/money";
import type { OutboxEntry } from "@/lib/state";

export default function OutboxPage() {
  const { state, act } = useApp();
  const ap = state.autopilot;
  const biz = state.business;

  const [enabled, setEnabled] = React.useState(ap.enabled);
  const [autoSend, setAutoSend] = React.useState(ap.autoSend);
  const [dailySendCap, setDailySendCap] = React.useState(ap.dailySendCap);
  const [senderName, setSenderName] = React.useState(biz?.senderName ?? biz?.name ?? "");
  const defaultReply = biz?.replyToEmail ?? biz?.ownerEmail ?? (state.account.email.includes(".") ? state.account.email : "");
  const [replyToEmail, setReplyToEmail] = React.useState(defaultReply);
  const [saving, setSaving] = React.useState(false);
  const [saved, setSaved] = React.useState(false);
  const [runningShift, setRunningShift] = React.useState(false);
  const [openId, setOpenId] = React.useState<string | null>(null);

  const todayPrefix = day();
  const sentToday = state.outbox.filter((e) => e.status === "sent" && e.mode !== "notification" && e.sentAt.startsWith(todayPrefix)).length;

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
    const ok1 = await act({ type: "saveAutopilot", enabled, autoSend, dailySendCap: cap });
    const ok2 = biz
      ? await act({
          type: "updateBusiness",
          business: {
            senderName: senderName.trim(),
            replyToEmail: replyToEmail.trim(),
            ownerEmail: replyToEmail.trim(),
          },
        })
      : true;
    setSaving(false);
    if (ok1 && ok2) {
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    }
  };

  const runNightshift = async () => {
    if (runningShift) return;
    setRunningShift(true);
    await act({ type: "runNightshift" });
    setRunningShift(false);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-5xl md:text-6xl">Outbox &amp; Autopilot</h1>
          <p className="mt-2 text-muted">Send real emails on behalf of {biz?.name || "your business"} and run your daily AI manager.</p>
        </div>
        <button className="btn btn-accent" disabled={runningShift} onClick={runNightshift}>
          <Play className="h-4 w-4" /> {runningShift ? "Running Nightshift…" : "Run Nightshift now"}
        </button>
      </div>

      {runningShift && (
        <div className="card halo p-5" role="status">
          <ThinkingLoader
            phases={[
              "Checking your pipeline and untouched leads",
              "Finding fresh verified buyers if needed",
              "Drafting follow-ups and sending within your cap",
            ]}
            interval={2800}
          />
        </div>
      )}

      <motion.form {...enter()} onSubmit={saveAll} className="card space-y-5 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
          <div className="flex items-center gap-2.5 text-sm">
            <span className={`h-2 w-2 rounded-full ${state.emailConfigured ? "bg-accent" : "bg-muted"}`} aria-hidden="true" />
            <span className="font-medium">
              {state.emailConfigured ? "Live email sending active" : "Direct email sending not configured yet"}
            </span>
          </div>
          <span className="text-xs text-muted tabular-nums">
            {sentToday} / {dailySendCap} sent today
          </span>
        </div>

        {!state.emailConfigured && (
          <p className="rounded border border-line bg-night/60 px-4 py-3 text-sm text-label">
            Add <code className="text-ink">RESEND_API_KEY</code> (and optional <code className="text-ink">EMAIL_FROM</code>) in Netlify environment variables to send real emails directly from Bullpen. Until then, Maya drafts every pitch for 1-click sending via your own email app.
          </p>
        )}

        <div className="space-y-3">
          <label className="flex cursor-pointer items-start gap-3 rounded border border-line p-4 transition-colors hover:border-strong">
            <input
              type="checkbox"
              className="mt-1 h-4 w-4 accent-[var(--color-accent)]"
              checked={enabled}
              onChange={(e) => setEnabled(e.target.checked)}
            />
            <span className="min-w-0 flex-1">
              <span className="block font-medium">Daily Nightshift Autopilot</span>
              <span className="mt-0.5 block text-sm text-muted">
                Every morning at 7am UTC, Marcus tops up fresh verified buyers if leads run low, Maya drafts follow-ups for silent deals and opened quotes, and you get a Morning Briefing email.
              </span>
            </span>
          </label>

          <label className="flex cursor-pointer items-start gap-3 rounded border border-line p-4 transition-colors hover:border-strong">
            <input
              type="checkbox"
              className="mt-1 h-4 w-4 accent-[var(--color-accent)]"
              checked={autoSend}
              onChange={(e) => setAutoSend(e.target.checked)}
            />
            <span className="min-w-0 flex-1">
              <span className="block font-medium">Auto-send outreach emails on my behalf</span>
              <span className="mt-0.5 block text-sm text-muted">
                Let Maya and Nightshift send real personalized emails directly within your daily cap. Never double-emails anyone already in your outbox.
              </span>
            </span>
          </label>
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
              Send a pitch directly from Today or any customer page, email a quote, or turn on Auto-send above.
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
