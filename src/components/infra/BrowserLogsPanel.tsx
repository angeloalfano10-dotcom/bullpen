"use client";

import * as React from "react";
import {
  Terminal,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ExternalLink,
  RefreshCw,
} from "lucide-react";
import type { BrowserLoopLog } from "@/types/polsia";
import { Badge, Button, Card, Tabs } from "@/components/ui";
import { cx } from "@/components/ui/cx";

interface BrowserLogsPanelProps {
  logs: BrowserLoopLog[];
  onRefresh?: () => void;
  refreshing?: boolean;
}

function formatLogTime(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toISOString().slice(11, 19) + " UTC";
}

function formatDuration(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(2)}s`;
}

export function BrowserLogsPanel({
  logs,
  onRefresh,
  refreshing = false,
}: BrowserLogsPanelProps) {
  const [filter, setFilter] = React.useState<string>("all");

  const counts = React.useMemo(() => {
    return {
      all: logs.length,
      running: logs.filter((l) => l.status === "running").length,
      success: logs.filter((l) => l.status === "success").length,
      error: logs.filter((l) => l.status === "error").length,
    };
  }, [logs]);

  const filtered = React.useMemo(() => {
    if (filter === "all") return logs;
    return logs.filter((l) => l.status === filter);
  }, [logs, filter]);

  return (
    <Card className="overflow-hidden border-zinc-800 bg-[#0A0A0A] text-zinc-100">
      <div className="flex flex-col gap-3 border-b border-zinc-800/90 bg-[#141414] px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5">
          <Terminal className="h-4 w-4 text-[#F97316]" />
          <div>
            <h3 className="text-xs font-semibold tracking-tight text-white">
              Browser Automation Execution Logs
            </h3>
            <p className="font-mono text-[10px] text-zinc-400">
              Headless Chromium loop telemetry · live stream
            </p>
          </div>
          {counts.running > 0 && (
            <Badge variant="live" dot pulse size="sm">
              {counts.running} running
            </Badge>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Tabs
            value={filter}
            onChange={setFilter}
            items={[
              { value: "all", label: "All", count: counts.all },
              { value: "running", label: "Running", count: counts.running },
              { value: "success", label: "Success", count: counts.success },
              { value: "error", label: "Error", count: counts.error },
            ]}
            className="border-zinc-800 bg-zinc-900/90"
          />
          {onRefresh && (
            <Button
              variant="outline"
              size="xs"
              loading={refreshing}
              onClick={onRefresh}
              leftIcon={<RefreshCw className="h-3 w-3" />}
              className="border-zinc-700 bg-zinc-900 text-zinc-200 hover:bg-zinc-800 hover:text-white"
            >
              Refresh
            </Button>
          )}
        </div>
      </div>

      <div className="divide-y divide-zinc-800/70 font-mono text-xs">
        {filtered.length === 0 ? (
          <div className="px-5 py-10 text-center text-zinc-500">
            No browser loop logs matching &ldquo;{filter}&rdquo;.
          </div>
        ) : (
          filtered.map((log) => (
            <div
              key={log.id}
              className={cx(
                "flex flex-col gap-2 px-5 py-3.5 transition-colors hover:bg-zinc-900/60 sm:flex-row sm:items-start sm:justify-between",
                log.status === "running" && "border-l-2 border-l-[#F97316]",
                log.status === "error" && "border-l-2 border-l-rose-500"
              )}
            >
              <div className="flex min-w-0 items-start gap-3">
                <span className="mt-0.5 shrink-0">
                  {log.status === "success" && (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                  )}
                  {log.status === "running" && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#F97316]" />
                  )}
                  {log.status === "error" && (
                    <AlertCircle className="h-3.5 w-3.5 text-rose-400" />
                  )}
                </span>
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="font-semibold text-zinc-100">
                      {log.taskName}
                    </span>
                    <span className="text-[10px] uppercase tracking-wider text-zinc-500">
                      [{log.status}]
                    </span>
                  </div>
                  <p className="text-[11px] leading-relaxed text-zinc-300">
                    {log.summary}
                  </p>
                  <div className="flex flex-wrap items-center gap-3 text-[10px] text-zinc-500">
                    <a
                      href={log.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 hover:text-zinc-300"
                    >
                      {log.url}
                      <ExternalLink className="h-2.5 w-2.5" />
                    </a>
                    <span>svc:{log.serviceId}</span>
                  </div>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-3 pl-6 text-[11px] text-zinc-400 tabular-nums sm:flex-col sm:items-end sm:gap-1 sm:pl-0">
                <span>{formatLogTime(log.timestamp)}</span>
                <span
                  className={cx(
                    "rounded px-1.5 py-0.5 text-[10px]",
                    log.status === "error"
                      ? "bg-rose-500/15 text-rose-300"
                      : log.status === "running"
                      ? "bg-orange-500/15 text-[#F97316]"
                      : "bg-zinc-800 text-zinc-300"
                  )}
                >
                  {formatDuration(log.durationMs)}
                </span>
              </div>
            </div>
          ))
        )}
      </div>
    </Card>
  );
}
