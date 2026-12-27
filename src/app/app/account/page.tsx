"use client";

import * as React from "react";
import { motion } from "motion/react";
import { request, useApp } from "@/components/app";
import { enter } from "@/components/fx";
import { PLANS } from "@/lib/plans";
import type { View } from "@/lib/view";

export default function AccountPage() {
  const { state, setState, act } = useApp();
  const { account } = state;
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState("");

  // Coming back from Stripe: ask for the new plan straight away.
  React.useEffect(() => {
    if (window.location.search.includes("upgraded")) void request<View>("/api/state?fresh=1").then(setState).catch(() => {});
  }, [setState]);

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

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <a href="/app" className="text-sm text-muted underline underline-offset-4">Back to today</a>
      <h1 className="text-5xl">Account</h1>
      <p className="text-muted">{account.email}</p>
      {error && <p className="bad">{error}</p>}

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

      <motion.section {...enter(2)} className="card flex flex-wrap items-center justify-between gap-3 p-6">
        <p>Signed in on this device</p>
        <button className="btn btn-quiet" onClick={logOut}>Log out</button>
      </motion.section>

      <button className="cursor-pointer pt-6 text-sm text-muted underline"
        onClick={() => confirm("Delete your plan, customers, quotes, chats, files and page? This cannot be undone. A paid plan is not cancelled by this.") && act({ type: "reset" })}>
        Delete my work
      </button>
    </div>
  );
}
