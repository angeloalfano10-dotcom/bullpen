"use client";

import { Pause, Play, Trash2 } from "lucide-react";
import { Badge, Button, Drawer } from "@/components/ui";
import { formatCurrency, formatDate, formatNumber, formatPercent } from "@/lib/utils";
import type { AdCampaign } from "@/types/polsia";
import {
  OBJECTIVE_LABELS,
  PLATFORM_META,
  STATUS_META,
} from "./ads-helpers";
import { CreativePreviewCard } from "./CreativePreviewCard";

interface CampaignDetailDrawerProps {
  campaign: AdCampaign | null;
  companyName?: string;
  companyDomain?: string;
  busy?: boolean;
  onClose: () => void;
  onToggleStatus: (campaign: AdCampaign) => void;
  onDelete: (campaign: AdCampaign) => void;
}

export function CampaignDetailDrawer({
  campaign,
  companyName,
  companyDomain,
  busy = false,
  onClose,
  onToggleStatus,
  onDelete,
}: CampaignDetailDrawerProps) {
  if (!campaign) return null;

  const platform = PLATFORM_META[campaign.platform];
  const statusMeta = STATUS_META[campaign.status];
  const isActive = campaign.status === "active";
  const canToggle =
    campaign.status === "active" ||
    campaign.status === "paused" ||
    campaign.status === "draft";

  return (
    <Drawer
      open={Boolean(campaign)}
      onClose={onClose}
      size="lg"
      title={campaign.name}
      description={`${platform.label} · ${OBJECTIVE_LABELS[campaign.objective]} · Started ${formatDate(
        campaign.startDate
      )}`}
      footer={
        <>
          <Button
            variant="danger"
            size="sm"
            disabled={busy}
            leftIcon={<Trash2 className="h-3.5 w-3.5" />}
            onClick={() => onDelete(campaign)}
          >
            Delete
          </Button>
          {canToggle && (
            <Button
              variant="primary"
              size="sm"
              loading={busy}
              leftIcon={
                isActive ? (
                  <Pause className="h-3.5 w-3.5" />
                ) : (
                  <Play className="h-3.5 w-3.5" />
                )
              }
              onClick={() => onToggleStatus(campaign)}
            >
              {isActive ? "Pause campaign" : "Resume campaign"}
            </Button>
          )}
        </>
      }
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center gap-2">
          <Badge
            variant={statusMeta.variant}
            dot={statusMeta.dot}
            pulse={statusMeta.pulse}
            size="md"
          >
            {statusMeta.label}
          </Badge>
          <span className="font-mono text-xs text-zinc-500">
            Destination: {campaign.landingPath}
          </span>
        </div>

        {/* AI Creative Card Preview */}
        <div>
          <p className="mb-2 text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">
            AI creative preview
          </p>
          <CreativePreviewCard
            platform={campaign.platform}
            brandName={companyName}
            domain={companyDomain}
            headline={campaign.headline}
            bodyCopy={campaign.bodyCopy}
            ctaText={campaign.ctaText}
            landingPath={campaign.landingPath}
            audienceTags={campaign.audienceTags}
            mediaBudgetUsd={campaign.mediaBudgetUsd}
            managedFeeUsd={campaign.managedFeeUsd}
            totalBudgetUsd={campaign.totalBudgetUsd}
          />
        </div>

        {/* Performance breakdown */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {[
            { label: "Spent", value: formatCurrency(campaign.spentUsd) },
            { label: "Impressions", value: formatNumber(campaign.impressions) },
            { label: "Clicks", value: formatNumber(campaign.clicks) },
            { label: "CTR", value: formatPercent(campaign.ctr, 2) },
            { label: "Conversions", value: formatNumber(campaign.conversions) },
            {
              label: "Sales Return",
              value: campaign.roas > 0 ? `${campaign.roas.toFixed(2)}x` : "—",
            },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-lg border border-zinc-200/90 bg-zinc-50/70 p-3 dark:border-zinc-800 dark:bg-zinc-900/50"
            >
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                {stat.label}
              </p>
              <p className="mt-1 font-mono text-base font-semibold text-zinc-950 tabular-nums dark:text-zinc-50">
                {stat.value}
              </p>
            </div>
          ))}
        </div>

        {/* Budget & Fee ledger */}
        <div className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
          <p className="text-xs font-semibold text-zinc-950 dark:text-zinc-50">
            Budget &amp; Bullpen fee breakdown
          </p>
          <div className="mt-3 space-y-2 font-mono text-xs tabular-nums">
            <div className="flex justify-between text-zinc-600 dark:text-zinc-400">
              <span>Media budget</span>
              <span className="text-zinc-950 dark:text-zinc-100">
                {formatCurrency(campaign.mediaBudgetUsd)}
              </span>
            </div>
            <div className="flex justify-between text-zinc-600 dark:text-zinc-400">
              <span>Bullpen managed fee ({Math.round(campaign.markupRate * 100)}%)</span>
              <span className="font-semibold text-[#E65100] dark:text-[#F97316]">
                +{formatCurrency(campaign.managedFeeUsd)}
              </span>
            </div>
            <div className="flex justify-between border-t border-zinc-200 pt-2 text-sm font-semibold text-zinc-950 dark:border-zinc-800 dark:text-zinc-50">
              <span>Total campaign budget</span>
              <span>{formatCurrency(campaign.totalBudgetUsd)}</span>
            </div>
          </div>
        </div>
      </div>
    </Drawer>
  );
}
