"use client";

import Link from "next/link";
import { ArrowUpRight, DollarSign, ListTodo, ShieldCheck, Zap } from "lucide-react";
import { Badge, Card } from "@/components/ui";
import { cn, formatCurrency, formatNumber } from "@/lib/utils";
import type { AnalyticsPoint } from "@/types/polsia";

export interface KpiSummaryRowProps {
  monthlyRevenueUsd: number;
  monthlyOrdersCount: number;
  activeTasksCount: number;
  queuedTasksCount: number;
  pendingApprovalsCount: number;
  creditBalance: number;
  creditsUsedThisMonth: number;
  analytics: AnalyticsPoint[];
}

export function KpiSummaryRow({
  monthlyRevenueUsd,
  monthlyOrdersCount,
  activeTasksCount,
  queuedTasksCount,
  pendingApprovalsCount,
  creditBalance,
  creditsUsedThisMonth,
  analytics,
}: KpiSummaryRowProps) {
  const recentPoints = analytics.slice(-7);
  const previousPoints = analytics.slice(-14, -7);
  const recentRev = recentPoints.reduce((sum, p) => sum + (p.revenueUsd ?? 0), 0);
  const prevRev = previousPoints.reduce((sum, p) => sum + (p.revenueUsd ?? 0), 0);
  const revDelta =
    prevRev > 0 ? Math.round(((recentRev - prevRev) / prevRev) * 100) : null;
  const maxPointRev = Math.max(1, ...recentPoints.map((p) => p.revenueUsd ?? 0));

  const cards = [
    {
      id: "revenue",
      label: "Revenue (30d)",
      value: formatCurrency(monthlyRevenueUsd, { decimals: 0 }),
      href: "/dashboard/analytics",
      icon: DollarSign,
      meta: `${formatNumber(monthlyOrdersCount)} orders · 3% platform fee`,
      badge:
        revDelta !== null ? (
          <Badge variant={revDelta >= 0 ? "success" : "danger"} size="sm">
            {revDelta >= 0 ? `+${revDelta}%` : `${revDelta}%`} 7d
          </Badge>
        ) : (
          <Badge variant="neutral" size="sm">
            Live
          </Badge>
        ),
      sparkline: recentPoints,
      accentLive: false,
    },
    {
      id: "tasks",
      label: "Active Tasks",
      value: formatNumber(activeTasksCount),
      href: "/dashboard/tasks",
      icon: ListTodo,
      meta:
        queuedTasksCount > 0
          ? `${queuedTasksCount} queued for agents`
          : "All queued tasks dispatched",
      badge:
        activeTasksCount > 0 ? (
          <Badge variant="live" dot pulse size="sm">
            Running
          </Badge>
        ) : (
          <Badge variant="neutral" size="sm">
            Idle
          </Badge>
        ),
      sparkline: null,
      accentLive: activeTasksCount > 0,
    },
    {
      id: "approvals",
      label: "Pending Approvals",
      value: formatNumber(pendingApprovalsCount),
      href: "/dashboard/tasks",
      icon: ShieldCheck,
      meta:
        pendingApprovalsCount > 0
          ? "Ready for your Yes / Skip"
          : "Inbox zero — agents autonomous",
      badge:
        pendingApprovalsCount > 0 ? (
          <Badge variant="warning" dot size="sm">
            Action needed
          </Badge>
        ) : (
          <Badge variant="success" size="sm">
            Clear
          </Badge>
        ),
      sparkline: null,
      accentLive: false,
    },
    {
      id: "credits",
      label: "Credits Left",
      value: formatNumber(creditBalance),
      href: "/dashboard/billing",
      icon: Zap,
      meta: `${formatNumber(creditsUsedThisMonth)} used this month · Chat $0`,
      badge: (
        <Badge
          variant={creditBalance < 25 ? "danger" : "outline"}
          size="sm"
        >
          {creditBalance < 25 ? "Low" : "Active"}
        </Badge>
      ),
      sparkline: null,
      accentLive: false,
    },
  ];

  return (
    <section
      aria-label="Key metrics"
      className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4"
    >
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <Link key={card.id} href={card.href} className="group block">
            <Card
              interactive
              padding="md"
              className={cn(
                "relative flex h-full flex-col justify-between overflow-hidden",
                card.accentLive && "border-l-2 border-l-[#F97316]"
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 text-zinc-500 dark:text-zinc-400">
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span className="text-xs font-medium tracking-tight">
                    {card.label}
                  </span>
                </div>
                {card.badge}
              </div>

              <div className="mt-3 flex items-end justify-between gap-3">
                <span className="font-mono text-2xl font-semibold tracking-tight text-zinc-950 tabular-nums dark:text-zinc-50">
                  {card.value}
                </span>

                {card.sparkline && card.sparkline.length > 1 ? (
                  <div
                    className="flex h-7 items-end gap-0.5"
                    aria-hidden="true"
                  >
                    {card.sparkline.map((pt) => {
                      const heightPct = Math.max(
                        18,
                        Math.round(((pt.revenueUsd ?? 0) / maxPointRev) * 100)
                      );
                      return (
                        <span
                          key={pt.date}
                          style={{ height: `${heightPct}%` }}
                          className="w-1.5 rounded-[1px] bg-zinc-200 transition-colors group-hover:bg-zinc-900 dark:bg-zinc-800 dark:group-hover:bg-zinc-100"
                        />
                      );
                    })}
                  </div>
                ) : (
                  <ArrowUpRight className="h-4 w-4 text-zinc-300 transition-colors group-hover:text-zinc-900 dark:text-zinc-700 dark:group-hover:text-zinc-100" />
                )}
              </div>

              <p className="mt-2 truncate font-mono text-[11px] text-zinc-500 tabular-nums dark:text-zinc-400">
                {card.meta}
              </p>
            </Card>
          </Link>
        );
      })}
    </section>
  );
}
