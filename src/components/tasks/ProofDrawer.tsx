"use client";

import { Markdown } from "@/components/ui/Markdown";
import * as React from "react";
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { Button, Drawer } from "@/components/ui";
import { cx } from "@/components/ui/cx";
import { formatRelativeTime } from "@/lib/utils";
import type { Agent, Task } from "@/types/polsia";

export interface ProofDrawerProps {
  task: Task | null;
  agent?: Agent;
  busy?: boolean;
  onClose: () => void;
  onRetry: (task: Task) => void;
  onCancel: (task: Task) => void;
}

export function ProofDrawer({
  task,
  agent,
  busy = false,
  onClose,
  onRetry,
  onCancel,
}: ProofDrawerProps) {
  const isRefunded = Boolean(task?.refunded);
  const isRunning = task?.status === "running" || task?.status === "queued";
  const isVerified = !isRefunded && task?.status === "completed";

  return (
    <Drawer
      open={Boolean(task)}
      onClose={onClose}
      size="md"
      title={task?.title ?? "Proof of work"}
      description={
        task
          ? `${agent ? agent.name : "Your team"} · ${formatRelativeTime(
              task.completedAt || task.updatedAt
            )}`
          : undefined
      }
      footer={
        task ? (
          <div className="flex w-full items-center justify-between gap-2">
            <div>
              {isRunning && (
                <Button
                  variant="outline"
                  size="sm"
                  loading={busy}
                  leftIcon={<XCircle className="h-3.5 w-3.5 text-rose-600" />}
                  onClick={() => onCancel(task)}
                >
                  Stop &amp; auto-refund
                </Button>
              )}
              {(isRefunded || task.status === "failed") && (
                <Button
                  variant="primary"
                  size="sm"
                  loading={busy}
                  leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
                  onClick={() => onRetry(task)}
                >
                  Run again
                </Button>
              )}
            </div>
            <Button variant="ghost" size="sm" onClick={onClose}>
              Close
            </Button>
          </div>
        ) : undefined
      }
    >
      {task && (
        <div className="space-y-5">
          {/* Status + Credit summary */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E6E4E0] bg-[#FAFAF9] p-3.5">
            <div className="flex items-center gap-2">
              {isRefunded ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700">
                  <RotateCcw className="h-3.5 w-3.5" />
                  Refunded
                </span>
              ) : isVerified ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Done ✓
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800">
                  <Clock className="h-3.5 w-3.5" />
                  Running
                </span>
              )}
            </div>

            <span className="text-xs font-medium text-slate-600 tabular-nums">
              {isRefunded
                ? `+${task.refundAmount ?? task.creditCost} credits returned`
                : `${task.creditCost} ${task.creditCost === 1 ? "credit" : "credits"}`}
            </span>
          </div>

          {/* 100% Auto-Refund callout */}
          {isRefunded && (
            <div className="rounded-xl border border-rose-200/80 bg-rose-50/70 p-4">
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                <div>
                  <p className="text-xs font-semibold text-rose-900">
                    100% Auto-Refund Guarantee Applied
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-rose-800">
                    {task.verificationNote ||
                      "This task did not pass our quality check, so every credit was automatically returned to your balance."}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Verification check note */}
          {!isRefunded && task.verificationNote && (
            <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/60 p-4">
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <div>
                  <p className="text-xs font-semibold text-emerald-900">
                    Quality check passed
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-emerald-800">
                    {task.verificationNote}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Summary */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              What happened
            </h3>
            <div className="mt-1.5 text-sm leading-relaxed text-slate-700">
              {task.result ? <Markdown text={task.result} /> : task.summary || task.description}
            </div>
            {task.resultUrl && (
              <a
                href={task.resultUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-slate-900 underline decoration-slate-300 underline-offset-4 hover:decoration-slate-900"
              >
                Open result
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>

          {/* Step-by-step proof log */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              Step-by-step proof
            </h3>
            {task.logs.length === 0 ? (
              <p className="mt-2 text-xs text-slate-500">
                No detailed steps recorded yet.
              </p>
            ) : (
              <ol className="mt-2.5 space-y-2">
                {task.logs.map((entry) => (
                  <li
                    key={entry.id}
                    className="flex items-start gap-2.5 rounded-lg border border-[#E6E4E0] bg-white px-3 py-2.5"
                  >
                    <span
                      className={cx(
                        "mt-1.5 h-2 w-2 shrink-0 rounded-full",
                        entry.level === "success"
                          ? "bg-emerald-500"
                          : entry.level === "error"
                            ? "bg-rose-500"
                            : entry.level === "warn"
                              ? "bg-amber-500"
                              : "bg-slate-400"
                      )}
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs leading-relaxed text-slate-800">
                        {entry.message}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-400 tabular-nums">
                        {formatRelativeTime(entry.timestamp)}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>
      )}
    </Drawer>
  );
}
