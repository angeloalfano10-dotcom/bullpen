"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Calculator, ShieldCheck, Sparkles } from "lucide-react";
import {
  CREDIT_BUNDLES,
  SUBSCRIPTION_TIERS,
  formatUsd,
  recommendCreditPack,
  type PricingPlanId,
} from "./pricingData";

interface PricingCalculatorProps {
  selectedTier: PricingPlanId;
  onTierChange: (tier: PricingPlanId) => void;
  selectedPackId: string | null;
  onClearPackOverride: () => void;
}

export function PricingCalculator({
  selectedTier,
  onTierChange,
  selectedPackId,
  onClearPackOverride,
}: PricingCalculatorProps) {
  const [monthlyTasks, setMonthlyTasks] = React.useState(180);
  const [expectedRevenue, setExpectedRevenue] = React.useState(2500);

  const tier =
    SUBSCRIPTION_TIERS.find((t) => t.id === selectedTier) ?? SUBSCRIPTION_TIERS[2];

  const overridePack = selectedPackId
    ? CREDIT_BUNDLES.find((b) => b.id === selectedPackId) ?? null
    : null;

  React.useEffect(() => {
    if (overridePack) {
      setMonthlyTasks(tier.includedCredits + overridePack.credits);
    }
  }, [overridePack, tier.includedCredits]);

  const extraCreditsNeeded = Math.max(0, monthlyTasks - tier.includedCredits);
  const recommended = overridePack
    ? {
        pack: overridePack,
        packCount: 1,
        totalPackCredits: overridePack.credits,
        totalPackCost: overridePack.priceUsd,
      }
    : recommendCreditPack(extraCreditsNeeded);

  const totalPackCredits = recommended.totalPackCredits;
  const totalPackCost = recommended.totalPackCost;
  const totalCreditsAvailable = tier.includedCredits + totalPackCredits;
  const totalMonthlyCost = tier.priceMonthly + totalPackCost;

  return (
    <section id="calculator" className="scroll-mt-24">
      <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="mb-2 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
            <Calculator className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
            <span>Monthly Cost Estimator</span>
          </div>
          <h2 className="text-3xl font-semibold tracking-tight text-[#0F0F0E] sm:text-4xl">
            See your exact monthly total.
          </h2>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-slate-600">
            Pick a plan and slide your expected workload. Because Bullpen takes 0% revenue share,
            you keep every dollar you earn.
          </p>
        </div>

        {selectedPackId && (
          <button
            type="button"
            onClick={onClearPackOverride}
            className="self-start rounded-lg border border-[#E6E4E0] bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-[#FAFAF9] hover:text-[#0F0F0E] cursor-pointer"
          >
            Reset pack selection
          </button>
        )}
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#E6E4E0] bg-white shadow-[0_1px_3px_rgba(15,23,42,0.03)]">
        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Controls */}
          <div className="space-y-8 p-6 sm:p-8 lg:col-span-7">
            <div>
              <div className="mb-3 flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  1. Choose your plan
                </span>
                <span className="text-xs font-medium text-slate-600 tabular-nums">
                  {tier.includedCredits} credits included
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {SUBSCRIPTION_TIERS.map((t) => {
                  const active = t.id === selectedTier;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        onClearPackOverride();
                        onTierChange(t.id);
                      }}
                      className={`cursor-pointer rounded-xl border px-3 py-2.5 text-left transition-colors ${
                        active
                          ? "border-[#0F0F0E] bg-[#0F0F0E] text-white"
                          : "border-[#E6E4E0] bg-[#FAFAF9] text-[#0F0F0E] hover:border-slate-300"
                      }`}
                    >
                      <div className="text-xs font-semibold">{t.name.split(" / ")[0]}</div>
                      <div
                        className={`mt-0.5 text-xs tabular-nums ${
                          active ? "text-slate-300" : "text-slate-500"
                        }`}
                      >
                        {formatUsd(t.priceMonthly)}/mo
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="mb-2 flex items-baseline justify-between gap-2">
                <label
                  htmlFor="calc-tasks"
                  className="text-xs font-semibold uppercase tracking-wider text-slate-500"
                >
                  2. Monthly tasks approved
                </label>
                <span className="text-lg font-semibold text-[#0F0F0E] tabular-nums">
                  {monthlyTasks.toLocaleString()} credits
                </span>
              </div>
              <input
                id="calc-tasks"
                type="range"
                min={10}
                max={1000}
                step={10}
                value={monthlyTasks}
                onChange={(e) => {
                  onClearPackOverride();
                  setMonthlyTasks(Number(e.target.value));
                }}
                className="h-2 w-full cursor-pointer appearance-none rounded-full bg-slate-200 accent-[#0F0F0E]"
              />
              <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
                <span>10</span>
                <span className="tabular-nums">
                  {extraCreditsNeeded === 0
                    ? `Fits inside ${tier.name}`
                    : `+${extraCreditsNeeded} extra → ${
                        recommended.pack
                          ? `${recommended.packCount > 1 ? `${recommended.packCount}× ` : ""}${recommended.pack.name} (${formatUsd(totalPackCost)})`
                          : "None"
                      }`}
                </span>
                <span>1,000</span>
              </div>
            </div>

            <div>
              <div className="mb-2 flex items-baseline justify-between gap-2">
                <label
                  htmlFor="calc-revenue"
                  className="text-xs font-semibold uppercase tracking-wider text-slate-500"
                >
                  3. Expected monthly customer sales
                </label>
                <span className="text-lg font-semibold text-[#0F0F0E] tabular-nums">
                  {formatUsd(expectedRevenue)}/mo
                </span>
              </div>
              <input
                id="calc-revenue"
                type="range"
                min={0}
                max={15000}
                step={250}
                value={expectedRevenue}
                onChange={(e) => setExpectedRevenue(Number(e.target.value))}
                className="h-2 w-full cursor-pointer appearance-none rounded-full bg-slate-200 accent-emerald-600"
              />
              <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
                <span>$0</span>
                <span className="font-medium text-emerald-700">
                  Bullpen takes $0 (0% revenue share)
                </span>
                <span>$15,000</span>
              </div>
            </div>
          </div>

          {/* Summary Card */}
          <div className="flex flex-col justify-between border-t border-[#E6E4E0] bg-[#FAFAF9] p-6 sm:p-8 lg:col-span-5 lg:border-l lg:border-t-0">
            <div>
              <div className="flex items-center justify-between border-b border-[#E6E4E0] pb-4">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Your Estimate
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  0% rev share
                </span>
              </div>

              <div className="mt-5 space-y-3 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">
                    {tier.name} ({tier.includedCredits} credits)
                  </span>
                  <span className="font-medium text-[#0F0F0E] tabular-nums">
                    {formatUsd(tier.priceMonthly)}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-slate-600">
                    {recommended.pack
                      ? `${recommended.packCount > 1 ? `${recommended.packCount}× ` : ""}${recommended.pack.name} (+${totalPackCredits} cr)`
                      : "Extra credit packs"}
                  </span>
                  <span className="font-medium text-[#0F0F0E] tabular-nums">
                    {formatUsd(totalPackCost)}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Bullpen revenue cut (0%)</span>
                  <span className="font-medium text-emerald-700 tabular-nums">$0</span>
                </div>
              </div>

              <div className="mt-6 border-t border-[#E6E4E0] pt-5">
                <div className="flex items-baseline justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Estimated Bullpen cost
                  </span>
                  <span className="text-3xl font-semibold tracking-tight text-[#0F0F0E] tabular-nums">
                    {formatUsd(totalMonthlyCost)}
                    <span className="text-sm font-normal text-slate-500">/mo</span>
                  </span>
                </div>
                <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
                  {totalCreditsAvailable.toLocaleString()} total credits available · You keep{" "}
                  <span className="font-semibold text-[#0F0F0E]">
                    {formatUsd(expectedRevenue)}
                  </span>{" "}
                  of your sales
                </p>
              </div>
            </div>

            <div className="mt-6 space-y-2.5">
              <Link
                href={tier.ctaHref}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#0F0F0E] px-5 text-sm font-medium text-white transition-colors hover:bg-slate-800"
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                <span>Start with {tier.name.split(" / ")[0]}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <p className="text-center text-xs text-slate-500">
                100% automatic refund if any task fails. Cancel anytime.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
