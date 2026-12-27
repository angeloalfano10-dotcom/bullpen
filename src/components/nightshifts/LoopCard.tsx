"use client";

import * as React from "react";
import {
  Bug,
  Clock,
  Mail,
  Megaphone,
  Play,
  Search,
  ShieldCheck,
  TrendingUp,
  Zap,
} from "lucide-react";
import { Badge, Button, Card, Toggle } from "@/components/ui";
import { cx } from "@/components/ui/cx";
import { formatRelativeTime } from "@/lib/utils";
import type { Nightshift } from "@/types/polsia";
import {
  LOOP_META,
  formatAutonomyLabel,
  formatCadenceLabel,
  type LoopMeta,
} from "./nightshiftMeta";

function LoopIcon({
  iconKey,
  className,
}: {
  iconKey: LoopMeta["iconKey"];
  className?: string;
}) {
  switch (iconKey) {
    case "search":
      return <Search className={className} />;
    case "bug":
      return <Bug className={className} />;
    case "megaphone":
      return <Megaphone className={className} />;
    case "mail":
      return <Mail className={className} />;
    case "trending":
      return <TrendingUp className={className} />;
    case "shield":
      return <ShieldCheck className={className} />;
  }
}

export interface LoopCardProps {
  loop: Nightshift;
  toggling?: boolean;
  running?: boolean;
  onToggle: (loop: Nightshift, enabled: boolean) => void;
  onRunNow: (loop: Nightshift) => void;
}

export function LoopCard({
  loop,
  toggling = false,
  running = false,
  onToggle,
  onRunNow,
}: LoopCardProps) {
  const meta = LOOP_META[loop.loopType];
  const latestRun = loop.recentRuns[0];

  return (
    <Card
      interactive
      className={cx(
        "flex flex-col justify-between overflow-hidden transition-all",
        loop.enabled
          ? "border-l-[3px] border-l-orange-500"
          : "opacity-85 hover:opacity-100"
      )}
    >
      <div className="p-5">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            <span
              className={cx(
                "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border",
                meta.accentClass
              )}
            >
              <LoopIcon iconKey={meta.iconKey} className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="truncate text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                  {loop.name}
                </h3>
                <Badge
                  variant={running ? "live" : loop.enabled ? "success" : "neutral"}
                  dot
                >
                  {running ? "Running" : loop.enabled ? "Active" : "Paused"}
                </Badge>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                {loop.description || meta.defaultSummary}
              </p>
            </div>
          </div>

          <Toggle
            checked={loop.enabled}
            onChange={(checked) => onToggle(loop, checked)}
            disabled={toggling || running}
            size="sm"
          />
        </div>

        {/* Metadata pills */}
        <div className="mt-4 flex flex-wrap items-center gap-2 text-[11px] text-zinc-600 dark:text-zinc-400">
          <span className="inline-flex items-center gap-1 rounded-md border border-zinc-200/80 bg-zinc-50 px-2 py-0.5 font-mono tabular-nums dark:border-zinc-800 dark:bg-zinc-900">
            <Clock className="h-3 w-3 text-zinc-400" />
            {formatCadenceLabel(loop.cadence)} · {loop.windowStart}–{loop.windowEnd}
          </span>
          <span className="inline-flex items-center rounded-md border border-zinc-200/80 bg-zinc-50 px-2 py-0.5 capitalize dark:border-zinc-800 dark:bg-zinc-900">
            {formatAutonomyLabel(loop.autonomyLevel)}
          </span>
        </div>

        {/* Latest run summary */}
        {latestRun && (
          <div className="mt-4 rounded-lg border border-zinc-200/70 bg-zinc-50/80 px-3 py-2.5 dark:border-zinc-800/80 dark:bg-zinc-900/50">
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="font-medium text-zinc-700 dark:text-zinc-300">
                Last run · {formatRelativeTime(latestRun.startedAt)}
              </span>
              <span className="font-mono text-zinc-500 tabular-nums">
                {latestRun.findingsCount} findings · {latestRun.creditsSpent} cr
              </span>
            </div>
            <p className="mt-1 line-clamp-2 text-xs text-zinc-600 dark:text-zinc-400">
              {latestRun.summary}
            </p>
          </div>
        )}
      </div>

      {/* Footer stats + Run now */}
      <div className="flex items-center justify-between gap-3 border-t border-zinc-100 bg-zinc-50/50 px-5 py-3 dark:border-zinc-800/80 dark:bg-zinc-900/30">
        <div className="flex items-center gap-3 font-mono text-[11px] text-zinc-500 tabular-nums dark:text-zinc-400">
          <span>{loop.totalRuns} runs</span>
          <span className="text-zinc-300 dark:text-zinc-700">·</span>
          <span className="inline-flex items-center gap-1">
            <Zap className="h-3 w-3 text-amber-500" />
            {loop.totalCreditsSpent} cr spent
          </span>
          {loop.enabled && (
            <>
              <span className="hidden text-zinc-300 sm:inline dark:text-zinc-700">
                ·
              </span>
              <span className="hidden sm:inline">
                Next {formatRelativeTime(loop.nextRunAt)}
              </span>
            </>
          )}
        </div>

        <Button
          variant="outline"
          size="xs"
          loading={running}
          disabled={running}
          leftIcon={<Play className="h-3 w-3" />}
          onClick={() => onRunNow(loop)}
        >
          Run now
        </Button>
      </div>
    </Card>
  );
}
