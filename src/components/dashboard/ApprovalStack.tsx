"use client";

import * as React from "react";
import { Check, CheckCircle2, Pencil, ShieldCheck, X } from "lucide-react";
import { Button, Textarea } from "@/components/ui";
import { cx } from "@/components/ui/cx";
import type { Agent, ApprovalCard } from "@/types/polsia";

const DOT_COLOR_MAP: Record<string, string> = {
  indigo: "bg-indigo-500",
  sky: "bg-sky-500",
  violet: "bg-violet-500",
  amber: "bg-amber-500",
  emerald: "bg-emerald-500",
  slate: "bg-slate-500",
};

const ROLE_DEPT_LABEL: Record<string, string> = {
  cofounder: "Strategy",
  research: "Local Research",
  engineering: "Website",
  growth: "Marketing",
  support: "Inbox",
  finance: "Finance",
  design: "Website",
  ops: "Operations",
  analytics: "Money",
};

export interface ApprovalStackProps {
  approvals: ApprovalCard[];
  agentsById: Record<string, Agent>;
  busyId: string | null;
  onDecide: (
    approvalId: string,
    decision: "approved" | "rejected" | "edited",
    options?: { proposedAction?: string; userNote?: string }
  ) => void;
}

export function ApprovalStack({
  approvals,
  agentsById,
  busyId,
  onDecide,
}: ApprovalStackProps) {
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [draftAction, setDraftAction] = React.useState("");

  const pending = approvals.filter((a) => a.status === "pending");

  const startEdit = (card: ApprovalCard) => {
    setEditingId(card.id);
    setDraftAction(card.what || card.proposedAction || card.summary);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setDraftAction("");
  };

  const submitEdit = (card: ApprovalCard) => {
    const trimmed = draftAction.trim();
    if (!trimmed) return;
    onDecide(card.id, "edited", {
      proposedAction: trimmed,
      userNote: trimmed,
    });
    setEditingId(null);
    setDraftAction("");
  };

  return (
    <section aria-label="Pending approvals" className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold tracking-tight text-slate-900">
            Waiting for your yes
          </h2>
          {pending.length > 0 && (
            <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-50 px-2 text-[11px] font-semibold text-amber-800 ring-1 ring-amber-200/80 tabular-nums">
              {pending.length}
            </span>
          )}
        </div>
        <span className="inline-flex items-center gap-1 text-xs text-slate-500">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
          100% auto-refund if any task fails
        </span>
      </div>

      {pending.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-[#E6E4E0] bg-white px-6 py-10 text-center">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
            <CheckCircle2 className="h-5 w-5" />
          </span>
          <p className="mt-3 text-sm font-semibold text-slate-900">
            You&apos;re all caught up
          </p>
          <p className="mt-1 max-w-sm text-xs text-slate-500">
            No decisions waiting right now. Ask your team below whenever you
            want to launch a new offer, update your website, or reach more local
            buyers.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {pending.map((card) => {
            const agent = agentsById[card.agentId];
            const dotClass =
              DOT_COLOR_MAP[agent?.dotColor ?? "indigo"] ?? "bg-indigo-500";
            const dept = ROLE_DEPT_LABEL[agent?.role ?? "cofounder"] ?? "Team";
            const whoLabel = agent ? `${agent.name} from ${dept}` : "Elena from Strategy";
            const whatLine = card.what || card.summary || card.title;
            const costLine =
              card.costLabel ||
              `${card.estimatedCreditCost} ${
                card.estimatedCreditCost === 1 ? "credit" : "credits"
              } · ${
                card.estimatedSpendUsd && card.estimatedSpendUsd > 0
                  ? `$${card.estimatedSpendUsd} spend`
                  : "$0 spend"
              }`;
            const isBusy = busyId === card.id;
            const isEditing = editingId === card.id;

            return (
              <article
                key={card.id}
                className="surface-card rounded-2xl p-5 transition-all duration-150 hover:border-slate-300 hover:shadow-[0_2px_6px_rgba(15,23,42,0.05),0_10px_22px_-8px_rgba(15,23,42,0.07)]"
              >
                {/* Line 1: Who */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={cx("h-2.5 w-2.5 shrink-0 rounded-full", dotClass)}
                      aria-hidden="true"
                    />
                    <span className="text-xs font-semibold text-slate-700">
                      {whoLabel}
                    </span>
                  </div>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 tabular-nums">
                    {costLine}
                  </span>
                </div>

                {/* Line 2: What (1 plain sentence) */}
                <p className="mt-2.5 text-[15px] font-medium leading-snug text-slate-900">
                  {whatLine}
                </p>

                {/* Line 3: Quiet reassurance / impact pill */}
                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  {card.why && <span className="line-clamp-1">{card.why}</span>}
                </div>

                {/* Inline quick edit box */}
                {isEditing ? (
                  <div className="mt-3 space-y-2.5 rounded-lg border border-slate-200 bg-[#FAFAF9] p-3">
                    <Textarea
                      label="Edit what your employee should do"
                      value={draftAction}
                      onChange={(e) => setDraftAction(e.target.value)}
                      rows={2}
                      placeholder="Adjust the message, price, or detail..."
                    />
                    <div className="flex items-center gap-2">
                      <Button
                        variant="primary"
                        size="sm"
                        loading={isBusy}
                        leftIcon={<Check className="h-3.5 w-3.5" />}
                        onClick={() => submitEdit(card)}
                      >
                        Save &amp; Approve
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={isBusy}
                        onClick={cancelEdit}
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                ) : (
                  /* Line 4: Actions */
                  <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-[#F0EEEA] pt-3">
                    <Button
                      variant="primary"
                      size="sm"
                      loading={isBusy}
                      leftIcon={<Check className="h-3.5 w-3.5" />}
                      onClick={() => onDecide(card.id, "approved")}
                    >
                      Approve
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={isBusy}
                      leftIcon={<Pencil className="h-3.5 w-3.5" />}
                      onClick={() => startEdit(card)}
                    >
                      Edit
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={isBusy}
                      leftIcon={<X className="h-3.5 w-3.5" />}
                      onClick={() => onDecide(card.id, "rejected")}
                    >
                      Skip
                    </Button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
