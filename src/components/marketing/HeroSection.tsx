"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Pencil,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";

const QUICK_IDEAS = [
  "Mobile pressure washing",
  "Google profile tune-up for clinics",
  "Local home-contractor directory",
  "Same-day Airbnb turnover",
];

interface HeroApprovalItem {
  id: string;
  employee: string;
  dept: string;
  dotColor: string;
  what: string;
  why: string;
  cost: string;
  credits: number;
  verifiedProof: string;
}

const HERO_APPROVALS: HeroApprovalItem[] = [
  {
    id: "clara-reply",
    employee: "Clara",
    dept: "Inbox",
    dotColor: "#10B981",
    what: "Reply to Sarah M. with your $199 driveway wash package and Saturday booking link.",
    why: "She asked for a same-week quote 12 minutes ago.",
    cost: "1 credit · $0 spend",
    credits: 1,
    verifiedProof: "Reply sent & booking link verified",
  },
  {
    id: "maya-outreach",
    employee: "Maya",
    dept: "Marketing",
    dotColor: "#F59E0B",
    what: "Send 10 personal intro notes to nearby Austin property managers.",
    why: "Hand-picked by Marcus from high-rated local listings.",
    cost: "2 credits · $0 spend",
    credits: 2,
    verifiedProof: "10 personalized notes delivered",
  },
  {
    id: "sam-site",
    employee: "Sam",
    dept: "Website",
    dotColor: "#8B5CF6",
    what: "Add a 60-second instant quote calculator to your live booking page.",
    why: "Visitors who see upfront pricing book 2.4x faster.",
    cost: "4 credits · $0 spend",
    credits: 4,
    verifiedProof: "Live page updated & mobile-checked",
  },
];

const HERO_TEAM = [
  { name: "Elena", dot: "#6366F1" },
  { name: "Marcus", dot: "#0EA5E9" },
  { name: "Sam", dot: "#8B5CF6" },
  { name: "Maya", dot: "#F59E0B" },
  { name: "Clara", dot: "#10B981" },
  { name: "John", dot: "#64748B" },
];

type HeroDecision = "approved" | "edited" | "skipped";

export function HeroSection() {
  const router = useRouter();
  const [prompt, setPrompt] = React.useState("");
  const [activeIdx, setActiveIdx] = React.useState(0);
  const [decisions, setDecisions] = React.useState<Record<string, HeroDecision>>({});
  const [editing, setEditing] = React.useState(false);
  const [editDraft, setEditDraft] = React.useState("");

  const currentCard = HERO_APPROVALS[activeIdx] ?? HERO_APPROVALS[0];
  const currentDecision = decisions[currentCard.id];
  const approvedCount = Object.values(decisions).filter(
    (d) => d === "approved" || d === "edited"
  ).length;
  const creditsLeft =
    142 -
    HERO_APPROVALS.reduce((sum, item) => {
      const d = decisions[item.id];
      return sum + (d === "approved" || d === "edited" ? item.credits : 0);
    }, 0);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = prompt.trim();
    if (!cleaned) {
      router.push("/new");
      return;
    }
    router.push(`/new?prompt=${encodeURIComponent(cleaned)}`);
  };

  const handleDecide = (decision: HeroDecision) => {
    setDecisions((prev) => ({ ...prev, [currentCard.id]: decision }));
    setEditing(false);
    setEditDraft("");
  };

  const handleNextCard = () => {
    setEditing(false);
    setActiveIdx((prev) => (prev + 1) % HERO_APPROVALS.length);
  };

  const handleResetDemo = () => {
    setDecisions({});
    setActiveIdx(0);
    setEditing(false);
    setEditDraft("");
  };

  return (
    <section className="hero-canvas relative overflow-hidden border-b border-[#E6E4E0]">
      <div
        className="hero-dot-grid pointer-events-none absolute inset-0"
        aria-hidden="true"
      />

      <div className="relative mx-auto max-w-6xl px-4 pb-20 pt-14 sm:px-6 sm:pb-24 sm:pt-20 lg:pt-24">
        <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-10">
          {/* Left Editorial Column */}
          <div className="animate-fade-up lg:col-span-6">
            <div className="inline-flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/90 bg-emerald-50/90 px-3 py-1 text-xs font-medium text-emerald-800">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                100% Auto-Refund Guarantee
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E6E4E0] bg-white/90 px-3 py-1 text-xs font-medium text-slate-600">
                0% revenue share
              </span>
            </div>

            <h1 className="font-display mt-6 text-4xl font-semibold leading-[1.06] tracking-[-0.03em] text-[#0F0F0E] sm:text-5xl lg:text-[54px]">
              Launch and run a real business with 6 AI employees.
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 sm:text-[17px]">
              Tell us your city and budget. Marcus validates 3 profitable local ideas, Sam builds
              your live website and payment link, and Maya finds your first 10 prospects — all in
              90 seconds.
            </p>

            {/* Primary & Secondary CTAs */}
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href="/new"
                className="inline-flex h-12 items-center gap-2 rounded-xl bg-[#0F0F0E] px-6 text-sm font-medium text-white shadow-[0_1px_2px_rgba(15,23,42,0.16),inset_0_1px_0_rgba(255,255,255,0.16)] transition-all hover:bg-slate-800 active:scale-[0.99]"
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                <span>Start in 90 seconds — Free</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/new?mode=grow"
                className="inline-flex h-12 items-center gap-2 rounded-xl border border-[#E6E4E0] bg-white px-5 text-sm font-medium text-[#0F0F0E] shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-all hover:border-slate-300 hover:bg-[#F7F6F4]"
              >
                Grow my existing business
              </Link>
            </div>

            {/* Quick idea input */}
            <form
              onSubmit={handleSubmit}
              className="surface-card mt-8 rounded-2xl p-2.5"
            >
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  id="hero-idea"
                  type="text"
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="Try an idea (e.g. Mobile car detailing in Austin)"
                  aria-label="Business idea to validate"
                  className="h-11 flex-1 rounded-xl border border-transparent bg-[#F7F6F4] px-3.5 text-sm text-[#0F0F0E] placeholder:text-slate-400 transition-colors focus:border-[#0F0F0E] focus:bg-white focus:outline-none"
                />
                <button
                  type="submit"
                  className="inline-flex h-11 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#0F0F0E] px-4 text-sm font-medium text-white transition-colors hover:bg-slate-800"
                >
                  Validate
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5 px-0.5">
                {QUICK_IDEAS.map((idea) => (
                  <button
                    key={idea}
                    type="button"
                    onClick={() => setPrompt(idea)}
                    className="cursor-pointer rounded-lg border border-[#E6E4E0] bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600 transition-colors hover:border-slate-300 hover:text-[#0F0F0E]"
                  >
                    {idea}
                  </button>
                ))}
              </div>
            </form>

            {/* Quiet Trust Row */}
            <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                10 free credits included
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                No credit card required
              </span>
              <Link
                href="/dashboard"
                className="font-medium text-[#0F0F0E] underline decoration-slate-300 underline-offset-4 transition-colors hover:decoration-[#0F0F0E]"
              >
                Preview live workspace
              </Link>
            </div>
          </div>

          {/* Right Signature Interactive Showcase */}
          <div className="lg:col-span-6">
            <div className="surface-elevated overflow-hidden rounded-3xl">
              {/* Crisp Workspace Top Chrome */}
              <div className="flex items-center justify-between border-b border-[#E6E4E0] bg-[#F7F6F4]/90 px-5 py-3.5">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#0F0F0E] text-[11px] font-semibold text-white">
                    C
                  </span>
                  <div>
                    <p className="text-xs font-semibold text-[#0F0F0E]">Cinder &amp; Ink</p>
                    <p className="text-[10px] text-slate-500">Today · Austin, TX</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded-full border border-[#E6E4E0] bg-white px-2.5 py-0.5 text-[11px] font-medium text-[#0F0F0E] tabular-nums">
                    {creditsLeft} credits
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200/80 bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
                    6 online
                  </span>
                </div>
              </div>

              <div className="space-y-4 p-5">
                {/* Elena's 2-line Morning Note */}
                <div className="rounded-2xl border border-[#E6E4E0] bg-[#FAFAF9] p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full bg-indigo-500" aria-hidden="true" />
                      <span className="text-xs font-semibold text-[#0F0F0E]">Elena</span>
                      <span className="text-[11px] text-slate-500">Morning note</span>
                    </div>
                    <span className="text-[11px] font-medium text-emerald-700 tabular-nums">
                      $640 / $1,000 first month
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                    Good morning — 3 warm leads came in overnight. Tap Approve below to send
                    your quote and lock in this week&apos;s bookings.
                  </p>
                </div>

                {/* Interactive Live 4-Line Approval Card */}
                <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-[0_2px_10px_rgba(15,23,42,0.04)] transition-all">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: currentCard.dotColor }}
                        aria-hidden="true"
                      />
                      <span className="text-xs font-semibold text-[#0F0F0E]">
                        {currentCard.employee} from {currentCard.dept}
                      </span>
                    </div>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 tabular-nums">
                      {currentCard.cost}
                    </span>
                  </div>

                  <p className="mt-2.5 text-[15px] font-medium leading-snug text-[#0F0F0E]">
                    {currentCard.what}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">{currentCard.why}</p>

                  <div className="mt-4 border-t border-[#F0EEEA] pt-3.5">
                    {currentDecision ? (
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${
                            currentDecision === "skipped"
                              ? "border-[#E6E4E0] bg-[#FAFAF9] text-slate-600"
                              : "border-emerald-200 bg-emerald-50 text-emerald-800"
                          }`}
                        >
                          {currentDecision === "skipped" ? (
                            "Skipped — 0 credits used"
                          ) : (
                            <>
                              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                              Verified ✓ · {currentCard.verifiedProof}
                            </>
                          )}
                        </span>
                        <button
                          type="button"
                          onClick={handleNextCard}
                          className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-[#0F0F0E] hover:underline"
                        >
                          Next card
                          <ArrowRight className="h-3 w-3" />
                        </button>
                      </div>
                    ) : editing ? (
                      <div className="space-y-2">
                        <input
                          type="text"
                          value={editDraft}
                          onChange={(e) => setEditDraft(e.target.value)}
                          placeholder="Tweak price, timing, or tone..."
                          className="h-9 w-full rounded-xl border border-[#E6E4E0] bg-[#FAFAF9] px-3 text-xs text-[#0F0F0E] placeholder:text-slate-400 focus:border-[#0F0F0E] focus:bg-white focus:outline-none"
                        />
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => handleDecide("edited")}
                            className="h-8 flex-1 cursor-pointer rounded-lg bg-[#0F0F0E] text-xs font-medium text-white hover:bg-slate-800"
                          >
                            Save &amp; Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditing(false)}
                            className="h-8 cursor-pointer rounded-lg border border-[#E6E4E0] bg-white px-3 text-xs font-medium text-slate-600 hover:bg-[#FAFAF9]"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleDecide("approved")}
                          className="inline-flex h-9 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#0F0F0E] text-xs font-medium text-white shadow-[0_1px_2px_rgba(15,23,42,0.14)] transition-all hover:bg-slate-800 active:scale-[0.99]"
                        >
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditing(true)}
                          className="inline-flex h-9 cursor-pointer items-center justify-center gap-1 rounded-xl border border-[#E6E4E0] bg-white px-3.5 text-xs font-medium text-[#0F0F0E] transition-colors hover:bg-[#F7F6F4]"
                        >
                          <Pencil className="h-3 w-3" aria-hidden="true" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDecide("skipped")}
                          className="inline-flex h-9 cursor-pointer items-center justify-center gap-1 rounded-xl border border-[#E6E4E0] bg-white px-3 text-xs font-medium text-slate-500 transition-colors hover:bg-[#F7F6F4] hover:text-[#0F0F0E]"
                        >
                          <X className="h-3 w-3" aria-hidden="true" />
                          Skip
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Card Switcher + Live 6-Employee Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex items-center gap-1.5">
                    {HERO_TEAM.map((member) => (
                      <span
                        key={member.name}
                        className="inline-flex items-center gap-1 rounded-full border border-[#E6E4E0] bg-[#FAFAF9] px-2 py-0.5 text-[11px] font-medium text-slate-700"
                      >
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{ backgroundColor: member.dot }}
                          aria-hidden="true"
                        />
                        {member.name}
                      </span>
                    ))}
                  </div>
                  <div className="flex items-center gap-2 text-[11px] text-slate-500">
                    <span className="tabular-nums">
                      Card {activeIdx + 1}/{HERO_APPROVALS.length}
                    </span>
                    {approvedCount > 0 && (
                      <button
                        type="button"
                        onClick={handleResetDemo}
                        className="inline-flex cursor-pointer items-center gap-1 font-medium text-[#0F0F0E] hover:underline"
                      >
                        <RotateCcw className="h-3 w-3" />
                        Reset
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
