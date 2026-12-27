"use client";

import { Markdown } from "@/components/ui/Markdown";
import * as React from "react";
import {
  Check,
  Clock,
  Copy,
  ExternalLink,
  RotateCcw,
  Terminal,
  XCircle,
  Zap,
} from "lucide-react";
import type { Agent, Task } from "@/types/polsia";
import { Badge, Button, Drawer, cx } from "@/components/ui";
import { formatDateTime } from "@/lib/utils";
import {
  TASK_CATEGORY_LABELS,
  TASK_PRIORITY_META,
  TASK_STATUS_META,
  extractDiffLines,
} from "./types";

export interface TaskDetailDrawerProps {
  task: Task | null;
  agent?: Agent;
  retrying: boolean;
  cancelling: boolean;
  onClose: () => void;
  onRetry: (task: Task) => Promise<void>;
  onCancel: (task: Task) => Promise<void>;
}

const LOG_LEVEL_CLASS: Record<string, string> = {
  info: "text-zinc-300",
  success: "text-emerald-400",
  warn: "text-amber-300",
  error: "text-rose-400",
};

export function TaskDetailDrawer({
  task,
  agent,
  retrying,
  cancelling,
  onClose,
  onRetry,
  onCancel,
}: TaskDetailDrawerProps) {
  const [copied, setCopied] = React.useState(false);

  React.useEffect(() => {
    setCopied(false);
  }, [task?.id]);

  const handleCopyDiff = async () => {
    if (!task?.diffPreview) return;
    try {
      await navigator.clipboard.writeText(task.diffPreview);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable in some environments
    }
  };

  const statusMeta = task
    ? TASK_STATUS_META[task.status] ?? TASK_STATUS_META.queued
    : TASK_STATUS_META.queued;
  const priorityMeta = task
    ? TASK_PRIORITY_META[task.priority] ?? TASK_PRIORITY_META.medium
    : TASK_PRIORITY_META.medium;

  const canRetry = task && (task.status === "failed" || task.status === "cancelled");
  const canCancel = task && (task.status === "queued" || task.status === "running");

  return (
    <Drawer
      open={Boolean(task)}
      onClose={onClose}
      size="lg"
      title={task?.title ?? "Task details"}
      description={
        task
          ? `${TASK_CATEGORY_LABELS[task.category] ?? task.category} · ${
              agent?.name ?? "Autonomous Agent"
            } · ID ${task.id}`
          : undefined
      }
      footer={
        task ? (
          <div className="flex w-full items-center justify-between gap-2">
            <div className="font-mono text-xs text-zinc-500 tabular-nums">
              Cost:{" "}
              <span className="font-semibold text-zinc-950 dark:text-zinc-50">
                {task.creditCost} credits
              </span>
            </div>
            <div className="flex items-center gap-2">
              {canCancel && (
                <Button
                  variant="outline"
                  size="sm"
                  loading={cancelling}
                  leftIcon={<XCircle className="h-3.5 w-3.5" />}
                  onClick={() => onCancel(task)}
                >
                  Cancel
                </Button>
              )}
              {canRetry && (
                <Button
                  variant="live"
                  size="sm"
                  loading={retrying}
                  leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                  onClick={() => onRetry(task)}
                >
                  Retry ({task.creditCost} cr)
                </Button>
              )}
              <Button variant="secondary" size="sm" onClick={onClose}>
                Close
              </Button>
            </div>
          </div>
        ) : undefined
      }
    >
      {task && (
        <div className="space-y-6">
          {/* Status & metadata grid */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-lg border border-zinc-200/80 bg-zinc-50/80 p-3 dark:border-zinc-800 dark:bg-zinc-900/50">
              <p className="text-[10px] font-semibold tracking-wider text-zinc-500 uppercase">
                Status
              </p>
              <div className="mt-1.5">
                <Badge variant={statusMeta.variant} dot pulse={statusMeta.pulse}>
                  {statusMeta.label}
                </Badge>
              </div>
            </div>

            <div className="rounded-lg border border-zinc-200/80 bg-zinc-50/80 p-3 dark:border-zinc-800 dark:bg-zinc-900/50">
              <p className="text-[10px] font-semibold tracking-wider text-zinc-500 uppercase">
                Credit Cost
              </p>
              <p className="mt-1.5 inline-flex items-center gap-1 font-mono text-sm font-semibold text-zinc-950 tabular-nums dark:text-zinc-50">
                <Zap className="h-3.5 w-3.5 text-[#F97316]" />
                {task.creditCost}
              </p>
            </div>

            <div className="rounded-lg border border-zinc-200/80 bg-zinc-50/80 p-3 dark:border-zinc-800 dark:bg-zinc-900/50">
              <p className="text-[10px] font-semibold tracking-wider text-zinc-500 uppercase">
                Priority
              </p>
              <p className={cx("mt-1.5 text-sm", priorityMeta.className)}>
                {priorityMeta.label}
              </p>
            </div>

            <div className="rounded-lg border border-zinc-200/80 bg-zinc-50/80 p-3 dark:border-zinc-800 dark:bg-zinc-900/50">
              <p className="text-[10px] font-semibold tracking-wider text-zinc-500 uppercase">
                Progress
              </p>
              <p className="mt-1.5 font-mono text-sm font-semibold text-zinc-950 tabular-nums dark:text-zinc-50">
                {task.progress}%
              </p>
            </div>
          </div>

          {/* Description & Summary */}
          <div className="space-y-2">
            <h3 className="text-xs font-semibold tracking-wider text-zinc-500 uppercase">
              Brief & Outcome
            </h3>
            <p className="text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
              {task.description}
            </p>
            {task.result && (
              <div className="rounded-lg border border-zinc-200 p-4 text-sm leading-relaxed">
                <Markdown text={task.result} />
              </div>
            )}
            {task.summary && (
              <div className="rounded-lg border border-emerald-200/80 bg-emerald-50/60 px-3.5 py-2.5 text-xs text-emerald-900 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-200">
                <span className="font-semibold">Result:</span> {task.summary}
              </div>
            )}
            {task.resultUrl && (
              <a
                href={task.resultUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#E65100] hover:underline dark:text-[#F97316]"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Open output artifact
              </a>
            )}
          </div>

          {/* Timestamps */}
          <div className="flex flex-wrap items-center gap-4 border-y border-zinc-100 py-2.5 font-mono text-[11px] text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5" />
              Created {formatDateTime(task.createdAt)}
            </span>
            {task.startedAt && <span>Started {formatDateTime(task.startedAt)}</span>}
            {task.completedAt && (
              <span>Finished {formatDateTime(task.completedAt)}</span>
            )}
          </div>

          {/* Execution Logs */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider text-zinc-500 uppercase">
                <Terminal className="h-3.5 w-3.5" />
                Execution Logs
              </h3>
              <span className="font-mono text-[11px] text-zinc-400 tabular-nums">
                {task.logs.length} entries
              </span>
            </div>

            <div className="max-h-64 overflow-y-auto rounded-xl border border-zinc-800 bg-[#0A0A0A] p-3.5 font-mono text-[11px] leading-relaxed">
              {task.logs.length === 0 ? (
                <p className="text-zinc-500">
                  Waiting for worker output...
                </p>
              ) : (
                <ul className="space-y-1.5">
                  {task.logs.map((entry) => (
                    <li key={entry.id} className="flex items-start gap-2.5">
                      <span className="shrink-0 text-zinc-600 tabular-nums">
                        {new Date(entry.timestamp).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                          second: "2-digit",
                        })}
                      </span>
                      <span
                        className={cx(
                          "shrink-0 uppercase font-semibold w-12 text-[10px]",
                          LOG_LEVEL_CLASS[entry.level] ?? "text-zinc-400"
                        )}
                      >
                        {entry.level}
                      </span>
                      <span className="min-w-0 flex-1 text-zinc-200 break-words">
                        {entry.message}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* Code / Change Diff */}
          {task.diffPreview && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold tracking-wider text-zinc-500 uppercase">
                  Diff Preview
                </h3>
                <Button
                  variant="ghost"
                  size="xs"
                  leftIcon={
                    copied ? (
                      <Check className="h-3 w-3 text-emerald-600" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )
                  }
                  onClick={handleCopyDiff}
                >
                  {copied ? "Copied" : "Copy diff"}
                </Button>
              </div>
              <pre className="max-h-64 overflow-auto rounded-xl border border-zinc-800 bg-[#0A0A0A] p-3.5 font-mono text-[11px] leading-relaxed text-zinc-200">
                {extractDiffLines(task.diffPreview).map((line, i) => (
                  <div
                    key={i}
                    className={cx(
                      "-mx-1 px-1",
                      line.type === "add" && "bg-emerald-500/15 text-emerald-300",
                      line.type === "remove" && "bg-rose-500/15 text-rose-300",
                      line.type === "hunk" && "text-amber-300",
                      line.type === "meta" && "text-zinc-500"
                    )}
                  >
                    {line.text || " "}
                  </div>
                ))}
              </pre>
            </div>
          )}
        </div>
      )}
    </Drawer>
  );
}
