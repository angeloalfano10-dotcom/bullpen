"use client";

import { ArrowUpRight, Globe, Sparkles, Tag } from "lucide-react";
import type { AdPlatform } from "@/types/polsia";
import { formatCurrency } from "@/lib/utils";
import { PLATFORM_META } from "./ads-helpers";

interface CreativePreviewCardProps {
  platform: AdPlatform;
  brandName?: string;
  domain?: string;
  headline: string;
  bodyCopy: string;
  ctaText: string;
  landingPath?: string;
  audienceTags?: string[];
  mediaBudgetUsd?: number;
  managedFeeUsd?: number;
  totalBudgetUsd?: number;
  compact?: boolean;
}

export function CreativePreviewCard({
  platform,
  brandName = "Bullpen Demo",
  domain = "polsia.app",
  headline,
  bodyCopy,
  ctaText,
  landingPath = "/",
  audienceTags = [],
  mediaBudgetUsd,
  managedFeeUsd,
  totalBudgetUsd,
  compact = false,
}: CreativePreviewCardProps) {
  const meta = PLATFORM_META[platform];
  const displayHeadline = headline.trim() || "Ship faster while you sleep.";
  const displayBody =
    bodyCopy.trim() ||
    "Your AI co-founder plans, builds, and optimizes campaigns nightly. Approve what matters with one tap.";
  const displayCta = ctaText.trim() || "Learn more";
  const cleanDomain = domain.replace(/^https?:\/\//, "");
  const cleanPath = landingPath.startsWith("/") ? landingPath : `/${landingPath}`;

  return (
    <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-xs dark:border-zinc-800 dark:bg-zinc-950">
      {/* Ad network header */}
      <div className="flex items-center justify-between border-b border-zinc-100 bg-zinc-50/70 px-3.5 py-2 dark:border-zinc-800/80 dark:bg-zinc-900/50">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-5 items-center rounded bg-zinc-950 px-1.5 font-mono text-[10px] font-semibold tracking-wider text-white dark:bg-zinc-100 dark:text-zinc-950">
            {meta.short}
          </span>
          <span className="text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
            {meta.label} · {meta.networkNote}
          </span>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-orange-50 px-1.5 py-0.5 text-[10px] font-medium text-[#E65100] dark:bg-orange-500/10 dark:text-[#F97316]">
          <Sparkles className="h-2.5 w-2.5" />
          AI Preview
        </span>
      </div>

      {/* Advertiser identity */}
      <div className="px-4 pt-3.5 pb-2.5">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-zinc-950 text-xs font-semibold text-white dark:bg-zinc-100 dark:text-zinc-950">
            {brandName.slice(0, 1).toUpperCase()}
          </span>
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-zinc-950 dark:text-zinc-50">
              {brandName}
            </p>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
              Sponsored · {meta.label}
            </p>
          </div>
        </div>

        {/* Body copy */}
        <p className="mt-3 text-xs leading-relaxed text-zinc-700 dark:text-zinc-300">
          {displayBody}
        </p>
      </div>

      {/* Editorial creative graphic frame */}
      <div className="mx-4 mb-3 overflow-hidden rounded-lg border border-zinc-200 bg-zinc-950 p-4 text-white dark:border-zinc-800">
        <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-zinc-400">
          <span>{cleanDomain}</span>
          <span className="inline-flex items-center gap-1 text-[#F97316]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#F97316]" />
            Live
          </span>
        </div>
        <p
          className={
            compact
              ? "mt-3 font-serif text-lg leading-tight tracking-tight text-white"
              : "mt-4 font-serif text-xl leading-tight tracking-tight text-white sm:text-2xl"
          }
        >
          {displayHeadline}
        </p>
        <div className="mt-4 flex items-center justify-between border-t border-zinc-800 pt-2.5">
          <span className="inline-flex items-center gap-1 text-[11px] text-zinc-400">
            <Globe className="h-3 w-3" />
            {cleanDomain}
            {cleanPath === "/" ? "" : cleanPath}
          </span>
          <span className="inline-flex items-center gap-1 rounded-md bg-white px-2.5 py-1 text-[11px] font-semibold text-zinc-950">
            {displayCta}
            <ArrowUpRight className="h-3 w-3" />
          </span>
        </div>
      </div>

      {/* Audience tags + optional budget breakdown footer */}
      {(audienceTags.length > 0 || typeof totalBudgetUsd === "number") && (
        <div className="space-y-2.5 border-t border-zinc-100 bg-zinc-50/50 px-4 py-3 dark:border-zinc-800/80 dark:bg-zinc-900/30">
          {audienceTags.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <Tag className="h-3 w-3 text-zinc-400" />
              {audienceTags.slice(0, 5).map((tag) => (
                <span
                  key={tag}
                  className="rounded border border-zinc-200 bg-white px-1.5 py-0.5 text-[10px] font-medium text-zinc-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
                >
                  {tag}
                </span>
              ))}
              {audienceTags.length > 5 && (
                <span className="text-[10px] text-zinc-400">
                  +{audienceTags.length - 5} more
                </span>
              )}
            </div>
          )}

          {typeof totalBudgetUsd === "number" &&
            typeof mediaBudgetUsd === "number" &&
            typeof managedFeeUsd === "number" && (
              <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-zinc-600 tabular-nums dark:text-zinc-400">
                <span>
                  Media <strong className="text-zinc-950 dark:text-zinc-100">{formatCurrency(mediaBudgetUsd, { decimals: 0 })}</strong>
                </span>
                <span>
                  Fee (20%) <strong className="text-[#E65100] dark:text-[#F97316]">{formatCurrency(managedFeeUsd, { decimals: 0 })}</strong>
                </span>
                <span>
                  Total <strong className="text-zinc-950 dark:text-zinc-100">{formatCurrency(totalBudgetUsd, { decimals: 0 })}</strong>
                </span>
              </div>
            )}
        </div>
      )}
    </div>
  );
}
