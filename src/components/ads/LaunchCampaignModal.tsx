"use client";

import * as React from "react";
import { Sparkles, Rocket, Info } from "lucide-react";
import {
  Button,
  Input,
  Modal,
  Textarea,
} from "@/components/ui";
import { cx } from "@/components/ui/cx";
import { formatCurrency, formatNumber, formatPercent } from "@/lib/utils";
import type { AdCampaign, AdPlatform } from "@/types/polsia";
import {
  BUDGET_PRESETS,
  OBJECTIVE_LABELS,
  PLATFORM_META,
  POLSIA_AD_MARKUP_RATE,
  calculateAdBudgetBreakdown,
  estimatePerformance,
  generateAiCreativeCopy,
} from "./ads-helpers";
import { AudienceTagInput } from "./AudienceTagInput";
import { CreativePreviewCard } from "./CreativePreviewCard";

export interface LaunchCampaignPayload {
  name: string;
  platform: AdPlatform;
  objective: AdCampaign["objective"];
  status: "active" | "draft" | "pending_approval";
  mediaBudgetUsd: number;
  markupRate: number;
  managedFeeUsd: number;
  totalBudgetUsd: number;
  headline: string;
  bodyCopy: string;
  ctaText: string;
  landingPath: string;
  audienceTags: string[];
}

interface LaunchCampaignModalProps {
  open: boolean;
  onClose: () => void;
  companyName?: string;
  companyDomain?: string;
  onLaunch: (payload: LaunchCampaignPayload) => Promise<void>;
}

const PLATFORMS: AdPlatform[] = ["meta", "google", "x", "linkedin", "tiktok"];
const OBJECTIVES: AdCampaign["objective"][] = [
  "conversions",
  "leads",
  "traffic",
  "awareness",
];

export function LaunchCampaignModal({
  open,
  onClose,
  companyName = "Bullpen Demo",
  companyDomain = "polsia.app",
  onLaunch,
}: LaunchCampaignModalProps) {
  const [name, setName] = React.useState("");
  const [platform, setPlatform] = React.useState<AdPlatform>("meta");
  const [objective, setObjective] =
    React.useState<AdCampaign["objective"]>("conversions");
  const [mediaBudgetUsd, setMediaBudgetUsd] = React.useState(500);
  const [landingPath, setLandingPath] = React.useState("/pricing");
  const [audienceTags, setAudienceTags] = React.useState<string[]>([
    "SaaS Founders",
    "Indie Hackers",
    "US / Canada",
  ]);
  const [headline, setHeadline] = React.useState(
    "Stop busywork. Ship while you sleep."
  );
  const [bodyCopy, setBodyCopy] = React.useState(
    "Autonomous AI agents build, deploy, and run nightly checks for your company. Review proposals and just say yes."
  );
  const [ctaText, setCtaText] = React.useState("Start free");
  const [submittingMode, setSubmittingMode] = React.useState<
    "active" | "draft" | null
  >(null);
  const [error, setError] = React.useState<string | null>(null);

  const breakdown = React.useMemo(
    () => calculateAdBudgetBreakdown(mediaBudgetUsd, POLSIA_AD_MARKUP_RATE),
    [mediaBudgetUsd]
  );

  const estimate = React.useMemo(
    () => estimatePerformance(breakdown.mediaBudgetUsd, platform, objective),
    [breakdown.mediaBudgetUsd, platform, objective]
  );

  const handleRegenerateCreative = () => {
    const generated = generateAiCreativeCopy({
      name: name || `${PLATFORM_META[platform].label} Launch`,
      platform,
      objective,
      audienceTags,
      companyName,
    });
    setHeadline(generated.headline);
    setBodyCopy(generated.bodyCopy);
    setCtaText(generated.ctaText);
  };

  const resetForm = () => {
    setName("");
    setPlatform("meta");
    setObjective("conversions");
    setMediaBudgetUsd(500);
    setLandingPath("/pricing");
    setAudienceTags(["SaaS Founders", "Indie Hackers", "US / Canada"]);
    setHeadline("Stop busywork. Ship while you sleep.");
    setBodyCopy(
      "Autonomous AI agents build, deploy, and run nightly checks for your company. Review proposals and just say yes."
    );
    setCtaText("Start free");
    setError(null);
  };

  const handleSubmit = async (status: "active" | "draft") => {
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError("Give this campaign a name before launching.");
      return;
    }
    if (breakdown.mediaBudgetUsd < 50) {
      setError("Minimum media budget is $50.");
      return;
    }
    if (!headline.trim()) {
      setError("Headline copy is required.");
      return;
    }

    setError(null);
    setSubmittingMode(status);
    try {
      await onLaunch({
        name: trimmedName,
        platform,
        objective,
        status,
        mediaBudgetUsd: breakdown.mediaBudgetUsd,
        markupRate: POLSIA_AD_MARKUP_RATE,
        managedFeeUsd: breakdown.managedFeeUsd,
        totalBudgetUsd: breakdown.totalBudgetUsd,
        headline: headline.trim(),
        bodyCopy: bodyCopy.trim(),
        ctaText: ctaText.trim() || "Learn more",
        landingPath: landingPath.trim() || "/",
        audienceTags,
      });
      resetForm();
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save campaign."
      );
    } finally {
      setSubmittingMode(null);
    }
  };

  const sliderPercent = Math.min(
    100,
    Math.max(0, ((mediaBudgetUsd - 100) / (5000 - 100)) * 100)
  );

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      title="Launch campaign"
      description="Configure media budget, AI-generated creative, and audience tags. Bullpen charges a transparent 20% managed fee on top of media spend."
      footer={
        <>
          <Button
            variant="outline"
            onClick={onClose}
            disabled={submittingMode !== null}
          >
            Cancel
          </Button>
          <Button
            variant="secondary"
            loading={submittingMode === "draft"}
            disabled={submittingMode !== null && submittingMode !== "draft"}
            onClick={() => handleSubmit("draft")}
          >
            Save draft
          </Button>
          <Button
            variant="primary"
            leftIcon={<Rocket className="h-3.5 w-3.5" />}
            loading={submittingMode === "active"}
            disabled={submittingMode !== null && submittingMode !== "active"}
            onClick={() => handleSubmit("active")}
          >
            Launch · {formatCurrency(breakdown.totalBudgetUsd, { decimals: 0 })}
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Form Controls */}
        <div className="space-y-5 lg:col-span-7">
          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
              {error}
            </div>
          )}

          <Input
            label="Campaign name"
            placeholder="e.g. Q1 Founders Launch — Meta"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />

          {/* Platform & Objective */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Platform
              </label>
              <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5">
                {PLATFORMS.map((p) => {
                  const selected = platform === p;
                  return (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setPlatform(p)}
                      className={cx(
                        "rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer",
                        selected
                          ? "border-zinc-950 bg-zinc-950 text-white dark:border-zinc-50 dark:bg-zinc-50 dark:text-zinc-950"
                          : "border-zinc-200 bg-white text-zinc-600 hover:border-zinc-300 hover:text-zinc-950 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400"
                      )}
                    >
                      {PLATFORM_META[p].short}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="campaign-objective"
                className="text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                Objective
              </label>
              <select
                id="campaign-objective"
                value={objective}
                onChange={(e) =>
                  setObjective(e.target.value as AdCampaign["objective"])
                }
                className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-950 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/15 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-50"
              >
                {OBJECTIVES.map((obj) => (
                  <option key={obj} value={obj}>
                    {OBJECTIVE_LABELS[obj]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Budget Slider + 20% Bullpen Managed Fee Breakdown */}
          <div className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-900/50">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <label
                  htmlFor="media-budget-slider"
                  className="text-xs font-semibold text-zinc-950 dark:text-zinc-50"
                >
                  Media budget (monthly)
                </label>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  Paid directly to {PLATFORM_META[platform].label}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="font-mono text-sm text-zinc-400">$</span>
                <input
                  type="number"
                  min={50}
                  max={25000}
                  step={50}
                  value={mediaBudgetUsd}
                  onChange={(e) =>
                    setMediaBudgetUsd(Math.max(0, Number(e.target.value) || 0))
                  }
                  className="h-8 w-24 rounded-md border border-zinc-200 bg-white px-2 text-right font-mono text-sm font-semibold text-zinc-950 tabular-nums focus:border-zinc-400 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-50"
                  aria-label="Media budget in USD"
                />
              </div>
            </div>

            <div className="mt-4">
              <input
                id="media-budget-slider"
                type="range"
                min={100}
                max={5000}
                step={50}
                value={Math.min(5000, Math.max(100, mediaBudgetUsd))}
                onChange={(e) => setMediaBudgetUsd(Number(e.target.value))}
                style={{
                  background: `linear-gradient(to right, #0a0a0a 0%, #0a0a0a ${sliderPercent}%, #e4e4e7 ${sliderPercent}%, #e4e4e7 100%)`,
                }}
                className="h-2 w-full cursor-pointer appearance-none rounded-full accent-zinc-950 dark:accent-zinc-100"
              />
              <div className="mt-2 flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] text-zinc-400">$100</span>
                <div className="flex flex-wrap gap-1.5">
                  {BUDGET_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setMediaBudgetUsd(preset)}
                      className={cx(
                        "rounded-md border px-2 py-0.5 font-mono text-[11px] font-medium tabular-nums transition-colors cursor-pointer",
                        mediaBudgetUsd === preset
                          ? "border-zinc-950 bg-zinc-950 text-white dark:border-zinc-50 dark:bg-zinc-50 dark:text-zinc-950"
                          : "border-zinc-200 bg-white text-zinc-600 hover:border-zinc-300 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300"
                      )}
                    >
                      ${preset.toLocaleString()}
                    </button>
                  ))}
                </div>
                <span className="font-mono text-[10px] text-zinc-400">$5,000</span>
              </div>
            </div>

            {/* Crystal-clear 20% fee breakdown */}
            <div className="mt-4 space-y-2 border-t border-zinc-200/80 pt-3 font-mono text-xs tabular-nums dark:border-zinc-800">
              <div className="flex items-center justify-between text-zinc-600 dark:text-zinc-400">
                <span>Ad network media spend</span>
                <span className="font-medium text-zinc-950 dark:text-zinc-100">
                  {formatCurrency(breakdown.mediaBudgetUsd)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-zinc-600 dark:text-zinc-400">
                  Bullpen managed fee
                  <span className="rounded bg-orange-100 px-1.5 py-0.5 text-[10px] font-semibold text-[#E65100] dark:bg-orange-500/15 dark:text-[#F97316]">
                    20%
                  </span>
                </span>
                <span className="font-semibold text-[#E65100] dark:text-[#F97316]">
                  +{formatCurrency(breakdown.managedFeeUsd)}
                </span>
              </div>
              <div className="flex items-center justify-between border-t border-dashed border-zinc-300 pt-2 text-sm dark:border-zinc-700">
                <span className="font-sans text-xs font-semibold text-zinc-950 dark:text-zinc-50">
                  Total billed
                </span>
                <span className="font-semibold text-zinc-950 dark:text-zinc-50">
                  {formatCurrency(breakdown.totalBudgetUsd)}
                </span>
              </div>
            </div>
          </div>

          {/* Audience Targeting Tags */}
          <AudienceTagInput tags={audienceTags} onChange={setAudienceTags} />

          {/* AI Creative Copy Editor */}
          <div className="space-y-3 rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-zinc-950 dark:text-zinc-50">
                AI creative copy
              </span>
              <Button
                variant="outline"
                size="xs"
                leftIcon={<Sparkles className="h-3 w-3 text-[#F97316]" />}
                onClick={handleRegenerateCreative}
              >
                Regenerate copy
              </Button>
            </div>
            <Input
              label="Headline"
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              maxLength={90}
            />
            <Textarea
              label="Primary text"
              rows={3}
              value={bodyCopy}
              onChange={(e) => setBodyCopy(e.target.value)}
              maxLength={280}
            />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input
                label="CTA button label"
                value={ctaText}
                onChange={(e) => setCtaText(e.target.value)}
                maxLength={28}
              />
              <Input
                label="Landing path"
                value={landingPath}
                onChange={(e) => setLandingPath(e.target.value)}
                placeholder="/pricing"
              />
            </div>
          </div>
        </div>

        {/* Right: Live Preview + Forecast */}
        <div className="space-y-4 lg:col-span-5">
          <div className="lg:sticky lg:top-0 lg:space-y-4">
            <div>
              <p className="mb-2 text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">
                Live creative preview
              </p>
              <CreativePreviewCard
                platform={platform}
                brandName={companyName}
                domain={companyDomain}
                headline={headline}
                bodyCopy={bodyCopy}
                ctaText={ctaText}
                landingPath={landingPath}
                audienceTags={audienceTags}
                mediaBudgetUsd={breakdown.mediaBudgetUsd}
                managedFeeUsd={breakdown.managedFeeUsd}
                totalBudgetUsd={breakdown.totalBudgetUsd}
              />
            </div>

            <div className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-900/50">
              <p className="text-[11px] font-semibold tracking-wider text-zinc-500 uppercase">
                Estimated reach (media spend)
              </p>
              <div className="mt-3 grid grid-cols-3 gap-2 font-mono tabular-nums">
                <div>
                  <p className="text-[10px] text-zinc-400 uppercase">Impr.</p>
                  <p className="mt-0.5 text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                    {formatNumber(estimate.impressions, estimate.impressions >= 10000)}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-zinc-400 uppercase">Clicks</p>
                  <p className="mt-0.5 text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                    {formatNumber(estimate.clicks)}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-zinc-400 uppercase">Est. CTR</p>
                  <p className="mt-0.5 text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                    {formatPercent(estimate.ctr, 1)}
                  </p>
                </div>
              </div>
              <div className="mt-3 flex items-start gap-2 border-t border-zinc-200/80 pt-3 text-[11px] leading-relaxed text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-zinc-400" />
                <span>
                  Estimates are directional based on {PLATFORM_META[platform].label}{" "}
                  benchmarks. Bullpen&apos;s Nightshift loop tunes bids and pauses
                  underperforming variants automatically.
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
}
