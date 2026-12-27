import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";

const TEASER_PLANS = [
  {
    name: "Free / Sandbox",
    price: "$0",
    period: "forever",
    credits: "10 credits · 1 company",
    recommended: false,
    points: ["Local idea validator", "Live preview website", "100% auto-refund guarantee"],
  },
  {
    name: "Starter",
    price: "$19",
    period: "/ mo",
    credits: "60 credits · 1 company",
    recommended: false,
    points: ["Daily prospect outreach", "Customer inbox replies", "0% revenue share"],
  },
  {
    name: "Founder",
    price: "$49",
    period: "/ mo",
    credits: "200 credits · 3 companies",
    recommended: true,
    points: ["Run up to 3 businesses", "Simple local ad campaigns", "Overnight progress briefs"],
  },
  {
    name: "Studio / Agency",
    price: "$149",
    period: "/ mo",
    credits: "750 credits · 10 companies",
    recommended: false,
    points: ["Up to 10 active businesses", "Fastest team queue", "Priority founder support"],
  },
];

export function PricingTeaser() {
  return (
    <section
      id="pricing"
      className="border-b border-[#E6E4E0] bg-white py-20 sm:py-24"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="max-w-2xl">
            <h2 className="font-display text-3xl font-semibold tracking-[-0.03em] text-[#0F0F0E] sm:text-4xl">
              Start free. Keep 100% of what you earn.
            </h2>
            <p className="mt-3 text-base text-slate-600">
              Flat monthly plans, optional credit packs ($15 / $45 / $120), 0% revenue share, and
              100% automatic refunds on failed tasks.
            </p>
          </div>
          <Link
            href="/pricing"
            className="inline-flex shrink-0 items-center gap-1.5 text-sm font-medium text-[#0F0F0E] transition-colors hover:text-slate-600"
          >
            Compare all plans &amp; calculator
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {TEASER_PLANS.map((plan) => (
            <div
              key={plan.name}
              className={`flex flex-col justify-between rounded-2xl border p-6 transition-all ${
                plan.recommended
                  ? "border-[#0F0F0E] bg-white shadow-[0_8px_28px_-8px_rgba(15,23,42,0.12)] ring-1 ring-[#0F0F0E]"
                  : "border-[#E6E4E0] bg-[#FAFAF9]/70"
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[#0F0F0E]">{plan.name}</h3>
                  {plan.recommended && (
                    <span className="rounded-full bg-[#0F0F0E] px-2 py-0.5 text-[10px] font-medium text-white">
                      Recommended
                    </span>
                  )}
                </div>

                <div className="mt-4 flex items-baseline gap-1">
                  <span className="text-3xl font-semibold tracking-tight text-[#0F0F0E] tabular-nums">
                    {plan.price}
                  </span>
                  <span className="text-xs text-slate-500">{plan.period}</span>
                </div>
                <p className="mt-1 text-xs font-medium text-slate-600">{plan.credits}</p>

                <ul className="mt-5 space-y-2 border-t border-[#E6E4E0] pt-4">
                  {plan.points.map((pt) => (
                    <li
                      key={pt}
                      className="flex items-center gap-2 text-xs text-slate-700"
                    >
                      <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <Link
                href={plan.name === "Free / Sandbox" ? "/new" : "/pricing"}
                className={`mt-6 inline-flex h-10 w-full items-center justify-center rounded-xl text-xs font-medium transition-colors ${
                  plan.recommended
                    ? "bg-[#0F0F0E] text-white hover:bg-slate-800"
                    : "border border-[#E6E4E0] bg-white text-[#0F0F0E] hover:bg-[#FAFAF9]"
                }`}
              >
                {plan.name === "Free / Sandbox" ? "Start free" : "See plan details"}
              </Link>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
