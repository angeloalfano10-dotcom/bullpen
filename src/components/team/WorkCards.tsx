"use client";

import * as React from "react";
import { AlertCircle, Check, ChevronDown, Copy, Loader2 } from "lucide-react";
import { Button } from "@/components/ui";
import { Markdown } from "@/components/ui/Markdown";
import { cx } from "@/components/ui/cx";
import { formatRelativeTime } from "@/lib/utils";
import type { ApprovalCard, Task } from "@/types/polsia";

export function ProposalCard({
  card,
  busy,
  onDecide,
}: {
  card: ApprovalCard;
  busy: boolean;
  onDecide: (card: ApprovalCard, action: "approve" | "skip") => void;
}) {
  return (
    <div className="message-in w-full max-w-xl rounded-lg border border-[#D3D0CA] bg-white p-4">
      <p className="text-xs text-amber-700">Awaiting your approval</p>
      <h4 className="font-display mt-1 text-lg text-slate-900">{card.title}</h4>
      <p className="mt-1 text-sm text-slate-700">{card.what || card.summary}</p>
      {(card.why || card.rationale) && (
        <p className="mt-1 text-xs text-slate-500">{card.why || card.rationale}</p>
      )}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-slate-500">
          {card.estimatedCreditCost} {card.estimatedCreditCost === 1 ? "credit" : "credits"} · you get a draft to review
        </span>
        <div className="flex gap-2">
          <Button variant="ghost" size="xs" disabled={busy} onClick={() => onDecide(card, "skip")}>
            Skip
          </Button>
          <Button variant="primary" size="xs" loading={busy} onClick={() => onDecide(card, "approve")}>
            Approve
          </Button>
        </div>
      </div>
    </div>
  );
}

export function TaskResultCard({
  task,
  busy,
  onRetry,
}: {
  task: Task;
  busy: boolean;
  onRetry: (task: Task) => void;
}) {
  const [open, setOpen] = React.useState(false);
  const [copied, setCopied] = React.useState(false);
  const running = task.status === "running" || task.status === "queued";
  const failed = task.status === "failed" || task.status === "cancelled";

  const copy = async () => {
    await navigator.clipboard.writeText(task.result ?? "");
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className={cx("w-full max-w-xl rounded-lg border border-[#E6E4E0] bg-white", running && "working")}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        disabled={!task.result}
        aria-expanded={open}
        className="flex w-full items-center gap-3 p-3.5 text-left enabled:cursor-pointer"
      >
        {running ? (
          <Loader2 className="h-4 w-4 shrink-0 animate-spin text-amber-600" />
        ) : failed ? (
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
        ) : (
          <Check className="h-4 w-4 shrink-0 text-emerald-600" />
        )}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium text-slate-900">{task.title}</span>
          <span className={cx("block text-xs", failed ? "text-rose-700" : "text-slate-500")}>
            {running
              ? "Working on it. This can take a minute or two."
              : failed
                ? `${task.summary || "Did not finish."}${task.refunded ? " Credits refunded." : ""}`
                : `Ready for review · ${formatRelativeTime(task.completedAt ?? task.createdAt)}`}
          </span>
        </span>
        {task.result && (
          <ChevronDown className={cx("h-4 w-4 shrink-0 text-slate-400 transition-transform", open && "rotate-180")} />
        )}
      </button>

      {failed && (
        <div className="border-t border-[#F0EEEA] px-3.5 py-2.5">
          <Button variant="outline" size="xs" loading={busy} onClick={() => onRetry(task)}>
            Retry
          </Button>
        </div>
      )}

      {open && task.result && (
        <div className="unfold border-t border-[#F0EEEA] p-4">
          <div className="text-sm leading-relaxed text-slate-800">
            <Markdown text={task.result} />
          </div>
          <Button
            variant="outline"
            size="xs"
            className="mt-4"
            leftIcon={copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
            onClick={() => void copy()}
          >
            {copied ? "Copied" : "Copy"}
          </Button>
        </div>
      )}
    </div>
  );
}
