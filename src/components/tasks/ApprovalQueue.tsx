"use client";

import * as React from "react";
import {
  Check,
  CheckCheck,
  ChevronDown,
  ChevronUp,
  Code2,
  Pencil,
  Sparkles,
  X,
  Zap,
  AlertTriangle,
} from "lucide-react";
import type { Agent, ApprovalCard } from "@/types/polsia";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Textarea,
  cx,
} from "@/components/ui";
import { formatCurrency, formatRelativeTime } from "@/lib/utils";
import {
  APPROVAL_STATUS_META,
  APPROVAL_TYPE_LABELS,
  RISK_VARIANT_MAP,
  extractDiffLines,
} from "./types";

export interface ApprovalQueueProps {
  approvals: ApprovalCard[];
  agents: Agent[];
  busyIds: Set<string>;
  batchBusy: boolean;
  onDecide: (
    approval: ApprovalCard,
    action: "approve" | "reject" | "edit",
    overrides?: { proposedAction?: string; userNote?: string }
  ) => Promise<void>;
  onBatchApprove: (approvalIds: string[]) => Promise<void>;
  onNewProposal: () => void;
}

export function ApprovalQueue({
  approvals,
  agents,
  busyIds,
  batchBusy,
  onDecide,
  onBatchApprove,
  onNewProposal,
}: ApprovalQueueProps) {
  const [showDecided, setShowDecided] = React.useState(false);
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(new Set());
  const [expandedDiffs, setExpandedDiffs] = React.useState<Set<string>>(new Set());
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [editAction, setEditAction] = React.useState("");
  const [editNote, setEditNote] = React.useState("");

  const pendingApprovals = React.useMemo(
    () => approvals.filter((a) => a.status === "pending"),
    [approvals]
  );

  const decidedApprovals = React.useMemo(
    () => approvals.filter((a) => a.status !== "pending"),
    [approvals]
  );

  const visibleList = showDecided ? approvals : pendingApprovals;

  React.useEffect(() => {
    setSelectedIds((prev) => {
      const valid = new Set(pendingApprovals.map((a) => a.id));
      const next = new Set<string>();
      prev.forEach((id) => {
        if (valid.has(id)) next.add(id);
      });
      return next.size === prev.size ? prev : next;
    });
  }, [pendingApprovals]);

  const allPendingSelected =
    pendingApprovals.length > 0 &&
    pendingApprovals.every((a) => selectedIds.has(a.id));

  const selectedCredits = React.useMemo(
    () =>
      pendingApprovals
        .filter((a) => selectedIds.has(a.id))
        .reduce((sum, a) => sum + (a.estimatedCreditCost || 0), 0),
    [pendingApprovals, selectedIds]
  );

  const totalPendingCredits = React.useMemo(
    () =>
      pendingApprovals.reduce((sum, a) => sum + (a.estimatedCreditCost || 0), 0),
    [pendingApprovals]
  );

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (allPendingSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(pendingApprovals.map((a) => a.id)));
    }
  };

  const toggleDiff = (id: string) => {
    setExpandedDiffs((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const startEdit = (card: ApprovalCard) => {
    setEditingId(card.id);
    setEditAction(card.proposedAction);
    setEditNote(card.userNote ?? "");
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditAction("");
    setEditNote("");
  };

  const submitEdit = async (card: ApprovalCard) => {
    await onDecide(card, "edit", {
      proposedAction: editAction.trim() || card.proposedAction,
      userNote: editNote.trim() || undefined,
    });
    cancelEdit();
  };

  const handleBatch = async () => {
    const targetIds =
      selectedIds.size > 0
        ? Array.from(selectedIds)
        : pendingApprovals.map((a) => a.id);
    if (targetIds.length === 0) return;
    await onBatchApprove(targetIds);
    setSelectedIds(new Set());
  };

  const getAgent = (agentId: string) => agents.find((a) => a.id === agentId);

  return (
    <section aria-label="Just say yes approval queue" className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          <h2 className="font-serif text-xl tracking-tight text-zinc-950 dark:text-zinc-50">
            Just say yes.
          </h2>
          <Badge
            variant={pendingApprovals.length > 0 ? "live" : "success"}
            dot={pendingApprovals.length > 0}
            pulse={pendingApprovals.length > 0}
          >
            {pendingApprovals.length} pending
          </Badge>
          {pendingApprovals.length > 0 && (
            <span className="font-mono text-xs text-zinc-500 tabular-nums dark:text-zinc-400">
              {totalPendingCredits} credits queued
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {decidedApprovals.length > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowDecided((v) => !v)}
            >
              {showDecided
                ? "Pending only"
                : `Show history (${decidedApprovals.length})`}
            </Button>
          )}

          {pendingApprovals.length > 0 && (
            <>
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800">
                <input
                  type="checkbox"
                  checked={allPendingSelected}
                  onChange={toggleSelectAll}
                  className="h-3.5 w-3.5 rounded border-zinc-300 accent-zinc-950 dark:border-zinc-700 dark:accent-zinc-100"
                />
                <span>Select all</span>
              </label>

              <Button
                variant="live"
                size="sm"
                loading={batchBusy}
                leftIcon={<CheckCheck className="h-3.5 w-3.5" />}
                onClick={handleBatch}
              >
                {selectedIds.size > 0
                  ? `Batch approve (${selectedIds.size} · ${selectedCredits} cr)`
                  : `Approve all (${pendingApprovals.length})`}
              </Button>
            </>
          )}
        </div>
      </div>

      {visibleList.length === 0 ? (
        <EmptyState
          icon={<Sparkles className="h-5 w-5 text-[#F97316]" />}
          title="All caught up."
          description="No decisions waiting. Your autonomous agents will queue new proposals here before deploying, spending ad budget, or sending sensitive replies."
          action={
            <Button variant="outline" size="sm" onClick={onNewProposal}>
              Queue a proposal
            </Button>
          }
          className="bg-white dark:bg-zinc-950"
        />
      ) : (
        <div className="grid grid-cols-1 gap-3.5 xl:grid-cols-2">
          {visibleList.map((card) => {
            const isPending = card.status === "pending";
            const isBusy = busyIds.has(card.id) || batchBusy;
            const isEditing = editingId === card.id;
            const isSelected = selectedIds.has(card.id);
            const diffOpen = expandedDiffs.has(card.id);
            const agent = getAgent(card.agentId);
            const statusMeta = APPROVAL_STATUS_META[card.status];

            return (
              <Card
                key={card.id}
                padding="none"
                className={cx(
                  "flex flex-col overflow-hidden transition-colors",
                  isPending &&
                    "border-l-2 border-l-[#F97316] bg-white dark:bg-zinc-950",
                  !isPending && "bg-zinc-50/70 opacity-85 dark:bg-zinc-900/40",
                  isSelected && "ring-1 ring-[#F97316]/50"
                )}
              >
                <div className="flex flex-1 flex-col gap-3 p-4 sm:p-5">
                  {/* Top metadata row */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-2.5">
                      {isPending && (
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelect(card.id)}
                          aria-label={`Select approval: ${card.title}`}
                          className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer rounded border-zinc-300 accent-[#F97316] dark:border-zinc-700"
                        />
                      )}
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge variant="outline" size="sm">
                            {APPROVAL_TYPE_LABELS[card.type] ?? card.type}
                          </Badge>
                          <Badge
                            variant={RISK_VARIANT_MAP[card.riskLevel]}
                            size="sm"
                          >
                            {card.riskLevel === "high" && (
                              <AlertTriangle className="h-3 w-3" />
                            )}
                            {card.riskLevel} risk
                          </Badge>
                          {!isPending && (
                            <Badge variant={statusMeta.variant} size="sm">
                              {statusMeta.label}
                            </Badge>
                          )}
                        </div>
                        <h3 className="text-sm font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
                          {card.title}
                        </h3>
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-col items-end gap-0.5 font-mono tabular-nums">
                      <span className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-[11px] font-medium text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100">
                        <Zap className="h-3 w-3 text-[#F97316]" />
                        {card.estimatedCreditCost} cr
                      </span>
                      {typeof card.estimatedSpendUsd === "number" &&
                        card.estimatedSpendUsd > 0 && (
                          <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                            {formatCurrency(card.estimatedSpendUsd, {
                              decimals: 0,
                            })}{" "}
                            spend
                          </span>
                        )}
                    </div>
                  </div>

                  {/* Summary & Rationale */}
                  <p className="text-xs leading-relaxed text-zinc-700 dark:text-zinc-300">
                    {card.summary}
                  </p>

                  <div className="rounded-lg border border-zinc-200/80 bg-zinc-50/90 px-3 py-2 text-[11px] dark:border-zinc-800 dark:bg-zinc-900/60">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-zinc-500 uppercase tracking-wider text-[10px]">
                        Proposed Action
                      </span>
                      <span className="font-mono text-[10px] text-zinc-500">
                        {card.impactLabel}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-zinc-900 dark:text-zinc-100">
                      {card.proposedAction}
                    </p>
                    {card.rationale && (
                      <p className="mt-1.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                        Why: {card.rationale}
                      </p>
                    )}
                  </div>

                  {card.userNote && !isEditing && (
                    <div className="rounded-md border border-sky-200/80 bg-sky-50/70 px-2.5 py-1.5 text-[11px] text-sky-900 dark:border-sky-500/20 dark:bg-sky-500/10 dark:text-sky-200">
                      <span className="font-medium">Note:</span> {card.userNote}
                    </div>
                  )}

                  {/* Collapsible diff preview */}
                  {card.diffPreview && (
                    <div>
                      <button
                        type="button"
                        onClick={() => toggleDiff(card.id)}
                        className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-medium text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-100"
                      >
                        <Code2 className="h-3.5 w-3.5" />
                        <span>{diffOpen ? "Hide diff" : "View diff"}</span>
                        {diffOpen ? (
                          <ChevronUp className="h-3 w-3" />
                        ) : (
                          <ChevronDown className="h-3 w-3" />
                        )}
                      </button>

                      {diffOpen && (
                        <pre className="mt-2 max-h-48 overflow-auto rounded-lg border border-zinc-800 bg-[#0A0A0A] p-3 font-mono text-[11px] leading-relaxed text-zinc-200">
                          {extractDiffLines(card.diffPreview).map((line, i) => (
                            <div
                              key={i}
                              className={cx(
                                "px-1 -mx-1",
                                line.type === "add" &&
                                  "bg-emerald-500/15 text-emerald-300",
                                line.type === "remove" &&
                                  "bg-rose-500/15 text-rose-300",
                                line.type === "hunk" && "text-amber-300",
                                line.type === "meta" && "text-zinc-500"
                              )}
                            >
                              {line.text || " "}
                            </div>
                          ))}
                        </pre>
                      )}
                    </div>
                  )}

                  {/* Inline Edit mode */}
                  {isEditing && (
                    <div className="space-y-2.5 rounded-lg border border-zinc-300 bg-white p-3 dark:border-zinc-700 dark:bg-zinc-900">
                      <Textarea
                        label="Adjust proposed action"
                        rows={2}
                        value={editAction}
                        onChange={(e) => setEditAction(e.target.value)}
                      />
                      <Textarea
                        label="Instruction / note for agent (optional)"
                        rows={2}
                        placeholder="e.g. Keep headline concise and test on 50% of traffic first."
                        value={editNote}
                        onChange={(e) => setEditNote(e.target.value)}
                      />
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          variant="ghost"
                          size="xs"
                          onClick={cancelEdit}
                          disabled={isBusy}
                        >
                          Cancel
                        </Button>
                        <Button
                          variant="primary"
                          size="xs"
                          loading={isBusy}
                          leftIcon={<Check className="h-3 w-3" />}
                          onClick={() => submitEdit(card)}
                        >
                          Save & Approve
                        </Button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Card footer */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-100 bg-zinc-50/70 px-4 py-2.5 sm:px-5 dark:border-zinc-800/80 dark:bg-zinc-900/50">
                  <div className="flex min-w-0 items-center gap-2 text-[11px] text-zinc-500 dark:text-zinc-400">
                    <span
                      className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-[9px] font-semibold text-white dark:bg-zinc-100 dark:text-zinc-950"
                      title={agent?.name ?? card.agentId}
                    >
                      {agent?.avatarInitials ?? "AI"}
                    </span>
                    <span className="truncate font-medium text-zinc-700 dark:text-zinc-300">
                      {agent?.name ?? "Autonomous Agent"}
                    </span>
                    <span className="text-zinc-300 dark:text-zinc-700">·</span>
                    <span className="font-mono">
                      {formatRelativeTime(card.decidedAt ?? card.createdAt)}
                    </span>
                  </div>

                  {isPending && !isEditing && (
                    <div className="flex items-center gap-1.5">
                      <Button
                        variant="ghost"
                        size="xs"
                        disabled={isBusy}
                        leftIcon={<X className="h-3 w-3" />}
                        onClick={() => onDecide(card, "reject")}
                      >
                        Reject
                      </Button>
                      <Button
                        variant="outline"
                        size="xs"
                        disabled={isBusy}
                        leftIcon={<Pencil className="h-3 w-3" />}
                        onClick={() => startEdit(card)}
                      >
                        Edit
                      </Button>
                      <Button
                        variant="primary"
                        size="xs"
                        loading={isBusy}
                        leftIcon={<Check className="h-3 w-3" />}
                        onClick={() => onDecide(card, "approve")}
                      >
                        Approve
                      </Button>
                    </div>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </section>
  );
}
