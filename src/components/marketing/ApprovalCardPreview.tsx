"use client";

import * as React from "react";
import { Check, Pencil, RotateCcw, X } from "lucide-react";

interface PreviewApprovalCard {
  id: string;
  whoName: string;
  whoRole: string;
  dotColor: string;
  what: string;
  costLabel: string;
  impactLabel: string;
  credits: number;
}

const SAMPLE_CARDS: PreviewApprovalCard[] = [
  {
    id: "maya-outreach",
    whoName: "Maya",
    whoRole: "Marketing & Sales",
    dotColor: "#F59E0B",
    what: "Send 10 personal intro emails to local homeowners and property managers offering your $199 driveway & patio wash.",
    costLabel: "2 credits",
    impactLabel: "Est. 2–3 quote requests this week",
    credits: 2,
  },
  {
    id: "sam-site",
    whoName: "Sam",
    whoRole: "Builder / Site",
    dotColor: "#8B5CF6",
    what: "Publish your live booking page with instant quote form, $199 spring special, and direct payment link.",
    costLabel: "4 credits",
    impactLabel: "Live website ready for customers in 15s",
    credits: 4,
  },
  {
    id: "clara-followup",
    whoName: "Clara",
    whoRole: "Inbox & Follow-Up",
    dotColor: "#10B981",
    what: "Reply to 3 new quote requests with availability windows and your instant booking deposit link.",
    costLabel: "1 credit",
    impactLabel: "Est. $597 in booked jobs this week",
    credits: 1,
  },
];

type Decision = "approved" | "edited" | "skipped";

export function ApprovalCardPreview() {
  const [decisions, setDecisions] = React.useState<Record<string, Decision>>({});
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [editNote, setEditNote] = React.useState("");

  const handleDecide = (id: string, decision: Decision) => {
    setDecisions((prev) => ({ ...prev, [id]: decision }));
    setEditingId(null);
    setEditNote("");
  };

  const resetAll = () => {
    setDecisions({});
    setEditingId(null);
    setEditNote("");
  };

  const decidedCount = Object.keys(decisions).length;
  const creditsUsed = SAMPLE_CARDS.reduce((sum, card) => {
    const d = decisions[card.id];
    return sum + (d === "approved" || d === "edited" ? card.credits : 0);
  }, 0);

  return (
    <section
      id="approvals"
      className="border-b border-[#E6E4E0] bg-white py-20 sm:py-24"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex flex-col justify-between gap-5 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <h2 className="font-display text-3xl font-semibold tracking-[-0.03em] text-[#0F0F0E] sm:text-4xl">
              Simple 4-line Approval Cards.
            </h2>
            <p className="mt-3 text-base leading-relaxed text-slate-600">
              Nothing goes out to customers or spends your budget without your say-so. Try clicking{" "}
              <span className="font-medium text-[#0F0F0E]">Approve</span>,{" "}
              <span className="font-medium text-[#0F0F0E]">Edit</span>, or{" "}
              <span className="font-medium text-[#0F0F0E]">Skip</span> below.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded-full border border-[#E6E4E0] bg-[#FAFAF9] px-3 py-1.5 font-medium text-[#0F0F0E] tabular-nums">
              {creditsUsed} {creditsUsed === 1 ? "credit" : "credits"} used
            </span>
            <span className="rounded-full border border-[#E6E4E0] bg-white px-3 py-1.5 text-slate-600 tabular-nums">
              {decidedCount}/{SAMPLE_CARDS.length} reviewed
            </span>
            {decidedCount > 0 && (
              <button
                type="button"
                onClick={resetAll}
                className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#E6E4E0] bg-white px-3 py-1.5 font-medium text-[#0F0F0E] transition-colors hover:bg-[#FAFAF9]"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                Reset
              </button>
            )}
          </div>
        </div>

        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {SAMPLE_CARDS.map((card) => {
            const decision = decisions[card.id];
            const isEditing = editingId === card.id;

            return (
              <article
                key={card.id}
                className={`flex flex-col justify-between rounded-2xl border p-6 transition-all duration-150 ${
                  decision === "skipped"
                    ? "border-[#E6E4E0] bg-[#FAFAF9] opacity-65"
                    : decision
                      ? "border-emerald-200 bg-white shadow-[0_2px_12px_rgba(16,185,129,0.06)]"
                      : "border-[#E6E4E0] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04),0_4px_12px_-4px_rgba(15,23,42,0.03)] hover:border-slate-300"
                }`}
              >
                <div className="space-y-4">
                  {/* Line 1: WHO */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: card.dotColor }}
                        aria-hidden="true"
                      />
                      <span className="text-sm font-semibold text-[#0F0F0E]">
                        {card.whoName}
                      </span>
                      <span className="text-xs text-slate-500">· {card.whoRole}</span>
                    </div>
                  </div>

                  {/* Line 2: WHAT */}
                  <p className="text-sm leading-relaxed text-[#0F0F0E]">
                    {card.what}
                  </p>

                  {/* Line 3: COST / IMPACT */}
                  <div className="rounded-xl border border-[#E6E4E0] bg-[#FAFAF9] px-3.5 py-2.5 text-xs">
                    <div className="font-medium text-[#0F0F0E]">{card.costLabel}</div>
                    <div className="mt-0.5 text-slate-600">{card.impactLabel}</div>
                  </div>
                </div>

                {/* Line 4: APPROVE / EDIT / SKIP */}
                <div className="mt-5 pt-2">
                  {decision ? (
                    <div
                      className={`flex items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-medium ${
                        decision === "skipped"
                          ? "border border-[#E6E4E0] bg-white text-slate-600"
                          : "border border-emerald-200 bg-emerald-50 text-emerald-800"
                      }`}
                    >
                      {decision === "approved" && (
                        <>
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          Approved — {card.whoName} is on it
                        </>
                      )}
                      {decision === "edited" && (
                        <>
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          Updated &amp; Approved
                        </>
                      )}
                      {decision === "skipped" && "Skipped — 0 credits used"}
                    </div>
                  ) : isEditing ? (
                    <div className="space-y-2">
                      <input
                        type="text"
                        value={editNote}
                        onChange={(e) => setEditNote(e.target.value)}
                        placeholder="Quick note (e.g. change price to $179)..."
                        className="h-9 w-full rounded-xl border border-[#E6E4E0] bg-white px-3 text-xs text-[#0F0F0E] placeholder:text-slate-400 focus:border-[#0F0F0E] focus:outline-none"
                      />
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => handleDecide(card.id, "edited")}
                          className="h-9 flex-1 cursor-pointer rounded-xl bg-[#0F0F0E] text-xs font-medium text-white hover:bg-slate-800"
                        >
                          Save &amp; Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="h-9 cursor-pointer rounded-xl border border-[#E6E4E0] bg-white px-3 text-xs font-medium text-slate-600 hover:bg-[#FAFAF9]"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleDecide(card.id, "approved")}
                        className="inline-flex h-10 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#0F0F0E] text-xs font-medium text-white transition-colors hover:bg-slate-800"
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(card.id)}
                        className="inline-flex h-10 cursor-pointer items-center justify-center gap-1 rounded-xl border border-[#E6E4E0] bg-white px-3 text-xs font-medium text-[#0F0F0E] transition-colors hover:bg-[#FAFAF9]"
                      >
                        <Pencil className="h-3 w-3" aria-hidden="true" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDecide(card.id, "skipped")}
                        className="inline-flex h-10 cursor-pointer items-center justify-center gap-1 rounded-xl border border-[#E6E4E0] bg-white px-3 text-xs font-medium text-slate-500 transition-colors hover:bg-[#FAFAF9] hover:text-[#0F0F0E]"
                      >
                        <X className="h-3 w-3" aria-hidden="true" />
                        Skip
                      </button>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
