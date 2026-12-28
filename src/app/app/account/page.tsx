"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { ArrowLeft, Check, Download, Plus, Trash2 } from "lucide-react";
import { request, useApp } from "@/components/app";
import { enter } from "@/components/fx";
import { CURRENCIES } from "@/lib/money";
import { ACTION_WEIGHT_NOTE, COSTS, PLANS } from "@/lib/plans";
import type { Mode } from "@/lib/state";
import type { View } from "@/lib/view";

export default function AccountPage() {
  const { state, setState, act, redo } = useApp();
  const router = useRouter();
  const { account } = state;
  const biz = state.business;
  const [busy, setBusy] = React.useState(false);
  const [wsBusy, setWsBusy] = React.useState(false);
  const [exporting, setExporting] = React.useState(false);
  const [deleteText, setDeleteText] = React.useState("");
  const [deletingAcc, setDeletingAcc] = React.useState(false);
  const [error, setError] = React.useState("");

  // Business manager settings form state
  const [name, setName] = React.useState(biz?.name ?? "");
  const [pitch, setPitch] = React.useState(biz?.pitch ?? "");
  const [offer, setOffer] = React.useState(biz?.offer ?? "");
  const [location, setLocation] = React.useState(biz?.location ?? "");
  const [senderName, setSenderName] = React.useState(biz?.senderName ?? "");
  const [replyToEmail, setReplyToEmail] = React.useState(biz?.replyToEmail ?? biz?.ownerEmail ?? "");
  const [paymentLink, setPaymentLink] = React.useState(biz?.paymentLink ?? "");
  const [bookingLink, setBookingLink] = React.useState(biz?.bookingLink ?? "");
  const [monthlyGoal, setMonthlyGoal] = React.useState(biz?.monthlyGoal ? String(biz.monthlyGoal) : "");
  const [mode, setMode] = React.useState<Mode>(state.mode);
  const [currency, setCurrency] = React.useState(state.currency);
  const [savingBiz, setSavingBiz] = React.useState(false);
  const [savedBiz, setSavedBiz] = React.useState(false);

  // Sync when switching workspaces.
  React.useEffect(() => {
    setName(state.business?.name ?? "");
    setPitch(state.business?.pitch ?? "");
    setOffer(state.business?.offer ?? "");
    setLocation(state.business?.location ?? "");
    setSenderName(state.business?.senderName ?? "");
    setReplyToEmail(state.business?.replyToEmail ?? state.business?.ownerEmail ?? "");
    setPaymentLink(state.business?.paymentLink ?? "");
    setBookingLink(state.business?.bookingLink ?? "");
    setMonthlyGoal(state.business?.monthlyGoal ? String(state.business.monthlyGoal) : "");
    setMode(state.mode);
    setCurrency(state.currency);
  }, [state.business, state.mode, state.currency]);

  // Coming back from Stripe: ask for the new plan straight away.
  React.useEffect(() => {
    if (window.location.search.includes("upgraded")) void request<View>("/api/state?fresh=1").then(setState).catch(() => {});
  }, [setState]);

  const parsedGoal = monthlyGoal.trim() && Number.isFinite(Number(monthlyGoal)) ? Math.round(Number(monthlyGoal)) : null;
  const dirty =
    name !== (biz?.name ?? "") ||
    pitch !== (biz?.pitch ?? "") ||
    offer !== (biz?.offer ?? "") ||
    location !== (biz?.location ?? "") ||
    senderName !== (biz?.senderName ?? "") ||
    replyToEmail !== (biz?.replyToEmail ?? biz?.ownerEmail ?? "") ||
    paymentLink !== (biz?.paymentLink ?? "") ||
    bookingLink !== (biz?.bookingLink ?? "") ||
    (parsedGoal ?? null) !== (biz?.monthlyGoal ?? null) ||
    mode !== state.mode ||
    currency !== state.currency;

  const saveBusiness = async (event: React.FormEvent) => {
    event.preventDefault();
    setSavingBiz(true);
    setSavedBiz(false);
    setError("");
    const goalNum = monthlyGoal.trim() && Number.isFinite(Number(monthlyGoal)) && Number(monthlyGoal) >= 0 ? Math.round(Number(monthlyGoal)) : null;
    const ok = await act({
      type: "updateBusiness",
      business: {
        name: name.trim(),
        pitch: pitch.trim(),
        offer: offer.trim(),
        location: location.trim(),
        senderName: senderName.trim(),
        replyToEmail: replyToEmail.trim(),
        ownerEmail: replyToEmail.trim(),
        paymentLink: paymentLink.trim(),
        bookingLink: bookingLink.trim(),
        monthlyGoal: goalNum,
      },
      currency,
      mode,
    });
    setSavingBiz(false);
    if (ok) {
      setSavedBiz(true);
      setTimeout(() => setSavedBiz(false), 2000);
    }
  };

  const billing = async (type: "checkout" | "portal") => {
    setBusy(true);
    setError("");
    try {
      window.location.assign((await request<{ url: string }>("/api/billing", { type })).url);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  const exportJson = async () => {
    setExporting(true);
    setError("");
    try {
      const data = await request<Record<string, unknown>>("/api/action", { type: "exportAll" });
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "bullpen-export.json";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      setError((err as Error).message);
    }
    setExporting(false);
  };

  const deleteAccount = async () => {
    if (deleteText.trim() !== "DELETE" || deletingAcc) return;
    setDeletingAcc(true);
    setError("");
    try {
      await request<{ ok: boolean }>("/api/action", { type: "deleteAccount", confirm: "DELETE" });
      await import("@netlify/identity").then(({ logout }) => logout()).catch(() => {});
      window.location.assign("/");
    } catch (err) {
      setError((err as Error).message);
      setDeletingAcc(false);
    }
  };

  const logOut = async () => {
    await import("@netlify/identity").then(({ logout }) => logout()).catch(() => {});
    window.location.assign("/");
  };

  const workspaces = state.workspaces ?? [];

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Link href="/app" className="inline-flex items-center gap-1.5 text-sm text-label hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> Back to today
      </Link>
      <h1 className="text-5xl">Account</h1>
      <p className="text-muted">{account.email}</p>
      {error && <p className="bad" role="alert">{error}</p>}

      <motion.section {...enter()} className="card p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 className="text-3xl">{account.pro ? "Pro" : "Free"}</h2>
          <p className="text-sm text-muted">{account.used} of {account.limit} AI actions used this month</p>
        </div>
        <div className="mt-4 h-px bg-line"><motion.div className="h-px bg-ink" initial={{ width: 0 }} animate={{ width: `${Math.min(100, (account.used / account.limit) * 100)}%` }} transition={{ duration: 1 }} /></div>
        <p className="mt-3 text-xs text-muted">{ACTION_WEIGHT_NOTE}</p>
        <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-muted sm:grid-cols-4">
          <span className="rounded border border-line px-2.5 py-1.5">Chat / drafts: <strong className="text-ink">{COSTS.chat}</strong></span>
          <span className="rounded border border-line px-2.5 py-1.5">Buyer search / plan: <strong className="text-ink">{COSTS.find}</strong></span>
          <span className="rounded border border-line px-2.5 py-1.5">Nightshift: <strong className="text-ink">{COSTS.nightshift}</strong></span>
          <span className="rounded border border-line px-2.5 py-1.5">4-dept sprint: <strong className="text-ink">{COSTS.sprint}</strong></span>
        </div>
        {!account.pro && <p className="mt-4 text-muted">Pro gives you {PLANS.pro.actions} AI actions a month for ${PLANS.pro.cents / 100}, plus Daily Nightshift Autopilot, multiple business workspaces, custom domains, and badge-free websites. Cancel any time.</p>}
        <div className="mt-5 flex flex-wrap gap-2">
          {!account.pro && <button className="btn" disabled={busy || !account.paymentsOn} onClick={() => billing("checkout")}>Upgrade to Pro</button>}
          {account.billable && <button className="btn btn-quiet" disabled={busy} onClick={() => billing("portal")}>Manage billing</button>}
        </div>
        {!account.paymentsOn && <p className="mt-3 text-sm text-muted">Payments are not switched on yet.</p>}
      </motion.section>

      {biz && (
        <motion.form {...enter(1)} onSubmit={saveBusiness} className="card space-y-4 p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-2xl">Business manager &amp; currency</h2>
            {savedBiz && <span className="inline-flex items-center gap-1 text-sm text-accent"><Check className="h-4 w-4" /> Saved</span>}
          </div>
          <label className="label">Business name
            <input required maxLength={80} className="field mt-1.5" value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <label className="label">One-line pitch
            <input maxLength={240} className="field mt-1.5" value={pitch} onChange={(e) => setPitch(e.target.value)} placeholder="What you do and who it's for" />
          </label>
          <label className="label">Core offer
            <input maxLength={400} className="field mt-1.5" value={offer} onChange={(e) => setOffer(e.target.value)} placeholder="Your main service, product, or package" />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="label">Location
              <input maxLength={120} className="field mt-1.5" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="City, country, or Online" />
            </label>
            <label className="label">Monthly revenue goal ({currency})
              <input type="number" min={0} step="any" className="field mt-1.5" value={monthlyGoal} onChange={(e) => setMonthlyGoal(e.target.value)} placeholder="5000" />
            </label>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="label">Sender name
              <input maxLength={80} className="field mt-1.5" value={senderName} onChange={(e) => setSenderName(e.target.value)} placeholder={name || "Your name or brand"} />
            </label>
            <label className="label">Reply-To &amp; alert email
              <input type="email" maxLength={200} className="field mt-1.5" value={replyToEmail} onChange={(e) => setReplyToEmail(e.target.value)} placeholder="you@yourdomain.com" />
            </label>
          </div>
          <p className="text-xs text-muted">Used as Reply-To on outbound emails and for instant alerts when someone enquires on your page or accepts a quote.</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="label">Default payment link
              <input type="url" maxLength={300} className="field mt-1.5" value={paymentLink} onChange={(e) => setPaymentLink(e.target.value)} placeholder="https://buy.stripe.com/..." />
            </label>
            <label className="label">Booking link
              <input type="url" maxLength={300} className="field mt-1.5" value={bookingLink} onChange={(e) => setBookingLink(e.target.value)} placeholder="https://cal.com/yourname" />
            </label>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="label">Mode
              <select className="field mt-1.5" value={mode} onChange={(e) => setMode(e.target.value as Mode)}>
                <option value="start">Start a new business</option>
                <option value="scale">Scale an existing business</option>
              </select>
            </label>
            <label className="label">Currency
              <select className="field mt-1.5" value={currency} onChange={(e) => setCurrency(e.target.value)}>
                {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </label>
          </div>
          <div className="pt-1">
            <button className="btn" disabled={savingBiz || !dirty || !name.trim()}>
              {savingBiz ? "Saving…" : savedBiz ? "Saved" : "Save details"}
            </button>
          </div>
        </motion.form>
      )}

      <motion.section {...enter(2)} className="card space-y-4 p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-2xl">Workspaces</h2>
          <button
            className="btn btn-quiet !px-3 !py-1.5 !text-xs"
            disabled={wsBusy}
            onClick={async () => {
              setWsBusy(true);
              if (await act({ type: "newWorkspace" })) router.push("/app");
              setWsBusy(false);
            }}
          >
            <Plus className="h-3.5 w-3.5" /> New business
            {!account.pro && (
              <span className="ml-1 rounded border border-accent/40 px-1.5 py-0.5 text-[10px] font-medium text-accent">Pro</span>
            )}
          </button>
        </div>

        {workspaces.length > 0 && (
          <ul className="border-t border-line">
            {workspaces.map((ws) => (
              <li key={ws.id} className="flex items-center justify-between gap-3 border-b border-line py-3 text-sm">
                <div className="min-w-0">
                  <p className="truncate font-medium">{ws.name || "Untitled business"}</p>
                  <p className="text-xs text-muted">{ws.mode === "start" ? "Starting" : "Scaling"}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {ws.active ? (
                    <span className="text-xs text-accent">Active</span>
                  ) : (
                    <button
                      className="btn btn-quiet !px-3 !py-1.5 !text-xs"
                      disabled={wsBusy}
                      onClick={async () => {
                        setWsBusy(true);
                        await act({ type: "switchWorkspace", id: ws.id });
                        setWsBusy(false);
                      }}
                    >
                      Switch
                    </button>
                  )}
                  {ws.id !== "default" && (
                    <button
                      className="btn btn-quiet !px-2.5 !py-1.5 !text-xs"
                      aria-label={`Delete ${ws.name || "workspace"}`}
                      disabled={wsBusy}
                      onClick={async () => {
                        if (!confirm(`Delete workspace "${ws.name || ws.id}" and release its live website and quotes? This cannot be undone.`)) return;
                        setWsBusy(true);
                        await act({ type: "deleteWorkspace", id: ws.id });
                        setWsBusy(false);
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Delete
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="min-w-0 flex-1">
            <p className="font-medium">Redo plan (keep customers, chats &amp; quotes)</p>
            <p className="mt-0.5 text-sm text-muted">Start fresh with a new goal or angle while keeping your CRM, quotes, chats, and past plan history.</p>
          </div>
          <button
            className="btn btn-quiet shrink-0"
            onClick={() => {
              redo(true);
              router.push("/app");
            }}
          >
            Redo plan
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
          <div className="min-w-0 flex-1">
            <p className="font-medium">Export all workspace data (JSON)</p>
            <p className="mt-0.5 text-sm text-muted">Download your business profile, customers, quotes, website, tasks, and outbox as JSON.</p>
          </div>
          <button className="btn btn-quiet shrink-0" disabled={exporting} onClick={exportJson}>
            <Download className="h-4 w-4" /> {exporting ? "Exporting…" : "Export JSON"}
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
          <div className="min-w-0 flex-1">
            <p className="font-medium">Reset current workspace</p>
            <p className="mt-0.5 text-sm text-muted">Clears this workspace&rsquo;s plan, customers, quotes, chats, files and page. Does not cancel Pro.</p>
          </div>
          <button
            className="btn btn-quiet shrink-0"
            onClick={() => confirm("Reset this workspace (plan, customers, quotes, chats, files and page)? This cannot be undone.") && act({ type: "reset" })}
          >
            Reset workspace
          </button>
        </div>
      </motion.section>

      <motion.section {...enter(3)} className="card space-y-4 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p>Signed in on this device</p>
          <button className="btn btn-quiet" onClick={logOut}>Log out</button>
        </div>

        <div className="border-t border-line pt-4">
          <p className="font-medium">Delete account</p>
          <p className="mt-0.5 text-sm text-muted">
            Permanently deletes all workspaces, hosted pages, quotes, customers, outbox logs, and autopilot schedules. Cancel any active Pro subscription in Manage billing first.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <input
              className="field !w-44"
              aria-label="Type DELETE to confirm account deletion"
              placeholder='Type "DELETE"'
              value={deleteText}
              onChange={(e) => setDeleteText(e.target.value)}
            />
            <button
              className="btn btn-quiet"
              disabled={deleteText.trim() !== "DELETE" || deletingAcc}
              onClick={deleteAccount}
            >
              <Trash2 className="h-4 w-4" /> {deletingAcc ? "Deleting…" : "Delete account"}
            </button>
          </div>
        </div>
      </motion.section>
    </div>
  );
}
