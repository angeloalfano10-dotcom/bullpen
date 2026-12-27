"use client";

import * as React from "react";
import { Sparkles, Zap } from "lucide-react";
import type {
  Agent,
  ApprovalType,
  TaskCategory,
  TaskPriority,
} from "@/types/polsia";
import { Button, Input, Modal, Textarea, Toggle } from "@/components/ui";
import { APPROVAL_TYPE_LABELS, TASK_CATEGORY_LABELS } from "./types";

export interface NewTaskPayload {
  mode: "task" | "approval";
  title: string;
  description: string;
  category: TaskCategory;
  priority: TaskPriority;
  agentId: string;
  creditCost: number;
  approvalType: ApprovalType;
  proposedAction: string;
  rationale: string;
  riskLevel: "low" | "medium" | "high";
}

export interface NewTaskModalProps {
  open: boolean;
  agents: Agent[];
  submitting: boolean;
  defaultMode?: "task" | "approval";
  onClose: () => void;
  onSubmit: (payload: NewTaskPayload) => Promise<void>;
}

export function NewTaskModal({
  open,
  agents,
  submitting,
  defaultMode = "task",
  onClose,
  onSubmit,
}: NewTaskModalProps) {
  const [requireApproval, setRequireApproval] = React.useState(
    defaultMode === "approval"
  );
  const [title, setTitle] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [category, setCategory] = React.useState<TaskCategory>("engineering");
  const [priority, setPriority] = React.useState<TaskPriority>("medium");
  const [agentId, setAgentId] = React.useState("");
  const [creditCost, setCreditCost] = React.useState(1);
  const [approvalType, setApprovalType] = React.useState<ApprovalType>("task");
  const [proposedAction, setProposedAction] = React.useState("");
  const [rationale, setRationale] = React.useState("");
  const [riskLevel, setRiskLevel] = React.useState<"low" | "medium" | "high">(
    "low"
  );
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (open) {
      setRequireApproval(defaultMode === "approval");
      setAgentId((prev) => prev || agents[0]?.id || "agent_1");
      setError(null);
    }
  }, [open, defaultMode, agents]);

  const reset = () => {
    setTitle("");
    setDescription("");
    setCategory("engineering");
    setPriority("medium");
    setCreditCost(1);
    setApprovalType("task");
    setProposedAction("");
    setRationale("");
    setRiskLevel("low");
    setError(null);
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError("Enter a clear task title.");
      return;
    }
    if (!description.trim()) {
      setError("Describe the outcome you want Bullpen to deliver.");
      return;
    }
    setError(null);

    await onSubmit({
      mode: requireApproval ? "approval" : "task",
      title: title.trim(),
      description: description.trim(),
      category,
      priority,
      agentId: agentId || agents[0]?.id || "agent_1",
      creditCost: Math.max(1, Math.min(50, Number(creditCost) || 1)),
      approvalType,
      proposedAction: proposedAction.trim() || title.trim(),
      rationale:
        rationale.trim() || "Queued manually from Tasks & Approvals workspace.",
      riskLevel,
    });
    reset();
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      size="lg"
      title={requireApproval ? "Queue approval proposal" : "New autonomous task"}
      description={
        requireApproval
          ? "Create a 'Just say yes.' card for review before agents execute."
          : "Dispatch a task directly to your AI agent fleet."
      }
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={handleClose} disabled={submitting}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="new-task-form"
            variant={requireApproval ? "live" : "primary"}
            size="sm"
            loading={submitting}
            leftIcon={
              requireApproval ? (
                <Sparkles className="h-3.5 w-3.5" />
              ) : (
                <Zap className="h-3.5 w-3.5" />
              )
            }
          >
            {requireApproval
              ? "Add to Approval Queue"
              : `Run Task (${creditCost} cr)`}
          </Button>
        </>
      }
    >
      <form id="new-task-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="rounded-xl border border-zinc-200/80 bg-zinc-50/80 p-3.5 dark:border-zinc-800 dark:bg-zinc-900/50">
          <Toggle
            checked={requireApproval}
            onChange={setRequireApproval}
            label="Require 'Just say yes.' approval first"
            description="Creates an approval card in /api/approvals instead of running immediately."
          />
        </div>

        {error && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
            {error}
          </div>
        )}

        <Input
          label="Title"
          placeholder="e.g. Ship pricing comparison table on landing page"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
        />

        <Textarea
          label="Outcome / instructions"
          placeholder="Describe what done looks like, target URLs, constraints, or expected metrics..."
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          required
        />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="space-y-1.5">
            <label
              htmlFor="task-agent"
              className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
            >
              Assigned agent
            </label>
            <select
              id="task-agent"
              value={agentId}
              onChange={(e) => setAgentId(e.target.value)}
              className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-2.5 text-sm text-zinc-900 focus:border-zinc-900 focus:outline-none focus:ring-2 focus:ring-zinc-900/10 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
            >
              {agents.length === 0 ? (
                <option value="agent_1">Bullpen Co-Founder</option>
              ) : (
                agents.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({a.role})
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="task-category"
              className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
            >
              Category
            </label>
            <select
              id="task-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as TaskCategory)}
              className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-2.5 text-sm text-zinc-900 focus:border-zinc-900 focus:outline-none focus:ring-2 focus:ring-zinc-900/10 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
            >
              {(Object.keys(TASK_CATEGORY_LABELS) as TaskCategory[]).map(
                (cat) => (
                  <option key={cat} value={cat}>
                    {TASK_CATEGORY_LABELS[cat]}
                  </option>
                )
              )}
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="task-priority"
              className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
            >
              Priority
            </label>
            <select
              id="task-priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value as TaskPriority)}
              className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-2.5 text-sm text-zinc-900 focus:border-zinc-900 focus:outline-none focus:ring-2 focus:ring-zinc-900/10 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="urgent">Urgent</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Input
            label="Estimated credit cost"
            type="number"
            min={1}
            max={50}
            value={creditCost}
            onChange={(e) => setCreditCost(Number(e.target.value))}
            hint="Baseline autonomous task = 1 credit."
          />

          {requireApproval && (
            <div className="space-y-1.5">
              <label
                htmlFor="approval-risk"
                className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                Risk level
              </label>
              <select
                id="approval-risk"
                value={riskLevel}
                onChange={(e) =>
                  setRiskLevel(e.target.value as "low" | "medium" | "high")
                }
                className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-2.5 text-sm text-zinc-900 focus:border-zinc-900 focus:outline-none focus:ring-2 focus:ring-zinc-900/10 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
              >
                <option value="low">Low risk</option>
                <option value="medium">Medium risk</option>
                <option value="high">High risk</option>
              </select>
            </div>
          )}
        </div>

        {requireApproval && (
          <div className="space-y-3 border-t border-zinc-100 pt-3 dark:border-zinc-800">
            <div className="space-y-1.5">
              <label
                htmlFor="approval-type"
                className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                Approval type
              </label>
              <select
                id="approval-type"
                value={approvalType}
                onChange={(e) =>
                  setApprovalType(e.target.value as ApprovalType)
                }
                className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-2.5 text-sm text-zinc-900 focus:border-zinc-900 focus:outline-none focus:ring-2 focus:ring-zinc-900/10 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
              >
                {(Object.keys(APPROVAL_TYPE_LABELS) as ApprovalType[]).map(
                  (type) => (
                    <option key={type} value={type}>
                      {APPROVAL_TYPE_LABELS[type]}
                    </option>
                  )
                )}
              </select>
            </div>
            <Input
              label="Proposed action"
              placeholder="e.g. Deploy commit to production after smoke test"
              value={proposedAction}
              onChange={(e) => setProposedAction(e.target.value)}
            />
            <Input
              label="Rationale"
              placeholder="Why should the founder say yes?"
              value={rationale}
              onChange={(e) => setRationale(e.target.value)}
            />
          </div>
        )}
      </form>
    </Modal>
  );
}
