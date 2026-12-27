"use client";

import { Eye, Pause, Play, Tag, Trash2, ArrowUpRight } from "lucide-react";
import { Badge, Button, Card, Toggle } from "@/components/ui";
import { formatCurrency, formatNumber, formatPercent } from "@/lib/utils";
import type { AdCampaign } from "@/types/polsia";
import {
  OBJECTIVE_LABELS,
  PLATFORM_META,
  STATUS_META,
} from "./ads-helpers";

interface CampaignCardProps {
  campaign: AdCampaign;
  busy?: boolean;
  onToggleStatus: (campaign: AdCampaign) => void;
  onPreview: (campaign: AdCampaign) => void;
  onDelete: (campaign: AdCampaign) => void;
}

export function CampaignCard({
  campaign,
  busy = false,
  onToggleStatus,
  onPreview,
  onDelete,
}: CampaignCardProps) {
  const platform = PLATFORM_META[campaign.platform];
  const statusMeta = STATUS_META[campaign.status];
  const isActive = campaign.status === "active";
  const canToggle =
    campaign.status === "active" ||
    campaign.status === "paused" ||
    campaign.status === "draft";

  const spendRatio =
    campaign.totalBudgetUsd > 0
      ? Math.min(100, Math.round((campaign.spentUsd / campaign.totalBudgetUsd) * 100))
      : 0;

  return (
    <Card
      interactive
      className={
        isActive
          ? "overflow-hidden border-l-2 border-l-[#F97316]"
          : "overflow-hidden"
      }
    >
      <div className="p-5">
        {/* Top row: platform, status, name, pause/resume toggle */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex h-5 items-center rounded bg-zinc-950 px-1.5 font-mono text-[10px] font-semibold tracking-wider text-white dark:bg-zinc-100 dark:text-zinc-950">
                {platform.short}
              </span>
              <Badge
                variant={statusMeta.variant}
                dot={statusMeta.dot}
                pulse={statusMeta.pulse}
              >
                {statusMeta.label}
              </Badge>
              <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                {OBJECTIVE_LABELS[campaign.objective]}
              </span>
              <span className="font-mono text-[11px] text-zinc-400">
                {campaign.landingPath}
              </span>
            </div>

            <h3 className="truncate text-base font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
              {campaign.name}
            </h3>

            <p className="line-clamp-1 text-xs text-zinc-500 dark:text-zinc-400">
              &ldquo;{campaign.headline}&rdquo;
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-3 self-start">
            {canToggle && (
              <div className="flex items-center gap-2 rounded-lg border border-zinc-200 bg-zinc-50/70 px-2.5 py-1.5 dark:border-zinc-800 dark:bg-zinc-900/60">
                <span className="text-[11px] font-medium text-zinc-600 dark:text-zinc-300">
                  {isActive ? "Running" : "Paused"}
                </span>
                <Toggle
                  size="sm"
                  checked={isActive}
                  disabled={busy}
                  onChange={() => onToggleStatus(campaign)}
                />
              </div>
            )}
          </div>
        </div>

        {/* Metrics grid */}
        <div className="mt-4 grid grid-cols-2 gap-3 rounded-lg border border-zinc-100 bg-zinc-50/60 p-3 font-mono tabular-nums sm:grid-cols-3 lg:grid-cols-6 dark:border-zinc-800/80 dark:bg-zinc-900/40">
          <div>
            <p className="font-sans text-[10px] font-medium tracking-wider text-zinc-400 uppercase">
              Spent
            </p>
            <p className="mt-0.5 text-sm font-semibold text-zinc-950 dark:text-zinc-50">
              {formatCurrency(campaign.spentUsd, { decimals: 0 })}
            </p>
          </div>
          <div>
            <p className="font-sans text-[10px] font-medium tracking-wider text-zinc-400 uppercase">
              Impressions
            </p>
            <p className="mt-0.5 text-sm font-semibold text-zinc-950 dark:text-zinc-50">
              {formatNumber(campaign.impressions, campaign.impressions >= 10000)}
            </p>
          </div>
          <div>
            <p className="font-sans text-[10px] font-medium tracking-wider text-zinc-400 uppercase">
              Clicks
            </p>
            <p className="mt-0.5 text-sm font-semibold text-zinc-950 dark:text-zinc-50">
              {formatNumber(campaign.clicks)}
            </p>
          </div>
          <div>
            <p className="font-sans text-[10px] font-medium tracking-wider text-zinc-400 uppercase">
              CTR
            </p>
            <p className="mt-0.5 text-sm font-semibold text-zinc-950 dark:text-zinc-50">
              {formatPercent(campaign.ctr, 2)}
            </p>
          </div>
          <div>
            <p className="font-sans text-[10px] font-medium tracking-wider text-zinc-400 uppercase">
              Conv.
            </p>
            <p className="mt-0.5 text-sm font-semibold text-zinc-950 dark:text-zinc-50">
              {formatNumber(campaign.conversions)}
            </p>
          </div>
          <div>
            <p className="font-sans text-[10px] font-medium tracking-wider text-zinc-400 uppercase">
              Return
            </p>
            <p className="mt-0.5 text-sm font-semibold text-zinc-950 dark:text-zinc-50">
              {campaign.roas > 0 ? `${campaign.roas.toFixed(2)}x` : "—"}
            </p>
          </div>
        </div>

        {/* Budget & 20% fee progress */}
        <div className="mt-4 space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] tabular-nums">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-zinc-600 dark:text-zinc-400">
              <span>
                Media{" "}
                <strong className="text-zinc-950 dark:text-zinc-100">
                  {formatCurrency(campaign.mediaBudgetUsd, { decimals: 0 })}
                </strong>
              </span>
              <span>
                +20% fee{" "}
                <strong className="text-[#E65100] dark:text-[#F97316]">
                  {formatCurrency(campaign.managedFeeUsd, { decimals: 0 })}
                </strong>
              </span>
              <span>
                Total{" "}
                <strong className="text-zinc-950 dark:text-zinc-100">
                  {formatCurrency(campaign.totalBudgetUsd, { decimals: 0 })}
                </strong>
              </span>
            </div>
            <span className="text-zinc-500">{spendRatio}% utilized</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
            <div
              className={
                isActive
                  ? "h-full rounded-full bg-[#F97316] transition-all duration-300"
                  : "h-full rounded-full bg-zinc-400 transition-all duration-300 dark:bg-zinc-600"
              }
              style={{ width: `${spendRatio}%` }}
            />
          </div>
        </div>

        {/* Audience tags + actions */}
        <div className="mt-4 flex flex-col gap-3 border-t border-zinc-100 pt-3.5 sm:flex-row sm:items-center sm:justify-between dark:border-zinc-800/80">
          <div className="flex flex-wrap items-center gap-1.5">
            <Tag className="h-3 w-3 shrink-0 text-zinc-400" />
            {campaign.audienceTags.length === 0 ? (
              <span className="text-[11px] text-zinc-400">Broad targeting</span>
            ) : (
              campaign.audienceTags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-md border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-[11px] font-medium text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
                >
                  {tag}
                </span>
              ))
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {canToggle && (
              <Button
                variant="outline"
                size="xs"
                disabled={busy}
                leftIcon={
                  isActive ? (
                    <Pause className="h-3 w-3" />
                  ) : (
                    <Play className="h-3 w-3" />
                  )
                }
                onClick={() => onToggleStatus(campaign)}
              >
                {isActive ? "Pause" : "Resume"}
              </Button>
            )}
            <Button
              variant="secondary"
              size="xs"
              leftIcon={<Eye className="h-3 w-3" />}
              rightIcon={<ArrowUpRight className="h-3 w-3" />}
              onClick={() => onPreview(campaign)}
            >
              Creative
            </Button>
            <Button
              variant="ghost"
              size="xs"
              disabled={busy}
              className="text-zinc-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10 dark:hover:text-rose-400"
              aria-label={`Delete ${campaign.name}`}
              onClick={() => onDelete(campaign)}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </div>
    </Card>
  );
}
