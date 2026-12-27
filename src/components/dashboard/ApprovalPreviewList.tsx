"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Check, ChevronDown, ChevronUp, ShieldCheck, X, Zap } from "lucide-react";
import { Badge, Button, Card, EmptyState } from "@/components/ui";
import { cn, formatCurrency, formatRelativeTime } from "@/lib/utils";
import type { Agent, ApprovalCard } from "@/types/polsia";

export interface ApprovalPreviewListProps {
  approvals: ApprovalCard[];
  agentsById: Record<string, Agent>;
  busyId?: string | null;
  onDecide: (approvalId: string, decision: "approved" | "rejected") => Promise<void> | void;
}

const RISK_VARIANT: Record<ApprovalCard["riskLevel"], "success" | "warning" | "danger"> = {
  low: "success",
  medium: "warning",
  high: "danger",
};

const TYPE_LABEL: Record<ApprovalCard["type"], string> = {
  deploy: "Website Update",
  ad_campaign: "Ad Test",
  email_reply: "Inbox Reply",
  site_change: "Page Edit",
  budget: "Budget",
  task: "Task",
  nightshift: "Scheduled Shift",
  infra: "Operations",
  outreach: "Outreach",
  research: "Local Research",
};

export function ApprovalPreviewList({
  approvals,
  agentsById,
  busyId,
  onDecide,
}: ApprovalPreviewListProps) {
  const [expandedId, setExpandedId] = React.useState<string | null>(null);
  const pending = approvals.filter((a) => a.status === "pending");
  const visible = pending.slice(0, 4);

  return (
    <Card padding="none" className="overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b border-zinc-200/80 px-5 py-4 dark:border-zinc-800/80">
        <div className="flex items-center gap-2.5">
          <h2 className="text-sm font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
            Pending approvals
          </h2>
          {pending.length > 0 ? (
            <Badge variant="warning" dot size="sm">
              {pending.length} waiting
            </Badge>
          ) : (
            <Badge variant="success" size="sm">
              All clear
            </Badge>
          )}
        </div>
        <Link
          href="/dashboard/tasks"
          className="inline-flex items-center gap-1 text-xs font-medium text-zinc-500 transition-colors hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-50"
        >
          View queue
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {visible.length === 0 ? (
        <div className="p-5">
          <EmptyState
            icon={<ShieldCheck className="h-5 w-5" />}
            title="No approvals waiting"
            description="Your agents are running smoothly inside configured guardrails. New proposals will appear here."
            action={
              <Link
                href="/dashboard/tasks"
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-900 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
              >
                Open Tasks & Approvals
              </Link>
            }
          />
        </div>
      ) : (
        <ul className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
          {visible.map((card) => {
            const agent = agentsById[card.agentId];
            const isBusy = busyId === card.id;
            const isExpanded = expandedId === card.id;

            return (
              <li
                key={card.id}
                className={cn(
                  "px-5 py-4 transition-colors",
                  isBusy ? "bg-zinc-50/70 opacity-75 dark:bg-zinc-900/40" : "hover:bg-zinc-50/50 dark:hover:bg-zinc-900/20"
                )}
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant="neutral" size="sm">
                        {TYPE_LABEL[card.type] ?? card.type}
                      </Badge>
                      <Badge variant={RISK_VARIANT[card.riskLevel]} size="sm">
                        {card.riskLevel} risk
                      </Badge>
                      {agent && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                          <span
                            className="inline-flex h-4 w-4 items-center justify-center rounded-sm text-[9px] font-semibold text-white"
                            style={{ backgroundColor: agent.accentColor || "#09090b" }}
                          >
                            {agent.avatarInitials}
                          </span>
                          {agent.name}
                        </span>
                      )}
                      <span className="text-[11px] text-zinc-400 dark:text-zinc-500">
                        · {formatRelativeTime(card.createdAt)}
                      </span>
                    </div>

                    <h3 className="mt-2 text-sm font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
                      {card.title}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                      {card.summary}
                    </p>

                    <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] text-zinc-500 tabular-nums dark:text-zinc-400">
                      <span className="inline-flex items-center gap-1 text-zinc-700 dark:text-zinc-300">
                        <Zap className="h-3 w-3 text-[#F97316]" />
                        {card.estimatedCreditCost} {card.estimatedCreditCost === 1 ? "credit" : "credits"}
                      </span>
                      {typeof card.estimatedSpendUsd === "number" && card.estimatedSpendUsd > 0 && (
                        <span>
                          Est. spend {formatCurrency(card.estimatedSpendUsd)}
                        </span>
                      )}
                      <span className="text-zinc-400 dark:text-zinc-500">
                        {card.impactLabel}
                      </span>
                    </div>

                    {card.diffPreview && (
                      <div className="mt-2.5">
                        <button
                          type="button"
                          onClick={() => setExpandedId(isExpanded ? null : card.id)}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-500 hover:text-zinc-950 cursor-pointer dark:text-zinc-400 dark:hover:text-zinc-100"
                        >
                          {isExpanded ? (
                            <>
                              <ChevronUp className="h-3.5 w-3.5" />
                              Hide diff preview
                            </>
                          ) : (
                            <>
                              <ChevronDown className="h-3.5 w-3.5" />
                              Show diff preview
                            </>
                          )}
                        </button>

                        {isExpanded && (
                          <pre className="mt-2 max-h-44 overflow-auto rounded-lg border border-zinc-800 bg-[#0A0A0A] p-3 font-mono text-[11px] leading-relaxed text-zinc-200">
                            {card.diffPreview}
                          </pre>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-2 sm:flex-col sm:items-stretch lg:flex-row">
                    <Button
                      variant="primary"
                      size="sm"
                      loading={isBusy}
                      disabled={isBusy}
                      leftIcon={<Check className="h-3.5 w-3.5" />}
                      onClick={() => onDecide(card.id, "approved")}
                    >
                      Yes
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={isBusy}
                      leftIcon={<X className="h-3.5 w-3.5" />}
                      onClick={() => onDecide(card.id, "rejected")}
                    >
                      Skip
                    </Button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {pending.length > visible.length && (
        <div className="border-t border-zinc-100 bg-zinc-50/50 px-5 py-2.5 text-center dark:border-zinc-800/80 dark:bg-zinc-900/30">
          <Link
            href="/dashboard/tasks"
            className="text-xs font-medium text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-50"
          >
            +{pending.length - visible.length} more pending approval
            {pending.length - visible.length === 1 ? "" : "s"} in queue
          </Link>
        </div>
      )}
    </Card>
  );
}
