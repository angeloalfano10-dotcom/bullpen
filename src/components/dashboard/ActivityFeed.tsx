"use client";

import Link from "next/link";
import { Activity, ArrowRight, CheckCircle2, Clock, XCircle, Zap } from "lucide-react";
import { Badge, Card, EmptyState } from "@/components/ui";
import { formatRelativeTime } from "@/lib/utils";
import type { Agent, ApprovalCard, Task } from "@/types/polsia";

export interface ActivityFeedProps {
  tasks: Task[];
  approvals: ApprovalCard[];
  agentsById: Record<string, Agent>;
}

interface FeedItem {
  id: string;
  kind: "task" | "approval";
  title: string;
  subtitle: string;
  status: string;
  timestamp: string;
  agent?: Agent;
  creditCost?: number;
}

export function ActivityFeed({ tasks, approvals, agentsById }: ActivityFeedProps) {
  const taskItems: FeedItem[] = tasks.slice(0, 10).map((t) => ({
    id: `task_${t.id}`,
    kind: "task",
    title: t.title,
    subtitle: t.summary || t.description,
    status: t.status,
    timestamp: t.updatedAt || t.createdAt,
    agent: agentsById[t.agentId],
    creditCost: t.creditCost,
  }));

  const decidedApprovals: FeedItem[] = approvals
    .filter((a) => a.status !== "pending" && a.decidedAt)
    .slice(0, 6)
    .map((a) => ({
      id: `approval_${a.id}`,
      kind: "approval",
      title: `${a.status === "approved" ? "Approved" : a.status === "rejected" ? "Skipped" : "Edited"}: ${a.title}`,
      subtitle: a.proposedAction,
      status: a.status,
      timestamp: a.decidedAt || a.createdAt,
      agent: agentsById[a.agentId],
      creditCost: a.status === "approved" ? a.estimatedCreditCost : 0,
    }));

  const items = [...taskItems, ...decidedApprovals]
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
    .slice(0, 8);

  const renderIcon = (status: string) => {
    if (status === "running") {
      return (
        <span className="mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-orange-500/15">
          <span className="h-2 w-2 animate-pulse rounded-full bg-[#F97316]" />
        </span>
      );
    }
    if (status === "completed" || status === "approved") {
      return <CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />;
    }
    if (status === "failed" || status === "rejected" || status === "cancelled") {
      return <XCircle className="mt-1 h-4 w-4 shrink-0 text-rose-500" />;
    }
    return <Clock className="mt-1 h-4 w-4 shrink-0 text-zinc-400" />;
  };

  return (
    <Card padding="none" className="overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b border-zinc-200/80 px-5 py-4 dark:border-zinc-800/80">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
            Recent autonomous activity
          </h2>
          <Badge variant="neutral" size="sm">
            {items.length}
          </Badge>
        </div>
        <Link
          href="/dashboard/tasks"
          className="inline-flex items-center gap-1 text-xs font-medium text-zinc-500 transition-colors hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-50"
        >
          Logs
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {items.length === 0 ? (
        <div className="p-5">
          <EmptyState
            icon={<Activity className="h-5 w-5" />}
            title="No activity yet"
            description="Run a quick command above or approve a card to watch autonomous executions stream in."
          />
        </div>
      ) : (
        <ul className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
          {items.map((item) => (
            <li
              key={item.id}
              className="flex items-start gap-3 px-5 py-3.5 transition-colors hover:bg-zinc-50/50 dark:hover:bg-zinc-900/20"
            >
              {renderIcon(item.status)}

              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="truncate text-xs font-semibold text-zinc-950 dark:text-zinc-50">
                    {item.title}
                  </p>
                  <span className="shrink-0 font-mono text-[10px] text-zinc-400 tabular-nums dark:text-zinc-500">
                    {formatRelativeTime(item.timestamp)}
                  </span>
                </div>

                <p className="mt-0.5 line-clamp-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                  {item.subtitle}
                </p>

                <div className="mt-1.5 flex flex-wrap items-center gap-2 font-mono text-[10px] text-zinc-400 dark:text-zinc-500">
                  {item.agent && (
                    <span className="text-zinc-600 dark:text-zinc-300">
                      {item.agent.name}
                    </span>
                  )}
                  <span className="capitalize">{item.status}</span>
                  {typeof item.creditCost === "number" && item.creditCost > 0 && (
                    <span className="inline-flex items-center gap-0.5 text-zinc-500 tabular-nums dark:text-zinc-400">
                      <Zap className="h-2.5 w-2.5 text-[#F97316]" />
                      {item.creditCost} cr
                    </span>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
