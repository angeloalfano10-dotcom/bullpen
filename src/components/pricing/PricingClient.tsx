"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  Minus,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Wallet,
} from "lucide-react";
import {
  COMPARISON_GROUPS,
  CREDIT_BUNDLES,
  SUBSCRIPTION_TIERS,
  formatUsd,
  type PricingPlanId,
} from "./pricingData";
import { PricingCalculator } from "./PricingCalculator";
import { PricingFaq } from "./PricingFaq";

function renderCellValue(val: string | boolean) {
  if (val === true) {
    return (
      <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
        <Check className="h-3.5 w-3.5" aria-label="Included" />
      </span>
    );
  }
  if (val === false) {
    return <Minus className="mx-auto h-3.5 w-3.5 text-slate-300" aria-label="Not included" />;
  }
  return <span className="text-xs font-medium text-slate-700 tabular-nums">{val}</span>;
}

export function PricingClient() {
  const [selectedTier, setSelectedTier] = React.useState<PricingPlanId>("founder");
  const [selectedPackId, setSelectedPackId] = React.useState<string | null>(null);

  const handleSelectPack = (packId: string) => {
    setSelectedPackId(packId);
    const el = document.getElementById("calculator");
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="mx-auto max-w-6xl space-y-24 px-4 py-14 sm:px-6 sm:py-20">
      {/* Hero */}
      <section className="max-w-3xl">
        <div className="mb-5 inline-flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-800">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            100% Auto-Refund Guarantee
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E6E4E0] bg-white px-3 py-1 text-xs font-medium text-slate-600">
            0% revenue share · Keep every dollar
          </span>
        </div>

        <h1 className="font-display text-4xl font-semibold tracking-[-0.03em] text-[#0F0F0E] sm:text-5xl">
          Simple plans built to pay for themselves.
        </h1>

        <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
          Start free with 10 credits. Chat with your 6 AI employees for $0, keep 100% of your
          sales, and get an automatic refund anytime a task fails.
        </p>

        <div className="mt-7 flex flex-wrap items-center gap-3">
          <Link
            href="/new"
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#0F0F0E] px-5 text-sm font-medium text-white transition-colors hover:bg-slate-800"
          >
            Start in 90 seconds — Free
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <a
            href="#calculator"
            className="inline-flex h-11 items-center gap-2 rounded-xl border border-[#E6E4E0] bg-white px-5 text-sm font-medium text-[#0F0F0E] transition-colors hover:bg-[#FAFAF9]"
          >
            Estimate monthly cost
          </a>
        </div>
      </section>

      {/* 4 Subscription Tiers */}
      <section id="plans" className="scroll-mt-24">
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
          {SUBSCRIPTION_TIERS.map((tier) => {
            const isRecommended = Boolean(tier.recommended);
            return (
              <div
                key={tier.id}
                className={`flex flex-col justify-between rounded-2xl border bg-white p-6 transition-shadow ${
                  isRecommended
                    ? "border-[#0F0F0E] ring-1 ring-[#0F0F0E] shadow-[0_8px_24px_rgba(15,23,42,0.06)]"
                    : "border-[#E6E4E0] shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-base font-semibold text-[#0F0F0E]">
                      {tier.name}
                    </h2>
                    {isRecommended && (
                      <span className="rounded-full bg-[#0F0F0E] px-2.5 py-0.5 text-[11px] font-medium text-white">
                        Recommended
                      </span>
                    )}
                  </div>

                  <p className="mt-1 text-xs text-slate-500">{tier.tagline}</p>

                  <div className="mt-5 flex items-baseline gap-1">
                    <span className="text-4xl font-semibold tracking-tight text-[#0F0F0E] tabular-nums">
                      {formatUsd(tier.priceMonthly)}
                    </span>
                    <span className="text-sm text-slate-500">
                      {tier.priceMonthly === 0 ? "forever" : "/ mo"}
                    </span>
                  </div>

                  <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg bg-[#FAFAF9] px-2.5 py-1 text-xs font-medium text-slate-700 tabular-nums">
                    <Sparkles className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
                    <span>
                      {tier.includedCredits} credits · {tier.companies}{" "}
                      {tier.companies === 1 ? "company" : "companies"}
                    </span>
                  </div>

                  <p className="mt-4 text-xs leading-relaxed text-slate-600">
                    {tier.description}
                  </p>

                  <ul className="mt-5 space-y-2.5 border-t border-[#E6E4E0] pt-5">
                    {tier.features.map((feat) => (
                      <li
                        key={feat}
                        className="flex items-start gap-2 text-xs leading-relaxed text-slate-700"
                      >
                        <Check
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600"
                          aria-hidden="true"
                        />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-7">
                  <Link
                    href={tier.ctaHref}
                    className={`inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl text-sm font-medium transition-colors ${
                      isRecommended
                        ? "bg-[#0F0F0E] text-white hover:bg-slate-800"
                        : "border border-[#E6E4E0] bg-white text-[#0F0F0E] hover:bg-[#FAFAF9]"
                    }`}
                  >
                    {tier.ctaLabel}
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* No-Burn Guarantee & 0% Revenue Share */}
      <section id="guarantees" className="scroll-mt-24">
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div className="rounded-2xl border border-[#E6E4E0] bg-white p-7">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <RotateCcw className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="mt-4 text-xl font-semibold tracking-tight text-[#0F0F0E]">
              No-Burn Guarantee: 100% Auto-Refund
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Other AI tools burn your balance when a task gets stuck or produces junk. On
              Bullpen, if any task fails, breaks, or cannot complete, we refund 100% of those
              credits automatically — no support ticket required.
            </p>
            <div className="mt-4 rounded-xl border border-emerald-100 bg-emerald-50/60 px-4 py-3 text-xs font-medium text-emerald-900">
              Every refunded credit is logged transparently in your Money &amp; Credits page.
            </div>
          </div>

          <div className="rounded-2xl border border-[#E6E4E0] bg-white p-7">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
              <Wallet className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="mt-4 text-xl font-semibold tracking-tight text-[#0F0F0E]">
              0% Revenue Share — Keep 100% of Sales
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Your business belongs to you. When customers pay through your payment link or
              book your services, Bullpen takes $0. You never share a percentage of your revenue
              as you grow.
            </p>
            <div className="mt-4 rounded-xl border border-[#E6E4E0] bg-[#FAFAF9] px-4 py-3 text-xs font-medium text-slate-700">
              Example: On $2,000 in monthly customer sales, Bullpen&apos;s cut is $0.00.
            </div>
          </div>
        </div>
      </section>

      {/* Credit Packs ($15 / $45 / $120) */}
      <section id="credits" className="scroll-mt-24">
        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h2 className="font-display text-3xl font-semibold tracking-[-0.03em] text-[#0F0F0E] sm:text-4xl">
              Need extra fuel? Top up anytime.
            </h2>
            <p className="mt-2 max-w-xl text-sm text-slate-600">
              Credit packs never expire. Your monthly plan credits are always used first, and
              pack credits roll over indefinitely.
            </p>
          </div>
          <span className="text-xs font-medium text-slate-500">
            Available on every plan
          </span>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {CREDIT_BUNDLES.map((pack) => {
            const active = selectedPackId === pack.id;
            return (
              <div
                key={pack.id}
                className={`flex flex-col justify-between rounded-2xl border bg-white p-6 transition-all ${
                  active
                    ? "border-emerald-600 ring-1 ring-emerald-600"
                    : pack.popular
                      ? "border-[#0F0F0E]"
                      : "border-[#E6E4E0]"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-base font-semibold text-[#0F0F0E]">
                      {pack.name}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                        pack.popular
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-[#FAFAF9] text-slate-600"
                      }`}
                    >
                      Save {pack.savingsPercent}%
                    </span>
                  </div>

                  <div className="mt-4 flex items-baseline gap-2">
                    <span className="text-3xl font-semibold tracking-tight text-[#0F0F0E] tabular-nums">
                      {formatUsd(pack.priceUsd)}
                    </span>
                    <span className="text-xs text-slate-500">one-time</span>
                  </div>

                  <p className="mt-1 text-xs font-medium text-slate-600 tabular-nums">
                    {pack.credits.toLocaleString()} credits · {formatUsd(pack.pricePerCredit, 2)} per credit
                  </p>
                  <p className="mt-3 text-xs leading-relaxed text-slate-600">
                    {pack.description}
                  </p>
                </div>

                <div className="mt-6 flex flex-col gap-2">
                  <Link
                    href={`/dashboard/billing?pack=${pack.id}`}
                    className="inline-flex h-10 w-full items-center justify-center rounded-xl bg-[#0F0F0E] text-xs font-medium text-white transition-colors hover:bg-slate-800"
                  >
                    Buy {pack.name}
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleSelectPack(pack.id)}
                    className="h-8 w-full cursor-pointer rounded-lg text-xs font-medium text-slate-500 transition-colors hover:bg-[#FAFAF9] hover:text-[#0F0F0E]"
                  >
                    {active ? "Selected in estimator" : "Preview in estimator"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Interactive Calculator */}
      <PricingCalculator
        selectedTier={selectedTier}
        onTierChange={setSelectedTier}
        selectedPackId={selectedPackId}
        onClearPackOverride={() => setSelectedPackId(null)}
      />

      {/* Comparison Table */}
      <section id="compare" className="scroll-mt-24">
        <div className="mb-8 max-w-2xl">
          <h2 className="font-display text-3xl font-semibold tracking-[-0.03em] text-[#0F0F0E] sm:text-4xl">
            Compare everything side by side.
          </h2>
        </div>

        <div className="overflow-hidden rounded-2xl border border-[#E6E4E0] bg-white">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#E6E4E0] bg-[#FAFAF9]">
                  <th className="w-[36%] px-5 py-4 font-semibold text-[#0F0F0E]">
                    What&apos;s included
                  </th>
                  <th className="px-4 py-4 text-center font-semibold text-[#0F0F0E]">
                    Free
                    <span className="mt-0.5 block text-xs font-normal text-slate-500">$0</span>
                  </th>
                  <th className="px-4 py-4 text-center font-semibold text-[#0F0F0E]">
                    Starter
                    <span className="mt-0.5 block text-xs font-normal text-slate-500">$19/mo</span>
                  </th>
                  <th className="px-4 py-4 text-center font-semibold text-[#0F0F0E]">
                    Founder
                    <span className="mt-0.5 block text-xs font-normal text-emerald-700">$49/mo</span>
                  </th>
                  <th className="px-4 py-4 text-center font-semibold text-[#0F0F0E]">
                    Studio
                    <span className="mt-0.5 block text-xs font-normal text-slate-500">$149/mo</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {COMPARISON_GROUPS.map((group) => (
                  <React.Fragment key={group.group}>
                    <tr className="border-y border-[#E6E4E0] bg-[#FAFAF9]/70">
                      <td
                        colSpan={5}
                        className="px-5 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500"
                      >
                        {group.group}
                      </td>
                    </tr>
                    {group.rows.map((row) => (
                      <tr
                        key={row.feature}
                        className="border-b border-[#E6E4E0]/60 last:border-b-0"
                      >
                        <td className="px-5 py-3.5 text-slate-700">
                          <span>{row.feature}</span>
                          {row.note && (
                            <span className="mt-0.5 block text-xs text-slate-500">
                              {row.note}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-center">
                          {renderCellValue(row.free)}
                        </td>
                        <td className="px-4 py-3.5 text-center">
                          {renderCellValue(row.starter)}
                        </td>
                        <td className="bg-[#FAFAF9]/50 px-4 py-3.5 text-center">
                          {renderCellValue(row.founder)}
                        </td>
                        <td className="px-4 py-3.5 text-center">
                          {renderCellValue(row.studio)}
                        </td>
                      </tr>
                    ))}
                  </React.Fragment>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <PricingFaq />

      {/* Bottom CTA */}
      <section className="surface-elevated hero-canvas overflow-hidden rounded-3xl px-6 py-12 text-center sm:px-12 sm:py-16">
        <h2 className="font-display text-3xl font-semibold tracking-[-0.03em] text-[#0F0F0E] sm:text-4xl">
          Launch your business in 90 seconds.
        </h2>
        <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-slate-600">
          Start on the Free plan with 10 credits. Get 3 locally validated business ideas from
          Marcus and your first live website today.
        </p>
        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/new"
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#0F0F0E] px-6 text-sm font-medium text-white transition-colors hover:bg-slate-800"
          >
            Start in 90 seconds — Free
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Link
            href="/dashboard"
            className="inline-flex h-11 items-center gap-2 rounded-xl border border-[#E6E4E0] bg-[#FAFAF9] px-6 text-sm font-medium text-[#0F0F0E] transition-colors hover:bg-slate-100"
          >
            See live workspace
          </Link>
        </div>
      </section>
    </div>
  );
}
