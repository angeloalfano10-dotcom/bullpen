"use client";

import * as React from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { Download, Plus } from "lucide-react";
import { useApp } from "@/components/app";
import { enter, spring } from "@/components/fx";
import { tablistKeyDown } from "@/lib/a11y";
import { csvSafe, money, niceDay, total, totals } from "@/lib/money";
import type { Quote } from "@/lib/state";

type QuoteTab = "all" | "draft" | "sent" | "accepted" | "declined";
const TABS: { id: QuoteTab; label: string }[] = [
  { id: "all", label: "All" },
  { id: "draft", label: "Draft" },
  { id: "sent", label: "Sent" },
  { id: "accepted", label: "Accepted" },
  { id: "declined", label: "Declined" },
];
const TAB_IDS: readonly QuoteTab[] = TABS.map((t) => t.id);

const says = (q: Quote) =>
  q.paidAt ? `Paid ${niceDay(q.paidAt)}` : q.status === "accepted" ? `Accepted ${niceDay(q.answeredAt!)}` : q.status === "declined" ? "Turned down" : q.status === "draft" ? "Not sent yet" : q.openedAt ? `Opened ${niceDay(q.openedAt)}` : "Not opened yet";

export default function Quotes() {
  const { state } = useApp();
  const { waiting } = totals(state);
  const [tab, setTab] = React.useState<QuoteTab>("all");
  const [query, setQuery] = React.useState("");

  const qText = query.trim().toLowerCase();
  const filtered = state.quotes.filter((q) => {
    if (tab !== "all" && q.status !== tab) return false;
    if (qText) {
      const custName = state.customers.find((c) => c.id === q.customerId)?.name ?? "";
      if (!`${q.title} ${custName} ${q.intro}`.toLowerCase().includes(qText)) return false;
    }
    return true;
  });

  const exportCsv = () => {
    const header = ["Title", "Customer", "Status", "Total", "Currency", "Valid Until", "Sent", "Opened", "Answered", "Paid"];
    const rows = state.quotes.map((q) => {
      const cust = state.customers.find((c) => c.id === q.customerId)?.name ?? "";
      return [
        q.title || "Untitled quote",
        cust,
        q.paidAt ? "paid" : q.status,
        total(q),
        q.currency,
        q.validUntil ?? "",
        q.sentAt?.slice(0, 10) ?? "",
        q.openedAt?.slice(0, 10) ?? "",
        q.answeredAt?.slice(0, 10) ?? "",
        q.paidAt?.slice(0, 10) ?? "",
      ]
        .map((v) => csvSafe(String(v ?? "").replace(/\r?\n/g, " ")))
        .join(",");
    });
    const blob = new Blob([[header.map(csvSafe).join(","), ...rows].join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "quotes.csv";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-5xl md:text-6xl">Quotes</h1>
        <div className="flex flex-wrap gap-2">
          {state.quotes.length > 0 && (
            <button className="btn btn-quiet" onClick={exportCsv}><Download className="h-4 w-4" /> Export CSV</button>
          )}
          <Link className="btn btn-accent" href="/app/quotes/new"><Plus className="h-4 w-4" /> New quote</Link>
        </div>
      </div>
      {state.quotes.length === 0 ? (
        <div className="mt-10 max-w-lg">
          <p className="text-xl leading-snug">Describe the job. Elena turns it into a quote your client can accept from their phone.</p>
          <p className="mt-3 text-muted">You&rsquo;ll see when they open it, and we&rsquo;ll bring it back up if they go quiet.</p>
        </div>
      ) : (
        <>
          {waiting > 0 && <p className="mt-3 text-lg text-label">{money(waiting, state.currency)} waiting for a yes.</p>}

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <div className="flex flex-wrap" role="tablist" aria-label="Filter quotes by status">
              {TABS.map((t) => {
                const count = t.id === "all" ? state.quotes.length : state.quotes.filter((q) => q.status === t.id).length;
                const active = tab === t.id;
                return (
                  <button
                    key={t.id}
                    role="tab"
                    tabIndex={active ? 0 : -1}
                    aria-selected={active}
                    onClick={() => setTab(t.id)}
                    onKeyDown={(e) => tablistKeyDown(e, TAB_IDS, tab, setTab)}
                    className={`relative cursor-pointer px-3.5 py-2 text-sm ${active ? "text-ink" : "text-muted hover:text-ink"}`}
                  >
                    {active && <motion.span layoutId="quote-tab" transition={spring} className="absolute inset-x-0 bottom-0 h-px bg-ink" />}
                    {t.label} <span className="text-xs text-muted tabular-nums">{count}</span>
                  </button>
                );
              })}
            </div>
            {state.quotes.length > 2 && (
              <input
                className="field ml-auto !w-full sm:!w-56"
                aria-label="Search quotes"
                placeholder="Search quotes…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            )}
          </div>

          <ul className="border-t border-line">
            {filtered.map((q, i) => (
              <motion.li key={q.id} {...enter(Math.min(i, 10))} className="border-b border-line">
                <Link href={`/app/quotes/${q.id}`} className="grid grid-cols-[1fr_auto] items-center gap-6 py-4 transition-[padding] duration-300 hover:pl-2">
                  <span className="min-w-0">
                    <span className="block truncate text-lg">{q.title || "Untitled quote"}</span>
                    <span className="block truncate text-sm text-muted">
                      {state.customers.find((c) => c.id === q.customerId)?.name ?? (q.status === "draft" ? "Starter draft — pick a customer" : "")}
                    </span>
                  </span>
                  <span className="text-right">
                    <span className="block tabular-nums">{money(total(q), q.currency)}</span>
                    <span className={`block text-sm ${q.status === "accepted" || q.paidAt ? "text-accent" : "text-muted"}`}>{says(q)}</span>
                  </span>
                </Link>
              </motion.li>
            ))}
          </ul>

          {filtered.length === 0 && (
            <p className="py-8 text-sm text-muted">No quotes match that filter.</p>
          )}
        </>
      )}
    </>
  );
}
