"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Moon, Clock } from "lucide-react";
import { Badge } from "@/components/ui";
import { formatDateTime } from "@/lib/utils";

export interface NightshiftBannerProps {
  nextNightshiftAt?: string;
  activeAgentsCount: number;
  autonomyLevel?: string;
}

function formatCountdown(targetIso?: string): string {
  if (!targetIso) return "Scheduled tonight";
  const target = new Date(targetIso).getTime();
  if (Number.isNaN(target)) return "Scheduled tonight";
  const diffMs = target - Date.now();
  if (diffMs <= 0) return "Running window active";

  const totalSeconds = Math.floor(diffMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (hours >= 24) {
    const days = Math.floor(hours / 24);
    const remHours = hours % 24;
    return `${days}d ${remHours}h ${String(minutes).padStart(2, "0")}m`;
  }
  return `${String(hours).padStart(2, "0")}h ${String(minutes).padStart(2, "0")}m ${String(seconds).padStart(2, "0")}s`;
}

export function NightshiftBanner({
  nextNightshiftAt,
  activeAgentsCount,
  autonomyLevel = "balanced",
}: NightshiftBannerProps) {
  const [countdown, setCountdown] = React.useState<string>(() =>
    formatCountdown(nextNightshiftAt)
  );

  React.useEffect(() => {
    setCountdown(formatCountdown(nextNightshiftAt));
    const timer = window.setInterval(() => {
      setCountdown(formatCountdown(nextNightshiftAt));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [nextNightshiftAt]);

  return (
    <section
      aria-label="Next Nightshift schedule"
      className="flex flex-col gap-4 rounded-xl border border-zinc-800 bg-[#0A0A0A] px-5 py-4 text-zinc-100 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex min-w-0 items-start gap-3.5 sm:items-center">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-zinc-800 bg-[#141414]">
          <Moon className="h-4 w-4 text-[#F97316]" />
        </div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium tracking-wider text-[#F97316] uppercase">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#F97316]" />
              Nightshift Armed
            </span>
            <Badge
              variant="outline"
              size="sm"
              className="border-zinc-700 bg-zinc-900 text-zinc-300 capitalize"
            >
              {autonomyLevel}
            </Badge>
          </div>
          <p className="mt-1 text-sm font-medium text-white">
            While you sleep, {activeAgentsCount} agents will run SEO checks, bug sweeps, ad tuning & inbox triage.
          </p>
          <p className="mt-0.5 flex flex-wrap items-center gap-2 font-mono text-[11px] text-zinc-400">
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3 w-3 text-zinc-500" />
              Next run: {nextNightshiftAt ? formatDateTime(nextNightshiftAt) : "02:00 UTC"}
            </span>
            <span className="text-zinc-600">·</span>
            <span className="text-zinc-200 tabular-nums">T-{countdown}</span>
          </p>
        </div>
      </div>

      <Link
        href="/dashboard/nightshifts"
        className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3.5 text-xs font-medium text-white transition-colors hover:border-[#F97316] hover:bg-[#141414]"
      >
        Configure Nightshifts
        <ArrowRight className="h-3.5 w-3.5" />
      </Link>
    </section>
  );
}
