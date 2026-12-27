"use client";

import * as React from "react";
import {
  Check,
  X,
  Pencil,
  ChevronDown,
  ChevronUp,
  Zap,
  AlertTriangle,
  DollarSign,
} from "lucide-react";
import { Badge, Button, Textarea } from "@/components/ui";
import { cx } from "@/components/ui/cx";
import { formatCurrency } from "@/lib/utils";
import type { ApprovalCard } from "@/types/polsia";

export interface InlineApprovalCardProps {
  card: ApprovalCard;
  busy?: boolean;
  onApprove: (card: ApprovalCard, note?: string) => void | Promise<void>;
  onReject: (card: ApprovalCard, note?: string) => void | Promise<void>;
}

const TYPE_LABELS: Record<ApprovalCard["type"], string> = {
  deploy: "Website Update",
  ad_campaign: "Ad Test",
  email_reply: "Inbox Reply",
  site_change: "Page Edit",
  budget: "Budget",
  task: "Task",
  nightshift: "Scheduled Shift",
  infra: "Operations",
  outreach: "Outreach",
  research: "Local Research",
};

export function InlineApprovalCard({
  card,
  busy = false,
  onApprove,
  onReject,
}: InlineApprovalCardProps) {
  const [editing, setEditing] = React.useState(false);
  const [note, setNote] = React.useState(card.userNote ?? "");
  const [showDiff, setShowDiff] = React.useState(false);

  const isPending = card.status === "pending";
  const isApproved = card.status === "approved" || card.status === "edited";
  const isRejected = card.status === "rejected";

  const handleConfirmEdit = async () => {
    await onApprove(card, note.trim() || undefined);
    setEditing(false);
  };

  return (
    <div
      className={cx(
        "mt-2.5 overflow-hidden rounded-xl border bg-white text-zinc-950 transition-colors dark:bg-zinc-950 dark:text-zinc-50",
        isPending
          ? "border-zinc-200 border-l-[3px] border-l-orange-500 dark:border-zinc-800 dark:border-l-orange-500"
          : isApproved
          ? "border-emerald-200/80 bg-emerald-50/30 dark:border-emerald-900/60 dark:bg-emerald-950/20"
          : "border-zinc-200 bg-zinc-50/70 opacity-85 dark:border-zinc-800 dark:bg-zinc-900/40"
      )}
    >
      <div className="p-3.5">
        {/* Header badges */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant="outline" className="font-mono uppercase text-[10px]">
              {TYPE_LABELS[card.type] ?? card.type}
            </Badge>
            <Badge
              variant={
                card.riskLevel === "high"
                  ? "danger"
                  : card.riskLevel === "medium"
                  ? "warning"
                  : "neutral"
              }
            >
              {card.riskLevel === "high" && (
                <AlertTriangle className="h-3 w-3" />
              )}
              {card.riskLevel} risk
            </Badge>
          </div>

          {isPending ? (
            <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold text-orange-600 uppercase dark:text-orange-400">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-orange-500" />
              Needs approval
            </span>
          ) : isApproved ? (
            <Badge variant="success" dot>
              {card.status === "edited" ? "Approved with edits" : "Approved"}
            </Badge>
          ) : (
            <Badge variant="neutral">Skipped</Badge>
          )}
        </div>

        {/* Title & summary */}
        <h4 className="mt-2 text-sm font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
          {card.title}
        </h4>
        <p className="mt-1 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
          {card.summary}
        </p>

        {/* Proposed action */}
        <div className="mt-2.5 rounded-lg border border-zinc-200/80 bg-zinc-50/80 px-3 py-2 dark:border-zinc-800 dark:bg-zinc-900/60">
          <p className="font-mono text-[10px] font-semibold tracking-wider text-zinc-400 uppercase">
            Proposed action
          </p>
          <p className="mt-0.5 text-xs text-zinc-800 dark:text-zinc-200">
            {card.proposedAction}
          </p>
        </div>

        {/* Metrics strip */}
        <div className="mt-2.5 flex flex-wrap items-center gap-3 font-mono text-[11px] text-zinc-500 tabular-nums dark:text-zinc-400">
          <span className="inline-flex items-center gap-1">
            <Zap className="h-3 w-3 text-orange-500" />
            {card.estimatedCreditCost}{" "}
            {card.estimatedCreditCost === 1 ? "credit" : "credits"}
          </span>
          {typeof card.estimatedSpendUsd === "number" &&
            card.estimatedSpendUsd > 0 && (
              <span className="inline-flex items-center gap-0.5">
                <DollarSign className="h-3 w-3" />
                {formatCurrency(card.estimatedSpendUsd, { decimals: 0 })} est. spend
              </span>
            )}
          <span className="text-zinc-400">·</span>
          <span>{card.impactLabel}</span>
        </div>

        {/* Optional diff preview */}
        {card.diffPreview && (
          <div className="mt-2.5">
            <button
              type="button"
              onClick={() => setShowDiff((v) => !v)}
              className="inline-flex items-center gap-1 font-mono text-[11px] font-medium text-zinc-600 hover:text-zinc-950 cursor-pointer dark:text-zinc-400 dark:hover:text-zinc-100"
            >
              {showDiff ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
              {showDiff ? "Hide preview diff" : "View preview diff"}
            </button>
            {showDiff && (
              <pre className="mt-1.5 overflow-x-auto rounded-lg border border-zinc-800 bg-zinc-950 p-3 font-mono text-[11px] leading-relaxed text-zinc-200">
                {card.diffPreview}
              </pre>
            )}
          </div>
        )}

        {/* User note if resolved with edits */}
        {!isPending && card.userNote && (
          <p className="mt-2.5 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-[11px] text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
            <span className="font-semibold text-zinc-800 dark:text-zinc-100">
              Note:
            </span>{" "}
            {card.userNote}
          </p>
        )}

        {/* Inline adjust editor */}
        {isPending && editing && (
          <div className="mt-3 space-y-2 border-t border-zinc-100 pt-3 dark:border-zinc-800">
            <Textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Adjust constraints, copy, or budget before approving..."
              className="text-xs"
            />
            <div className="flex items-center gap-2">
              <Button
                size="xs"
                variant="primary"
                loading={busy}
                leftIcon={<Check className="h-3 w-3" />}
                onClick={handleConfirmEdit}
              >
                Approve with note
              </Button>
              <Button
                size="xs"
                variant="ghost"
                disabled={busy}
                onClick={() => setEditing(false)}
              >
                Cancel
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Action footer */}
      {isPending && !editing && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-100 bg-zinc-50/60 px-3.5 py-2.5 dark:border-zinc-800/80 dark:bg-zinc-900/40">
          <div className="flex items-center gap-2">
            <Button
              size="xs"
              variant="primary"
              loading={busy}
              leftIcon={<Check className="h-3 w-3" />}
              onClick={() => onApprove(card)}
            >
              Yes, do it
            </Button>
            <Button
              size="xs"
              variant="outline"
              disabled={busy}
              leftIcon={<Pencil className="h-3 w-3" />}
              onClick={() => setEditing(true)}
            >
              Adjust
            </Button>
          </div>
          <Button
            size="xs"
            variant="ghost"
            disabled={busy}
            leftIcon={<X className="h-3 w-3" />}
            onClick={() => onReject(card)}
          >
            Skip
          </Button>
        </div>
      )}

      {isRejected && (
        <div className="border-t border-zinc-200/70 px-3.5 py-2 font-mono text-[10px] text-zinc-500 dark:border-zinc-800">
          Archived without deducting credits.
        </div>
      )}
    </div>
  );
}
