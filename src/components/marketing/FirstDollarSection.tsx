import Link from "next/link";
import {
  ArrowRight,
  Briefcase,
  Building2,
  FileText,
  MapPin,
  RotateCcw,
  Store,
  Wallet,
} from "lucide-react";

const BUSINESS_MODELS = [
  {
    icon: MapPin,
    title: "Local Service",
    example: "Pressure washing, detailing, cleaning, lawn care",
    target: "$1,500–$4,000 / mo",
    description:
      "Fastest path to real cash. Sam builds your booking page and Maya reaches out to nearby homeowners and local businesses.",
    href: "/new?model=local_service",
  },
  {
    icon: Briefcase,
    title: "Productized Micro-Service",
    example: "Google profile tune-ups, monthly video edits, bookkeeping",
    target: "$1,200–$3,500 / mo",
    description:
      "Sell one clear monthly package at a fixed price. Clara handles client intake and follow-ups automatically.",
    href: "/new?model=micro_service",
  },
  {
    icon: FileText,
    title: "Digital Product",
    example: "Local templates, estimate kits, niche playbooks",
    target: "$800–$2,500 / mo",
    description:
      "Build once and sell online 24/7 with an instant payment link and zero inventory.",
    href: "/new?model=digital_product",
  },
  {
    icon: Store,
    title: "Local Directory",
    example: "Curated city guide with featured sponsor spots",
    target: "$1,000–$3,000 / mo",
    description:
      "List the best trusted businesses in your city and sell featured placement spots to local owners.",
    href: "/new?model=local_directory",
  },
];

export function FirstDollarSection() {
  return (
    <section
      id="models"
      className="border-b border-[#E6E4E0] bg-[#FAFAF9] py-20 sm:py-24"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="max-w-2xl">
          <h2 className="font-display text-3xl font-semibold tracking-[-0.03em] text-[#0F0F0E] sm:text-4xl">
            Built around proven ways to earn your first $1,000.
          </h2>
          <p className="mt-3 text-base leading-relaxed text-slate-600">
            Instead of vague startup advice, Bullpen focuses on 4 fast-cash business models — or
            plugs straight into your existing company.
          </p>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {BUSINESS_MODELS.map((model) => {
            const Icon = model.icon;
            return (
              <Link
                key={model.title}
                href={model.href}
                className="group flex flex-col justify-between rounded-2xl border border-[#E6E4E0] bg-white p-6 transition-all hover:border-[#0F0F0E] hover:shadow-[0_4px_16px_rgba(15,23,42,0.05)]"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FAFAF9] text-[#0F0F0E] transition-colors group-hover:bg-[#0F0F0E] group-hover:text-white">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700">
                      {model.target}
                    </span>
                  </div>

                  <h3 className="mt-4 text-base font-semibold text-[#0F0F0E]">
                    {model.title}
                  </h3>
                  <p className="mt-1 text-xs font-medium text-slate-500">
                    {model.example}
                  </p>
                  <p className="mt-3 text-xs leading-relaxed text-slate-600">
                    {model.description}
                  </p>
                </div>

                <div className="mt-5 inline-flex items-center gap-1 text-xs font-medium text-[#0F0F0E]">
                  <span>Validate in your city</span>
                  <ArrowRight
                    className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </div>
              </Link>
            );
          })}
        </div>

        {/* Existing Business banner */}
        <div className="mt-5 flex flex-col items-start justify-between gap-4 rounded-2xl border border-[#E6E4E0] bg-white p-6 sm:flex-row sm:items-center">
          <div className="flex items-start gap-4">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-[#0F0F0E]">
              <Building2 className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h3 className="text-base font-semibold text-[#0F0F0E]">
                Already run an existing business?
              </h3>
              <p className="mt-1 text-sm text-slate-600">
                Paste your website link during setup. Your 6 AI employees will find fresh local
                leads, sharpen your landing page, and handle customer follow-ups.
              </p>
            </div>
          </div>
          <Link
            href="/new?mode=grow"
            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl border border-[#E6E4E0] bg-[#FAFAF9] px-4 text-sm font-medium text-[#0F0F0E] transition-colors hover:border-[#0F0F0E] hover:bg-white"
          >
            Grow my business
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        {/* Guarantees + Real Ledger Snippet */}
        <div className="mt-10 grid gap-5 lg:grid-cols-12">
          <div className="surface-card rounded-2xl border-emerald-200/80 p-6 sm:p-7 lg:col-span-7">
            <div className="flex items-start gap-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70">
                <RotateCcw className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h3 className="font-display text-lg font-semibold tracking-[-0.02em] text-[#0F0F0E]">
                  100% Auto-Refund No-Burn Guarantee
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                  If any AI task fails, breaks, or produces an incomplete result, 100% of those
                  credits are automatically refunded to your balance. You only pay for verified work.
                </p>
              </div>
            </div>

            {/* Real Compact Credit Ledger Snippet */}
            <div className="mt-5 overflow-hidden rounded-xl border border-[#E6E4E0] bg-[#FAFAF9]">
              <div className="flex items-center justify-between border-b border-[#E6E4E0] bg-white px-3.5 py-2 text-[11px] font-medium text-slate-500">
                <span>Live Credit Ledger</span>
                <span className="tabular-nums text-emerald-700">Auto-protected</span>
              </div>
              <div className="divide-y divide-[#E6E4E0]/80 text-xs">
                <div className="flex items-center justify-between px-3.5 py-2.5">
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-violet-500" aria-hidden="true" />
                    <span className="font-medium text-[#0F0F0E]">Sam · Mobile checkout update</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700">
                      Verified ✓
                    </span>
                    <span className="font-semibold text-[#0F0F0E] tabular-nums">-4 cr</span>
                  </div>
                </div>
                <div className="flex items-center justify-between bg-rose-50/45 px-3.5 py-2.5">
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-amber-500" aria-hidden="true" />
                    <span className="font-medium text-[#0F0F0E]">Maya · Directory submission check</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-medium text-rose-700">
                      Auto-Refunded
                    </span>
                    <span className="font-semibold text-rose-700 tabular-nums">+4 cr</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="surface-card flex flex-col justify-between rounded-2xl p-6 sm:p-7 lg:col-span-5">
            <div className="flex items-start gap-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-700 ring-1 ring-sky-200/70">
                <Wallet className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h3 className="font-display text-lg font-semibold tracking-[-0.02em] text-[#0F0F0E]">
                  0% Revenue Share — Keep Every Dollar
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                  We never take a percentage of your customer payments. Your revenue goes straight
                  into your bank account from day one.
                </p>
              </div>
            </div>

            <div className="mt-6 rounded-xl border border-[#E6E4E0] bg-[#FAFAF9] p-4">
              <div className="flex items-baseline justify-between">
                <span className="text-xs text-slate-500">Example monthly customer sales</span>
                <span className="text-base font-semibold text-[#0F0F0E] tabular-nums">$2,400</span>
              </div>
              <div className="mt-2 flex items-baseline justify-between border-t border-[#E6E4E0] pt-2">
                <span className="text-xs text-slate-500">Bullpen revenue cut</span>
                <span className="text-base font-semibold text-emerald-700 tabular-nums">$0.00</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
