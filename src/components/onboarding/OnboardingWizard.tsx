"use client";

import * as React from "react";
import Link from "next/link";
import { LogoMark } from "@/components/brand/Logo";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Building2,
  Check,
  CheckCircle2,
  DollarSign,
  FileText,
  Globe,
  Loader2,
  MapPin,
  Rocket,
  ShieldCheck,
  Store,
  TrendingUp,
  Users,
} from "lucide-react";
import type {
  ValidatedIdea,
  ValidateResponse,
  ValidatorBudget,
  ValidatorMode,
  ValidatorModel,
} from "@/types/polsia";

type WizardStep = 1 | 2 | 3 | 4;

const BUDGET_OPTIONS: { value: ValidatorBudget; label: string; desc: string }[] = [
  {
    value: "$0 outreach only",
    label: "$0 outreach only",
    desc: "Free personal outreach & organic local leads",
  },
  {
    value: "Under $200",
    label: "Under $200",
    desc: "Small neighborhood test ads + fast outreach",
  },
  {
    value: "$500+",
    label: "$500+",
    desc: "Faster paid lead flow + full growth engine",
  },
];

const MODEL_OPTIONS: {
  id: ValidatorModel;
  label: string;
  desc: string;
  icon: typeof MapPin;
}[] = [
  {
    id: "local_service",
    label: "Local Service",
    desc: "Detailing, pressure washing, cleaning, home care",
    icon: MapPin,
  },
  {
    id: "micro_service",
    label: "Productized Micro-Service",
    desc: "Fixed-price monthly help for local businesses",
    icon: Briefcase,
  },
  {
    id: "digital_product",
    label: "Digital Product",
    desc: "Templates, playbooks, or kits sold online 24/7",
    icon: FileText,
  },
  {
    id: "local_directory",
    label: "Local Directory",
    desc: "Curated city guide with featured sponsor listings",
    icon: Store,
  },
];

const QUICK_CITIES = [
  { city: "Austin", country: "United States" },
  { city: "Miami", country: "United States" },
  { city: "Denver", country: "United States" },
  { city: "London", country: "United Kingdom" },
  { city: "Toronto", country: "Canada" },
];

const PROVISIONING_MILESTONES = [
  {
    id: "site",
    employee: "Sam",
    dotColor: "#8B5CF6",
    label: "Website live on your Bullpen subdomain",
    detail: "Mobile-ready homepage with clear local offer and instant quote form",
    atPercent: 25,
  },
  {
    id: "payment",
    employee: "Sam & John",
    dotColor: "#64748B",
    label: "Lead capture form + payment link ready",
    detail: "Accept deposits & bookings immediately with 0% Bullpen revenue share",
    atPercent: 52,
  },
  {
    id: "prospects",
    employee: "Marcus & Maya",
    dotColor: "#0EA5E9",
    label: "10 real local prospects found",
    detail: "Who to sell to in your city, with sources where found",
    atPercent: 78,
  },
  {
    id: "approvals",
    employee: "Elena",
    dotColor: "#6366F1",
    label: "First 3 Approval Cards queued",
    detail: "Ready for your 1-tap review in Today's workspace",
    atPercent: 100,
  },
];

export function OnboardingWizard() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const initialModeParam = searchParams.get("mode")?.toLowerCase();
  const initialModelParam = searchParams.get("model")?.toLowerCase() as ValidatorModel | undefined;
  const initialPromptParam = searchParams.get("prompt")?.trim() ?? "";

  const [step, setStep] = React.useState<WizardStep>(
    initialModeParam === "grow" || initialModelParam || initialPromptParam ? 2 : 1
  );

  // Step 1 & 2 state
  const [mode, setMode] = React.useState<ValidatorMode>(
    initialModeParam === "grow" ? "existing" : "new"
  );
  const [city, setCity] = React.useState("Austin");
  const [country, setCountry] = React.useState("United States");
  const [budget, setBudget] = React.useState<ValidatorBudget>("$0 outreach only");
  const [vibe, setVibe] = React.useState<ValidatorModel>(
    initialModelParam &&
      ["local_service", "micro_service", "digital_product", "local_directory"].includes(
        initialModelParam
      )
      ? initialModelParam
      : "local_service"
  );
  const [customIdea, setCustomIdea] = React.useState(initialPromptParam);
  const [existingUrl, setExistingUrl] = React.useState("");
  const [existingSummary, setExistingSummary] = React.useState(initialPromptParam);

  // Step 3 state
  const [isValidating, setIsValidating] = React.useState(false);
  const [validateError, setValidateError] = React.useState<string | null>(null);
  const [validationResult, setValidationResult] = React.useState<ValidateResponse | null>(null);
  const [selectedIdea, setSelectedIdea] = React.useState<ValidatedIdea | null>(null);

  // Step 4 provisioning state
  const [progress, setProgress] = React.useState(0);
  const [provisionedDomain, setProvisionedDomain] = React.useState<string | null>(null);
  const [provisionedName, setProvisionedName] = React.useState<string | null>(null);
  const [provisionError, setProvisionError] = React.useState<string | null>(null);
  const [provisionApiDone, setProvisionApiDone] = React.useState(false);

  const handleSelectPath = (nextMode: ValidatorMode) => {
    setMode(nextMode);
    setStep(2);
  };

  async function handleValidateSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleanCity = city.trim();
    const cleanCountry = country.trim() || "United States";
    if (!cleanCity) {
      setValidateError("Please enter your city so Marcus can check real local demand.");
      return;
    }

    setValidateError(null);
    setIsValidating(true);

    try {
      const payload = {
        city: cleanCity,
        country: cleanCountry,
        budget,
        mode,
        vibe:
          mode === "existing"
            ? "existing_business"
            : customIdea.trim()
              ? customIdea.trim()
              : vibe,
        model: mode === "existing" ? "existing_business" : vibe,
        existingBusinessSummary:
          mode === "existing"
            ? [existingUrl.trim(), existingSummary.trim()].filter(Boolean).join(" — ")
            : customIdea.trim() || undefined,
      };

      const res = await fetch("/api/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.data) {
        throw new Error(json?.error || "Marcus couldn't score ideas right now. Please try again.");
      }

      setValidationResult(json.data as ValidateResponse);
      setStep(3);
    } catch (err) {
      setValidateError(
        err instanceof Error ? err.message : "Could not validate ideas. Please try again."
      );
    } finally {
      setIsValidating(false);
    }
  }

  async function handleBuildIdea(idea: ValidatedIdea) {
    setSelectedIdea(idea);
    setStep(4);
    setProgress(8);
    setProvisionError(null);
    setProvisionApiDone(false);
    setProvisionedName(idea.name);

    try {
      const promptParts = [
        `${idea.name} in ${city.trim()}, ${country.trim() || "United States"}.`,
        idea.tagline,
        `Offer: ${idea.offerAndPrice}.`,
        `Target: ${idea.monthOneTarget}.`,
      ];

      const res = await fetch("/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: promptParts.join(" "),
          companyName: idea.name,
          tagline: idea.tagline,
          industry: idea.modelLabel,
          tier: "starter",
          approvedActions: idea.dayOneApprovals.map((a) => ({
            title: a.title,
            agentName: a.agentName,
            summary: a.why,
            proposedAction: a.what,
            estimatedCreditCost: a.estimatedCreditCost,
            decision: "pending",
          })),
        }),
      });

      const json = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(json?.error || "Could not finish setting up your workspace.");
      }

      const createdCompany = json?.data?.company;
      if (createdCompany?.domain) {
        setProvisionedDomain(createdCompany.domain);
      }
      if (createdCompany?.name) {
        setProvisionedName(createdCompany.name);
      }
      setProvisionApiDone(true);
    } catch (err) {
      setProvisionError(
        err instanceof Error ? err.message : "Setup hit a snag. Please try again."
      );
    }
  }

  // Smooth ~13-15s animated progress in Step 4, redirecting smoothly to /dashboard
  React.useEffect(() => {
    if (step !== 4 || provisionError) return;

    const startTime = Date.now();
    const totalDurationMs = 14000;

    const interval = window.setInterval(() => {
      const elapsed = Date.now() - startTime;
      const pct = Math.min(100, Math.round((elapsed / totalDurationMs) * 100));
      setProgress((prev) => Math.max(prev, pct));
      if (pct >= 100) {
        window.clearInterval(interval);
      }
    }, 150);

    return () => window.clearInterval(interval);
  }, [step, provisionError]);

  React.useEffect(() => {
    if (step !== 4 || !provisionApiDone || progress < 100) return;
    const timer = window.setTimeout(() => {
      router.push("/dashboard");
      router.refresh();
    }, 900);
    return () => window.clearTimeout(timer);
  }, [step, provisionApiDone, progress, router]);

  const stepLabels = [
    { num: 1, label: "Path" },
    { num: 2, label: "Context" },
    { num: 3, label: "Pick Winner" },
    { num: 4, label: "Launch" },
  ] as const;

  return (
    <div className="flex min-h-screen flex-col bg-[#FAFAF9] text-[#0F0F0E]">
      {/* Minimal clean header with progress stepper */}
      <header className="sticky top-0 z-30 border-b border-[#E6E4E0] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5 text-[#0F0F0E]">
            <LogoMark />
            <span className="text-base font-semibold tracking-tight">Bullpen</span>
          </Link>

          <nav aria-label="Setup steps" className="hidden items-center gap-1.5 sm:flex">
            {stepLabels.map((s, idx) => {
              const isDone = step > s.num;
              const isCurrent = step === s.num;
              return (
                <React.Fragment key={s.num}>
                  <div
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                      isCurrent
                        ? "bg-[#0F0F0E] text-white"
                        : isDone
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-[#FAFAF9] text-slate-400"
                    }`}
                  >
                    {isDone ? (
                      <Check className="h-3 w-3" aria-hidden="true" />
                    ) : (
                      <span>{s.num}.</span>
                    )}
                    <span>{s.label}</span>
                  </div>
                  {idx < stepLabels.length - 1 && (
                    <span className="h-px w-4 bg-[#E6E4E0]" aria-hidden="true" />
                  )}
                </React.Fragment>
              );
            })}
          </nav>

          <Link
            href="/dashboard"
            className="text-xs font-medium text-slate-500 transition-colors hover:text-[#0F0F0E]"
          >
            Go to workspace &rarr;
          </Link>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center px-4 py-10 sm:px-6 sm:py-14">
        {/* STEP 1: PICK PATH */}
        {step === 1 && (
          <div className="mx-auto w-full max-w-2xl">
            <div className="text-center">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-800">
                90-Second Setup · 10 Free Credits
              </span>
              <h1 className="mt-4 text-3xl font-semibold tracking-tight text-[#0F0F0E] sm:text-4xl">
                How would you like to start?
              </h1>
              <p className="mt-2.5 text-base text-slate-600">
                Your 6 AI employees can launch a brand-new local income stream or grow a business
                you already run.
              </p>
            </div>

            <div className="mt-9 grid gap-4 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => handleSelectPath("new")}
                className="group flex cursor-pointer flex-col justify-between rounded-2xl border border-[#E6E4E0] bg-white p-7 text-left shadow-[0_1px_3px_rgba(15,23,42,0.04)] transition-all hover:border-[#0F0F0E] hover:shadow-[0_8px_24px_rgba(15,23,42,0.06)]"
              >
                <div>
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0F0F0E] text-white">
                    <Rocket className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <h2 className="mt-5 text-xl font-semibold text-[#0F0F0E]">
                    Start a new business
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    Tell us your city and budget. Marcus will score 3 real, fast-cash ideas with
                    pricing and your first-5-customers plan.
                  </p>
                </div>
                <div className="mt-6 inline-flex items-center gap-1.5 text-sm font-medium text-[#0F0F0E]">
                  <span>Pick this path</span>
                  <ArrowRight
                    className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleSelectPath("existing")}
                className="group flex cursor-pointer flex-col justify-between rounded-2xl border border-[#E6E4E0] bg-white p-7 text-left shadow-[0_1px_3px_rgba(15,23,42,0.04)] transition-all hover:border-[#0F0F0E] hover:shadow-[0_8px_24px_rgba(15,23,42,0.06)]"
              >
                <div>
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-[#0F0F0E] transition-colors group-hover:bg-[#0F0F0E] group-hover:text-white">
                    <Building2 className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <h2 className="mt-5 text-xl font-semibold text-[#0F0F0E]">
                    Grow my existing business
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    Paste your website or describe what you sell. We&apos;ll find local buyers,
                    refresh your page, and handle follow-ups.
                  </p>
                </div>
                <div className="mt-6 inline-flex items-center gap-1.5 text-sm font-medium text-[#0F0F0E]">
                  <span>Pick this path</span>
                  <ArrowRight
                    className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </div>
              </button>
            </div>
          </div>
        )}

        {/* STEP 2: QUICK CONTEXT (1 SCREEN) */}
        {step === 2 && (
          <div className="mx-auto w-full max-w-2xl">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="mb-5 inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-slate-500 transition-colors hover:text-[#0F0F0E]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Back to path
            </button>

            <div className="rounded-2xl border border-[#E6E4E0] bg-white p-6 shadow-[0_1px_3px_rgba(15,23,42,0.04)] sm:p-8">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h1 className="text-2xl font-semibold tracking-tight text-[#0F0F0E] sm:text-3xl">
                    {mode === "existing"
                      ? "Tell us about your business"
                      : "Quick context for Marcus"}
                  </h1>
                  <p className="mt-1 text-sm text-slate-600">
                    One screen — Marcus uses your city and budget to score real local opportunities.
                  </p>
                </div>
              </div>

              <form onSubmit={handleValidateSubmit} className="mt-7 space-y-6">
                {/* City + Country */}
                <div>
                  <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                    1. Where are your customers?
                  </label>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <input
                        type="text"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        placeholder="City (e.g. Austin)"
                        className="h-11 w-full rounded-xl border border-[#E6E4E0] bg-white px-3.5 text-sm text-[#0F0F0E] placeholder:text-slate-400 focus:border-[#0F0F0E] focus:outline-none"
                      />
                    </div>
                    <div>
                      <input
                        type="text"
                        value={country}
                        onChange={(e) => setCountry(e.target.value)}
                        placeholder="Country (e.g. United States)"
                        className="h-11 w-full rounded-xl border border-[#E6E4E0] bg-white px-3.5 text-sm text-[#0F0F0E] placeholder:text-slate-400 focus:border-[#0F0F0E] focus:outline-none"
                      />
                    </div>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {QUICK_CITIES.map((preset) => (
                      <button
                        key={preset.city}
                        type="button"
                        onClick={() => {
                          setCity(preset.city);
                          setCountry(preset.country);
                        }}
                        className={`cursor-pointer rounded-lg border px-2.5 py-1 text-xs transition-colors ${
                          city.toLowerCase() === preset.city.toLowerCase()
                            ? "border-[#0F0F0E] bg-[#0F0F0E] text-white"
                            : "border-[#E6E4E0] bg-[#FAFAF9] text-slate-600 hover:border-slate-300"
                        }`}
                      >
                        {preset.city}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Starting Budget */}
                <div>
                  <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                    2. Starting marketing budget
                  </label>
                  <div className="grid gap-2.5 sm:grid-cols-3">
                    {BUDGET_OPTIONS.map((opt) => {
                      const active = budget === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setBudget(opt.value)}
                          className={`cursor-pointer rounded-xl border p-3.5 text-left transition-all ${
                            active
                              ? "border-[#0F0F0E] bg-[#0F0F0E] text-white"
                              : "border-[#E6E4E0] bg-[#FAFAF9] text-[#0F0F0E] hover:border-slate-300"
                          }`}
                        >
                          <div className="text-sm font-semibold">{opt.label}</div>
                          <div
                            className={`mt-1 text-[11px] leading-snug ${
                              active ? "text-slate-300" : "text-slate-500"
                            }`}
                          >
                            {opt.desc}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Business Vibe OR Existing Website */}
                {mode === "new" ? (
                  <div>
                    <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                      3. Pick a fast-cash model (or type your own idea)
                    </label>
                    <div className="grid gap-2.5 sm:grid-cols-2">
                      {MODEL_OPTIONS.map((m) => {
                        const Icon = m.icon;
                        const active = vibe === m.id && !customIdea.trim();
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => {
                              setVibe(m.id);
                              setCustomIdea("");
                            }}
                            className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 text-left transition-all ${
                              active
                                ? "border-[#0F0F0E] bg-white ring-1 ring-[#0F0F0E]"
                                : "border-[#E6E4E0] bg-[#FAFAF9] hover:border-slate-300"
                            }`}
                          >
                            <span
                              className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                                active
                                  ? "bg-[#0F0F0E] text-white"
                                  : "bg-white text-slate-600"
                              }`}
                            >
                              <Icon className="h-4 w-4" aria-hidden="true" />
                            </span>
                            <div>
                              <div className="text-sm font-semibold text-[#0F0F0E]">
                                {m.label}
                              </div>
                              <div className="mt-0.5 text-xs text-slate-500">{m.desc}</div>
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    <div className="mt-3">
                      <input
                        type="text"
                        value={customIdea}
                        onChange={(e) => setCustomIdea(e.target.value)}
                        placeholder="Or type a custom idea (optional)..."
                        className="h-11 w-full rounded-xl border border-[#E6E4E0] bg-white px-3.5 text-sm text-[#0F0F0E] placeholder:text-slate-400 focus:border-[#0F0F0E] focus:outline-none"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500">
                      3. Your existing website or offer
                    </label>
                    <input
                      type="text"
                      value={existingUrl}
                      onChange={(e) => setExistingUrl(e.target.value)}
                      placeholder="Website URL (e.g. brightsmilesdental.com)"
                      className="h-11 w-full rounded-xl border border-[#E6E4E0] bg-white px-3.5 text-sm text-[#0F0F0E] placeholder:text-slate-400 focus:border-[#0F0F0E] focus:outline-none"
                    />
                    <input
                      type="text"
                      value={existingSummary}
                      onChange={(e) => setExistingSummary(e.target.value)}
                      placeholder="What do you sell? (e.g. Local landscaping & weekly lawn maintenance)"
                      className="h-11 w-full rounded-xl border border-[#E6E4E0] bg-white px-3.5 text-sm text-[#0F0F0E] placeholder:text-slate-400 focus:border-[#0F0F0E] focus:outline-none"
                    />
                  </div>
                )}

                {validateError && (
                  <p
                    role="alert"
                    className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700"
                  >
                    {validateError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={isValidating}
                  className="inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#0F0F0E] px-6 text-sm font-medium text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isValidating ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      <span>Marcus is checking local demand in {city}...</span>
                    </>
                  ) : (
                    <>
                      <span>Get Marcus&apos;s 3 Scored Ideas</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </>
                  )}
                </button>
              </form>
            </div>
          </div>
        )}

        {/* STEP 3: PICK YOUR WINNER (MARCUS'S 3 SCORED IDEAS) */}
        {step === 3 && validationResult && (
          <div className="w-full">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="mb-3 inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-slate-500 transition-colors hover:text-[#0F0F0E]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  Adjust city or budget
                </button>
                <div className="flex items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 rounded-full bg-[#0EA5E9]"
                    aria-hidden="true"
                  />
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Marcus · Local Research · {validationResult.city}, {validationResult.country}
                  </span>
                </div>
                <h1 className="mt-1.5 text-3xl font-semibold tracking-tight text-[#0F0F0E]">
                  Pick your winner.
                </h1>
                <p className="mt-1 text-sm text-slate-600">
                  Scored out of 100 for local demand, competition gap, pricing power, and speed to
                  your first $1,000.
                </p>
              </div>
              <span className="self-start rounded-full border border-[#E6E4E0] bg-white px-3.5 py-1.5 text-xs font-medium text-slate-600 sm:self-end">
                Budget: {validationResult.budget}
              </span>
            </div>

            <div className="mt-8 grid gap-5 lg:grid-cols-3">
              {validationResult.ideas.map((idea) => {
                const isTopPick = idea.rank === 1;
                return (
                  <article
                    key={idea.id}
                    className={`flex flex-col justify-between rounded-2xl border bg-white p-6 transition-all ${
                      isTopPick
                        ? "border-[#0F0F0E] ring-1 ring-[#0F0F0E] shadow-[0_8px_24px_rgba(15,23,42,0.06)]"
                        : "border-[#E6E4E0] shadow-[0_1px_3px_rgba(15,23,42,0.03)]"
                    }`}
                  >
                    <div className="space-y-5">
                      {/* Header + Score */}
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                              isTopPick
                                ? "bg-[#0F0F0E] text-white"
                                : "bg-[#FAFAF9] text-slate-600"
                            }`}
                          >
                            {isTopPick ? "#1 Top Pick" : `Option #${idea.rank}`}
                          </span>
                          <span className="text-xs font-medium text-slate-500">
                            {idea.modelLabel}
                          </span>
                        </div>

                        <h2 className="mt-3 text-lg font-semibold leading-snug text-[#0F0F0E]">
                          {idea.name}
                        </h2>
                        <p className="mt-1 text-xs leading-relaxed text-slate-600">
                          {idea.tagline}
                        </p>
                      </div>

                      {/* Viability Score with visual dimension breakdown */}
                      <div className="rounded-xl border border-[#E6E4E0] bg-[#FAFAF9] p-4">
                        <div className="flex items-baseline justify-between">
                          <span className="text-xs font-semibold text-slate-600">
                            Viability Score
                          </span>
                          <span className="font-display text-2xl font-semibold text-[#0F0F0E] tabular-nums">
                            {idea.score}
                            <span className="text-xs font-normal text-slate-400">/100</span>
                          </span>
                        </div>
                        <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200/80">
                          <div
                            className="h-full rounded-full bg-emerald-600 transition-all duration-500"
                            style={{ width: `${Math.min(100, Math.max(0, idea.score))}%` }}
                          />
                        </div>
                        <div className="mt-3 space-y-1.5">
                          {[
                            { label: "Local Demand", val: idea.scoreBreakdown.demand, max: 25 },
                            { label: "Competition Gap", val: idea.scoreBreakdown.gap, max: 25 },
                            { label: "Pricing Power", val: idea.scoreBreakdown.ticket, max: 20 },
                            { label: "Speed to $1k", val: idea.scoreBreakdown.speed, max: 15 },
                            { label: "AI Automation", val: idea.scoreBreakdown.automation, max: 15 },
                          ].map((metric) => {
                            const barPct = Math.round((metric.val / metric.max) * 100);
                            return (
                              <div key={metric.label} className="flex items-center gap-2 text-[11px]">
                                <span className="w-24 shrink-0 text-slate-500">{metric.label}</span>
                                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200/70">
                                  <div
                                    className="h-full rounded-full bg-[#0F0F0E]/80"
                                    style={{ width: `${barPct}%` }}
                                  />
                                </div>
                                <span className="w-9 shrink-0 text-right font-semibold text-[#0F0F0E] tabular-nums">
                                  {metric.val}/{metric.max}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* Offer & Price */}
                      <div className="flex items-start gap-2.5 rounded-xl border border-emerald-100 bg-emerald-50/60 p-3.5">
                        <DollarSign
                          className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700"
                          aria-hidden="true"
                        />
                        <div>
                          <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-800">
                            Offer &amp; Price
                          </div>
                          <div className="mt-0.5 text-xs font-medium text-emerald-950">
                            {idea.offerAndPrice}
                          </div>
                        </div>
                      </div>

                      {/* Local Proof / Citations */}
                      <div>
                        <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#0F0F0E]">
                          <MapPin className="h-3.5 w-3.5 text-sky-600" aria-hidden="true" />
                          <span>Local proof in {validationResult.city}</span>
                        </div>
                        <ul className="space-y-1.5">
                          {idea.localEvidence.map((ev) => (
                            <li
                              key={ev}
                              className="flex items-start gap-1.5 text-xs leading-relaxed text-slate-600"
                            >
                              <CheckCircle2
                                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600"
                                aria-hidden="true"
                              />
                              <span>{ev}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      {/* First 5 Customers Playbook */}
                      <div>
                        <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#0F0F0E]">
                          <Users className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
                          <span>First 5 Customers Playbook</span>
                        </div>
                        <ol className="space-y-1.5">
                          {idea.firstFiveCustomersPlaybook.map((stepText, idx) => (
                            <li
                              key={stepText}
                              className="flex items-start gap-2 text-xs leading-relaxed text-slate-600"
                            >
                              <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#FAFAF9] text-[10px] font-semibold text-[#0F0F0E]">
                                {idx + 1}
                              </span>
                              <span>{stepText}</span>
                            </li>
                          ))}
                        </ol>
                      </div>

                      {/* Month-1 Target */}
                      <div className="flex items-center justify-between rounded-xl border border-[#E6E4E0] bg-[#FAFAF9] px-3.5 py-2.5 text-xs">
                        <span className="inline-flex items-center gap-1.5 font-medium text-slate-600">
                          <TrendingUp className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                          Month-1 Target
                        </span>
                        <span className="font-semibold text-[#0F0F0E]">{idea.monthOneTarget}</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleBuildIdea(idea)}
                      className={`mt-6 inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl text-sm font-medium transition-colors ${
                        isTopPick
                          ? "bg-[#0F0F0E] text-white hover:bg-slate-800"
                          : "border border-[#0F0F0E] bg-white text-[#0F0F0E] hover:bg-[#0F0F0E] hover:text-white"
                      }`}
                    >
                      <span>Build This One</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </article>
                );
              })}
            </div>
          </div>
        )}

        {/* STEP 4: LIVE PROVISIONING (15S ANIMATED PROGRESS) */}
        {step === 4 && (
          <div className="mx-auto w-full max-w-xl">
            <div className="surface-elevated rounded-3xl p-7 sm:p-9">
              <div className="flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
                  {progress >= 100 && provisionApiDone
                    ? "Your business is live!"
                    : "Setting up your business..."}
                </span>
                <span className="text-sm font-semibold text-[#0F0F0E] tabular-nums">
                  {progress}%
                </span>
              </div>

              <h1 className="mt-4 text-2xl font-semibold tracking-tight text-[#0F0F0E] sm:text-3xl">
                {provisionedName || selectedIdea?.name || "Launching your business"}
              </h1>
              <p className="mt-1.5 text-sm text-slate-600">
                Your 6 AI employees are putting everything in place right now. You&apos;ll land in
                Today&apos;s workspace in a few seconds.
              </p>

              {/* Progress bar */}
              <div className="mt-5 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-[#0F0F0E] transition-all duration-200"
                  style={{ width: `${progress}%` }}
                />
              </div>

              {/* 4 Animated Milestones */}
              <div className="mt-7 space-y-3">
                {PROVISIONING_MILESTONES.map((m, idx) => {
                  const isDone = progress >= m.atPercent;
                  const isActive =
                    !isDone &&
                    (idx === 0 || progress >= PROVISIONING_MILESTONES[idx - 1].atPercent);

                  const displayLabel =
                    m.id === "site" && provisionedDomain
                      ? `Website live at ${provisionedDomain}`
                      : m.id === "prospects"
                        ? `10 real local prospects found in ${city}`
                        : m.label;

                  return (
                    <div
                      key={m.id}
                      className={`flex items-start gap-3.5 rounded-xl border p-4 transition-all ${
                        isDone
                          ? "border-emerald-200 bg-emerald-50/40"
                          : isActive
                            ? "border-[#0F0F0E] bg-white"
                            : "border-[#E6E4E0] bg-[#FAFAF9] opacity-60"
                      }`}
                    >
                      <div className="mt-0.5 shrink-0">
                        {isDone ? (
                          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-600 text-white">
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          </span>
                        ) : isActive ? (
                          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#0F0F0E] text-white">
                            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                          </span>
                        ) : (
                          <span className="flex h-6 w-6 items-center justify-center rounded-full border border-[#E6E4E0] bg-white text-xs text-slate-400">
                            {idx + 1}
                          </span>
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: m.dotColor }}
                            aria-hidden="true"
                          />
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                            {m.employee}
                          </span>
                        </div>
                        <div className="mt-0.5 text-sm font-semibold text-[#0F0F0E]">
                          {displayLabel}
                        </div>
                        <div className="mt-0.5 text-xs text-slate-600">{m.detail}</div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {provisionedDomain && (
                <div className="mt-5 flex items-center justify-between rounded-xl border border-[#E6E4E0] bg-[#FAFAF9] px-4 py-3 text-xs">
                  <span className="inline-flex items-center gap-2 font-medium text-[#0F0F0E]">
                    <Globe className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                    {provisionedDomain}
                  </span>
                  <span className="rounded-full bg-emerald-50 px-2 py-0.5 font-medium text-emerald-700">
                    Live
                  </span>
                </div>
              )}

              {provisionError && (
                <div className="mt-5 space-y-3">
                  <p
                    role="alert"
                    className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700"
                  >
                    {provisionError}
                  </p>
                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    className="inline-flex h-10 w-full cursor-pointer items-center justify-center rounded-xl border border-[#E6E4E0] bg-white text-sm font-medium text-[#0F0F0E] hover:bg-[#FAFAF9]"
                  >
                    Back to ideas
                  </button>
                </div>
              )}

              {!provisionError && (
                <div className="mt-6 flex flex-col gap-2.5">
                  <button
                    type="button"
                    disabled={!provisionApiDone}
                    onClick={() => {
                      router.push("/dashboard");
                      router.refresh();
                    }}
                    className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#0F0F0E] px-5 text-sm font-medium text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <span>
                      {provisionApiDone
                        ? "Open Today's Workspace Now"
                        : "Finishing setup..."}
                    </span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <div className="flex items-center justify-center gap-1.5 text-xs text-slate-500">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                    <span>Nothing sends or spends without your approval.</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
