"use client";

import * as React from "react";
import { ChevronDown, ChevronUp, Lightbulb, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui";
import type { PivotCard } from "@/types/polsia";

export interface HonestPivotCardProps {
  pivot: PivotCard | null;
  busy?: boolean;
  onAccept: (pivot: PivotCard) => void;
  onDismiss: (pivot: PivotCard) => void;
}

export function HonestPivotCard({
  pivot,
  busy = false,
  onAccept,
  onDismiss,
}: HonestPivotCardProps) {
  const [expanded, setExpanded] = React.useState(true);

  if (!pivot || pivot.status !== "suggested") {
    return null;
  }

  return (
    <section
      aria-label="Honest Pivot Suggestion"
      className="rounded-xl border border-amber-200/90 bg-amber-50/50 p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
            <Lightbulb className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-amber-950">
                Honest Pivot from Elena &amp; John
              </span>
              <span className="rounded-full bg-white/90 px-2 py-0.5 text-[11px] font-medium text-amber-800 ring-1 ring-amber-200/80 tabular-nums">
                Est. {pivot.estimatedDaysToFirstDollar} days to first dollar
              </span>
            </div>
            <h3 className="mt-1 text-sm font-semibold text-slate-900">
              {pivot.title}
            </h3>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="rounded-lg p-1.5 text-amber-800 hover:bg-amber-100/70 cursor-pointer"
          aria-label={expanded ? "Collapse suggestion" : "Expand suggestion"}
        >
          {expanded ? (
            <ChevronUp className="h-4 w-4" />
          ) : (
            <ChevronDown className="h-4 w-4" />
          )}
        </button>
      </div>

      {expanded && (
        <div className="mt-3 space-y-3 pl-11">
          <p className="text-xs leading-relaxed text-slate-700">
            {pivot.reason}
          </p>
          <div className="rounded-lg border border-amber-200/80 bg-white px-3.5 py-2.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              Suggested offer tweak
            </p>
            <p className="mt-1 text-sm font-medium text-slate-900">
              {pivot.suggestedOffer}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="primary"
              size="sm"
              loading={busy}
              leftIcon={<Sparkles className="h-3.5 w-3.5" />}
              onClick={() => onAccept(pivot)}
            >
              Try this offer tweak
            </Button>
            <Button
              variant="ghost"
              size="sm"
              disabled={busy}
              leftIcon={<X className="h-3.5 w-3.5" />}
              onClick={() => onDismiss(pivot)}
            >
              Keep current offer
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
