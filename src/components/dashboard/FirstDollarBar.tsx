"use client";

import * as React from "react";
import { Check } from "lucide-react";
import { cx } from "@/components/ui/cx";
import type { FirstDollarMilestone } from "@/types/polsia";

const FALLBACK_MILESTONES: Array<{ step: 1 | 2 | 3 | 4 | 5; title: string; status: "completed" | "current" | "upcoming" }> = [
  { step: 1, title: "Go Live", status: "completed" },
  { step: 2, title: "Get In Front of People", status: "completed" },
  { step: 3, title: "First Conversation", status: "current" },
  { step: 4, title: "First Real Dollar", status: "upcoming" },
  { step: 5, title: "Autopilot & Scale", status: "upcoming" },
];

export interface FirstDollarBarProps {
  milestones: FirstDollarMilestone[];
}

export function FirstDollarBar({ milestones }: FirstDollarBarProps) {
  const items =
    milestones.length > 0
      ? [...milestones].sort((a, b) => a.step - b.step)
      : FALLBACK_MILESTONES;

  const completedCount = items.filter((m) => m.status === "completed").length;
  const pct = items.length > 0 ? Math.round((completedCount / items.length) * 100) : 0;

  return (
    <section
      aria-label="First-Dollar Milestones"
      className="surface-card rounded-2xl px-4 py-4 sm:px-5"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold tracking-tight text-slate-900">
            First-Dollar Path
          </span>
          <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200/80 tabular-nums">
            {completedCount} of {items.length} done
          </span>
        </div>
        <span className="text-xs text-slate-500 tabular-nums">
          {pct}% to steady revenue
        </span>
      </div>

      {/* Continuous milestone progress bar */}
      <div className="mb-3.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
        <div
          className="meter h-full rounded-full"
          style={{ width: `${Math.max(8, pct)}%` }}
        />
      </div>

      <ol className="grid grid-cols-1 gap-2 sm:grid-cols-5">
        {items.map((step) => {
          const isDone = step.status === "completed";
          const isCurrent = step.status === "current";
          return (
            <li
              key={step.step}
              className={cx(
                "flex items-center gap-2.5 rounded-xl border px-3 py-2 transition-all",
                isDone
                  ? "border-emerald-200/80 bg-emerald-50/55 text-emerald-950"
                  : isCurrent
                    ? "border-slate-900/20 bg-white text-slate-900 shadow-[0_1px_3px_rgba(15,23,42,0.06)] ring-1 ring-slate-900/10"
                    : "border-[#E6E4E0] bg-[#FAFAF9] text-slate-500"
              )}
            >
              <span
                className={cx(
                  "flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold tabular-nums",
                  isDone
                    ? "bg-emerald-500 text-white"
                    : isCurrent
                      ? "bg-slate-900 text-white"
                      : "border border-slate-300 bg-white text-slate-500"
                )}
              >
                {isDone ? <Check className="h-3 w-3" strokeWidth={2.5} /> : step.step}
              </span>
              <span className="truncate text-xs font-medium">{step.title}</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
