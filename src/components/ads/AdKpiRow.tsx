"use client";

import { DollarSign, Eye, MousePointerClick, TrendingUp } from "lucide-react";
import { Card } from "@/components/ui";
import { formatCurrency, formatNumber, formatPercent } from "@/lib/utils";
import type { AdCampaign } from "@/types/polsia";

interface AdKpiRowProps {
  campaigns: AdCampaign[];
}

export function AdKpiRow({ campaigns }: AdKpiRowProps) {
  const totalSpent = campaigns.reduce((sum, c) => sum + c.spentUsd, 0);
  const totalMediaBudget = campaigns.reduce((sum, c) => sum + c.mediaBudgetUsd, 0);
  const totalManagedFee = campaigns.reduce((sum, c) => sum + c.managedFeeUsd, 0);
  const totalImpressions = campaigns.reduce((sum, c) => sum + c.impressions, 0);
  const totalClicks = campaigns.reduce((sum, c) => sum + c.clicks, 0);
  const totalConversions = campaigns.reduce((sum, c) => sum + c.conversions, 0);

  const avgCtr =
    totalImpressions > 0 ? (totalClicks / totalImpressions) * 100 : 0;

  const activeWithSpend = campaigns.filter((c) => c.spentUsd > 0 && c.roas > 0);
  const weightedRoasNumerator = activeWithSpend.reduce(
    (sum, c) => sum + c.roas * c.spentUsd,
    0
  );
  const weightedRoasDenom = activeWithSpend.reduce(
    (sum, c) => sum + c.spentUsd,
    0
  );
  const blendedRoas =
    weightedRoasDenom > 0 ? weightedRoasNumerator / weightedRoasDenom : 0;

  const activeCount = campaigns.filter((c) => c.status === "active").length;

  const items = [
    {
      label: "Total Spend",
      value: formatCurrency(totalSpent, { decimals: 0 }),
      meta: `${formatCurrency(totalMediaBudget, { decimals: 0 })} media + ${formatCurrency(
        totalManagedFee,
        { decimals: 0 }
      )} fee (20%)`,
      icon: DollarSign,
      highlight: false,
    },
    {
      label: "Impressions",
      value: formatNumber(totalImpressions, totalImpressions >= 10000),
      meta: `${formatNumber(totalClicks)} total clicks across ${campaigns.length} campaigns`,
      icon: Eye,
      highlight: false,
    },
    {
      label: "Blended CTR",
      value: formatPercent(avgCtr, 2),
      meta: `${activeCount} live ${activeCount === 1 ? "campaign" : "campaigns"} running now`,
      icon: MousePointerClick,
      highlight: activeCount > 0,
    },
    {
      label: "Sales Return",
      value: blendedRoas > 0 ? `${blendedRoas.toFixed(2)}x` : "—",
      meta: `${formatNumber(totalConversions)} customer orders`,
      icon: TrendingUp,
      highlight: false,
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <Card key={item.label} className="p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                {item.label}
              </span>
              <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-zinc-200/80 bg-zinc-50 text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
                <Icon className="h-3.5 w-3.5" />
              </span>
            </div>
            <div className="mt-2.5 flex items-baseline gap-2">
              <p className="font-mono text-2xl font-semibold tracking-tight text-zinc-950 tabular-nums dark:text-zinc-50">
                {item.value}
              </p>
              {item.highlight && (
                <span className="inline-flex items-center gap-1 rounded-full bg-orange-50 px-1.5 py-0.5 text-[10px] font-medium text-[#E65100] dark:bg-orange-500/10 dark:text-[#F97316]">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#F97316]" />
                  Live
                </span>
              )}
            </div>
            <p className="mt-1 truncate text-[11px] text-zinc-500 dark:text-zinc-400">
              {item.meta}
            </p>
          </Card>
        );
      })}
    </div>
  );
}
