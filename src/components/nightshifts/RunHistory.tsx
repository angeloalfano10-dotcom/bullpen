"use client";

import * as React from "react";
import {
  ChevronDown,
  ChevronRight,
  GitCommitHorizontal,
  Moon,
  Zap,
} from "lucide-react";
import {
  Badge,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  Tabs,
} from "@/components/ui";
import { formatDateTime, formatRelativeTime } from "@/lib/utils";
import type { Nightshift, NightshiftRun } from "@/types/polsia";
import { LOOP_META, getRunStatusVariant } from "./nightshiftMeta";

export interface RunHistoryEntry extends NightshiftRun {
  loopName: string;
  loopType: Nightshift["loopType"];
}

export interface RunHistoryProps {
  loops: Nightshift[];
}

export function RunHistory({ loops }: RunHistoryProps) {
  const [filter, setFilter] = React.useState<string>("all");
  const [expandedId, setExpandedId] = React.useState<string | null>(null);

  const entries = React.useMemo<RunHistoryEntry[]>(() => {
    const all: RunHistoryEntry[] = [];
    for (const loop of loops) {
      for (const run of loop.recentRuns) {
        all.push({
          ...run,
          loopName: loop.name,
          loopType: loop.loopType,
        });
      }
    }
    return all.sort(
      (a, b) =>
        new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime()
    );
  }, [loops]);

  const filtered = React.useMemo(() => {
    if (filter === "all") return entries;
    return entries.filter((entry) => entry.loopType === filter);
  }, [entries, filter]);

  React.useEffect(() => {
    if (!expandedId && filtered[0]?.diffSummary) {
      setExpandedId(filtered[0].id);
    }
  }, [filtered, expandedId]);

  const tabItems = React.useMemo(() => {
    const counts = new Map<string, number>();
    for (const entry of entries) {
      counts.set(entry.loopType, (counts.get(entry.loopType) ?? 0) + 1);
    }
    const items = [{ value: "all", label: "All runs", count: entries.length }];
    for (const [type, count] of counts.entries()) {
      const meta = LOOP_META[type as Nightshift["loopType"]];
      if (meta) {
        items.push({ value: type, label: meta.shortLabel, count });
      }
    }
    return items;
  }, [entries]);

  return (
    <Card>
      <CardHeader className="flex-col gap-3 border-b border-zinc-100 pb-4 sm:flex-row sm:items-center sm:justify-between dark:border-zinc-800/80">
        <div>
          <CardTitle>Run History</CardTitle>
          <CardDescription className="mt-1">
            Chronological log of completed nightshifts, summary diffs, tasks
            spawned, and credits consumed.
          </CardDescription>
        </div>
        {entries.length > 0 && (
          <Tabs
            items={tabItems}
            value={filter}
            onChange={setFilter}
            variant="pill"
          />
        )}
      </CardHeader>

      {filtered.length === 0 ? (
        <div className="p-5">
          <EmptyState
            icon={<Moon className="h-5 w-5" />}
            title="No nightshift runs yet"
            description="Trigger any recurring loop with Run now to execute it immediately and inspect the summary diff here."
          />
        </div>
      ) : (
        <div className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
          {filtered.map((run) => {
            const meta = LOOP_META[run.loopType];
            const isExpanded = expandedId === run.id;
            const hasDiff = Boolean(run.diffSummary);

            return (
              <div key={run.id} className="px-5 py-4 transition-colors hover:bg-zinc-50/60 dark:hover:bg-zinc-900/30">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-zinc-950 text-white dark:bg-zinc-50 dark:text-zinc-950">
                        <GitCommitHorizontal className="h-3 w-3" />
                      </span>
                      <span className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                        {run.loopName}
                      </span>
                      <Badge variant="outline" size="sm">
                        {meta.shortLabel}
                      </Badge>
                      <Badge variant={getRunStatusVariant(run.status)} dot>
                        {run.status}
                      </Badge>
                    </div>

                    <p className="mt-1.5 text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
                      {run.summary}
                    </p>

                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] text-zinc-500 tabular-nums dark:text-zinc-400">
                      <span title={formatDateTime(run.startedAt)}>
                        {formatRelativeTime(run.startedAt)} · {formatDateTime(run.startedAt)}
                      </span>
                      <span>·</span>
                      <span>{run.findingsCount} findings</span>
                      <span>·</span>
                      <span>{run.tasksSpawned} tasks spawned</span>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2.5 self-start sm:flex-col sm:items-end">
                    <span className="inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-0.5 font-mono text-xs font-medium text-zinc-800 tabular-nums dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200">
                      <Zap className="h-3 w-3 text-amber-500" />
                      {run.creditsSpent} cr
                    </span>

                    {hasDiff && (
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedId(isExpanded ? null : run.id)
                        }
                        className="inline-flex items-center gap-1 text-xs font-medium text-zinc-500 hover:text-zinc-950 cursor-pointer dark:text-zinc-400 dark:hover:text-zinc-100"
                      >
                        {isExpanded ? (
                          <ChevronDown className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronRight className="h-3.5 w-3.5" />
                        )}
                        {isExpanded ? "Hide diff" : "View diff"}
                      </button>
                    )}
                  </div>
                </div>

                {hasDiff && isExpanded && (
                  <pre className="mt-3 overflow-x-auto rounded-lg border border-zinc-800 bg-[#0A0A0A] px-4 py-3 font-mono text-xs leading-relaxed text-zinc-200">
                    {run.diffSummary!.split("\n").map((line, i) => {
                      const isAdd = line.startsWith("+");
                      const isRemove = line.startsWith("-");
                      const isHeader =
                        line.startsWith("@@") || line.startsWith("#");
                      return (
                        <div
                          key={i}
                          className={
                            isAdd
                              ? "text-emerald-400"
                              : isRemove
                              ? "text-rose-400"
                              : isHeader
                              ? "text-orange-400"
                              : "text-zinc-300"
                          }
                        >
                          {line || " "}
                        </div>
                      );
                    })}
                  </pre>
                )}
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}
