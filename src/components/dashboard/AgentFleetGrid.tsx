"use client";

import Link from "next/link";
import { ArrowRight, Bot } from "lucide-react";
import { Badge, Card, EmptyState } from "@/components/ui";
import { cn, formatNumber } from "@/lib/utils";
import type { Agent, AgentStatus } from "@/types/polsia";

export interface AgentFleetGridProps {
  agents: Agent[];
}

const STATUS_CONFIG: Record<
  AgentStatus,
  { label: string; variant: "live" | "success" | "neutral" | "outline" | "warning"; pulse: boolean }
> = {
  working: { label: "Working", variant: "live", pulse: true },
  active: { label: "Active", variant: "live", pulse: true },
  idle: { label: "Idle", variant: "neutral", pulse: false },
  sleeping: { label: "Sleeping", variant: "outline", pulse: false },
  paused: { label: "Paused", variant: "warning", pulse: false },
};

export function AgentFleetGrid({ agents }: AgentFleetGridProps) {
  const liveCount = agents.filter(
    (a) => a.status === "working" || a.status === "active"
  ).length;

  return (
    <section aria-label="AI agent fleet">
      <div className="mb-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <h2 className="text-sm font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
            Active AI agents fleet
          </h2>
          <Badge variant={liveCount > 0 ? "live" : "neutral"} dot={liveCount > 0} pulse={liveCount > 0} size="sm">
            {liveCount} live / {agents.length} total
          </Badge>
        </div>
        <Link
          href="/dashboard/chat"
          className="inline-flex items-center gap-1 text-xs font-medium text-zinc-500 transition-colors hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-50"
        >
          Message fleet
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {agents.length === 0 ? (
        <EmptyState
          icon={<Bot className="h-5 w-5" />}
          title="No agents assigned"
          description="Launch a company or refresh the workspace to activate your autonomous agent roster."
        />
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {agents.map((agent) => {
            const status = STATUS_CONFIG[agent.status] ?? STATUS_CONFIG.idle;
            const isLive = agent.status === "working" || agent.status === "active";

            return (
              <Card
                key={agent.id}
                interactive
                padding="md"
                className={cn(
                  "flex h-full flex-col justify-between",
                  isLive && "border-l-2 border-l-[#F97316]"
                )}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[11px] font-semibold text-white"
                        style={{ backgroundColor: agent.accentColor || "#09090b" }}
                      >
                        {agent.avatarInitials}
                      </span>
                      <div className="min-w-0">
                        <h3 className="truncate text-sm font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
                          {agent.name}
                        </h3>
                        <p className="truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                          {agent.title}
                        </p>
                      </div>
                    </div>

                    <Badge
                      variant={status.variant}
                      dot
                      pulse={status.pulse}
                      size="sm"
                    >
                      {status.label}
                    </Badge>
                  </div>

                  <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                    {agent.currentActivity}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-zinc-100 pt-2.5 font-mono text-[11px] text-zinc-500 tabular-nums dark:border-zinc-800/80 dark:text-zinc-400">
                  <span>{formatNumber(agent.tasksCompleted)} shipped</span>
                  <span>{formatNumber(agent.creditsConsumed)} cr</span>
                  <span className="text-zinc-700 dark:text-zinc-300">
                    {agent.successRate}% ok
                  </span>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </section>
  );
}
