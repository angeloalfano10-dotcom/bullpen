"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { ArrowLeft, Check, Plus } from "lucide-react";
import { request, useApp } from "@/components/app";
import { enter } from "@/components/fx";
import { CURRENCIES } from "@/lib/money";
import { PLANS } from "@/lib/plans";
import type { Mode } from "@/lib/state";
import type { View } from "@/lib/view";

export default function AccountPage() {
  const { state, setState, act, redo } = useApp();
  const router = useRouter();
  const { account } = state;
  const biz = state.business;
  const [busy, setBusy] = React.useState(false);
  const [wsBusy, setWsBusy] = React.useState(false);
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

  const parsedGoal = monthlyGoal.trim() ? Number(monthlyGoal) : undefined;
  const dirty =
    name !== (biz?.name ?? "") ||
    pitch !== (biz?.pitch ?? "") ||
    offer !== (biz?.offer ?? "") ||
    location !== (biz?.location ?? "") ||
    senderName !== (biz?.senderName ?? "") ||
    replyToEmail !== (biz?.replyToEmail ?? biz?.ownerEmail ?? "") ||
    paymentLink !== (biz?.paymentLink ?? "") ||
    bookingLink !== (biz?.bookingLink ?? "") ||
    (parsedGoal ?? 0) !== (biz?.monthlyGoal ?? 0) ||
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
        {!account.pro && <p className="mt-4 text-muted">Pro gives you {PLANS.pro.actions} AI actions a month for ${PLANS.pro.cents / 100}. Cancel any time.</p>}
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
              </li>
            ))}
          </ul>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="min-w-0 flex-1">
            <p className="font-medium">Redo plan (keep customers &amp; quotes)</p>
            <p className="mt-0.5 text-sm text-muted">Start fresh with a new goal or business angle without losing your CRM or sent quotes.</p>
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
            <p className="font-medium">Delete workspace</p>
            <p className="mt-0.5 text-sm text-muted">Permanently deletes your plan, customers, quotes, chats, files and page. Does not cancel Pro.</p>
          </div>
          <button
            className="btn btn-quiet shrink-0"
            onClick={() => confirm("Delete your entire workspace (plan, customers, quotes, chats, files and page)? This cannot be undone. A paid plan is not cancelled by this.") && act({ type: "reset" })}
          >
            Delete workspace
          </button>
        </div>
      </motion.section>

      <motion.section {...enter(3)} className="card flex flex-wrap items-center justify-between gap-3 p-6">
        <p>Signed in on this device</p>
        <button className="btn btn-quiet" onClick={logOut}>Log out</button>
      </motion.section>
    </div>
  );
}
