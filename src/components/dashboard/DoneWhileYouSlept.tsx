"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, RotateCcw } from "lucide-react";
import { formatRelativeTime } from "@/lib/utils";
import type { Agent, Task } from "@/types/polsia";

export interface DoneWhileYouSleptProps {
  tasks: Task[];
  agentsById: Record<string, Agent>;
}

export function DoneWhileYouSlept({
  tasks,
  agentsById,
}: DoneWhileYouSleptProps) {
  const recentDone = React.useMemo(() => {
    return tasks
      .filter((t) => t.status === "completed" || t.refunded)
      .sort(
        (a, b) =>
          new Date(b.completedAt || b.updatedAt).getTime() -
          new Date(a.completedAt || a.updatedAt).getTime()
      )
      .slice(0, 5);
  }, [tasks]);

  return (
    <section
      aria-label="Done while you slept"
      className="surface-card rounded-2xl p-5"
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold tracking-tight text-slate-900">
          Done while you slept
        </h2>
        <Link
          href="/dashboard/tasks"
          className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 transition-colors hover:text-slate-900"
        >
          Full activity
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {recentDone.length === 0 ? (
        <p className="py-4 text-center text-xs text-slate-500">
          Finished work from your team will show up here.
        </p>
      ) : (
        <ul className="divide-y divide-[#F0EEEA]">
          {recentDone.map((task) => {
            const agent = agentsById[task.agentId];
            const isRefunded = Boolean(task.refunded);
            return (
              <li
                key={task.id}
                className="flex items-start justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-medium text-slate-900">
                    {task.title}
                  </p>
                  <p className="mt-0.5 truncate text-[11px] text-slate-500">
                    {agent ? agent.name : "Your team"} ·{" "}
                    {formatRelativeTime(task.completedAt || task.updatedAt)}
                  </p>
                </div>

                {isRefunded ? (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-medium text-rose-700">
                    <RotateCcw className="h-3 w-3" />
                    Refunded
                  </span>
                ) : (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                    <CheckCircle2 className="h-3 w-3" />
                    Done ✓
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
