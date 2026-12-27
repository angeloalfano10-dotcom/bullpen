"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { Plus } from "lucide-react";
import { useApp } from "@/components/app";
import { enter } from "@/components/fx";
import { money, niceDay, total, totals } from "@/lib/money";
import type { Quote } from "@/lib/state";

const says = (q: Quote) =>
  q.paidAt ? `Paid ${niceDay(q.paidAt)}` : q.status === "accepted" ? `Accepted ${niceDay(q.answeredAt!)}` : q.status === "declined" ? "Turned down" : q.status === "draft" ? "Not sent yet" : q.openedAt ? `Opened ${niceDay(q.openedAt)}` : "Not opened yet";

export default function Quotes() {
  const { state } = useApp();
  const { waiting } = totals(state);
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-5xl md:text-6xl">Quotes</h1>
        <Link className="btn btn-accent" href="/app/quotes/new"><Plus className="h-4 w-4" /> New quote</Link>
      </div>
      {state.quotes.length === 0 ? (
        <div className="mt-10 max-w-lg">
          <p className="text-xl leading-snug">Describe the job. Elena turns it into a quote your client can accept from their phone.</p>
          <p className="mt-3 text-muted">You&rsquo;ll see when they open it, and we&rsquo;ll bring it back up if they go quiet.</p>
        </div>
      ) : (
        <>
          {waiting > 0 && <p className="mt-3 text-lg text-label">{money(waiting, state.currency)} waiting for a yes.</p>}
          <ul className="mt-8 border-t border-line">
            {state.quotes.map((q, i) => (
              <motion.li key={q.id} {...enter(Math.min(i, 10))} className="border-b border-line">
                <Link href={`/app/quotes/${q.id}`} className="grid grid-cols-[1fr_auto] items-center gap-6 py-4 transition-[padding] duration-300 hover:pl-2">
                  <span className="min-w-0"><span className="block truncate text-lg">{q.title || "Untitled quote"}</span><span className="block truncate text-sm text-muted">{state.customers.find((c) => c.id === q.customerId)?.name ?? (q.status === "draft" ? "Starter draft — pick a customer" : "")}</span></span>
                  <span className="text-right"><span className="block tabular-nums">{money(total(q), q.currency)}</span><span className={`block text-sm ${q.status === "accepted" ? "text-accent" : "text-muted"}`}>{says(q)}</span></span>
                </Link>
              </motion.li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
