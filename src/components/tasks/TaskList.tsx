"use client";

import * as React from "react";
import {
  ChevronRight,
  RotateCcw,
  Search,
  Terminal,
  Zap,
} from "lucide-react";
import type { Agent, Task, TaskCategory, TaskStatus } from "@/types/polsia";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Tabs,
  cx,
} from "@/components/ui";
import { formatRelativeTime } from "@/lib/utils";
import {
  TASK_CATEGORY_LABELS,
  TASK_PRIORITY_META,
  TASK_STATUS_META,
} from "./types";

export type TaskFilterTab = "all" | "running" | "completed" | "failed" | "queued";

export interface TaskListProps {
  tasks: Task[];
  agents: Agent[];
  retryingId: string | null;
  onSelectTask: (task: Task) => void;
  onRetryTask: (task: Task) => Promise<void>;
  onCreateTask: () => void;
}

export function TaskList({
  tasks,
  agents,
  retryingId,
  onSelectTask,
  onRetryTask,
  onCreateTask,
}: TaskListProps) {
  const [tab, setTab] = React.useState<TaskFilterTab>("all");
  const [search, setSearch] = React.useState("");
  const [categoryFilter, setCategoryFilter] = React.useState<"all" | TaskCategory>(
    "all"
  );

  const counts = React.useMemo(() => {
    const map: Record<TaskFilterTab, number> = {
      all: tasks.length,
      running: 0,
      completed: 0,
      failed: 0,
      queued: 0,
    };
    tasks.forEach((t) => {
      if (t.status === "running") map.running += 1;
      else if (t.status === "completed") map.completed += 1;
      else if (t.status === "failed") map.failed += 1;
      else if (t.status === "queued") map.queued += 1;
    });
    return map;
  }, [tasks]);

  const filteredTasks = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((task) => {
      if (tab !== "all" && task.status !== tab) return false;
      if (categoryFilter !== "all" && task.category !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      const agentName =
        agents.find((a) => a.id === task.agentId)?.name.toLowerCase() ?? "";
      return (
        task.title.toLowerCase().includes(q) ||
        task.description.toLowerCase().includes(q) ||
        task.category.toLowerCase().includes(q) ||
        agentName.includes(q)
      );
    });
  }, [tasks, tab, categoryFilter, search, agents]);

  const tabItems: Array<{ value: TaskFilterTab; label: string; count: number }> = [
    { value: "all", label: "All", count: counts.all },
    { value: "running", label: "Running", count: counts.running },
    { value: "completed", label: "Completed", count: counts.completed },
    { value: "failed", label: "Failed", count: counts.failed },
    { value: "queued", label: "Queued", count: counts.queued },
  ];

  const getAgent = (agentId: string) => agents.find((a) => a.id === agentId);

  return (
    <section aria-label="Task execution list" className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <h2 className="font-serif text-xl tracking-tight text-zinc-950 dark:text-zinc-50">
            Tasks
          </h2>
          <Tabs
            items={tabItems}
            value={tab}
            onChange={(v) => setTab(v as TaskFilterTab)}
          />
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="w-full sm:w-56">
            <Input
              placeholder="Search tasks or agents..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              leftIcon={<Search className="h-3.5 w-3.5" />}
              aria-label="Search tasks"
            />
          </div>
          <select
            value={categoryFilter}
            onChange={(e) =>
              setCategoryFilter(e.target.value as "all" | TaskCategory)
            }
            aria-label="Filter by category"
            className="h-9 rounded-lg border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 focus:border-zinc-900 focus:outline-none focus:ring-2 focus:ring-zinc-900/10 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300"
          >
            <option value="all">All categories</option>
            {(Object.keys(TASK_CATEGORY_LABELS) as TaskCategory[]).map((cat) => (
              <option key={cat} value={cat}>
                {TASK_CATEGORY_LABELS[cat]}
              </option>
            ))}
          </select>
        </div>
      </div>

      <Card padding="none" className="overflow-hidden">
        {filteredTasks.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<Terminal className="h-5 w-5" />}
              title="No matching tasks"
              description={
                tasks.length === 0
                  ? "Create your first task or approve a pending card above to kick off autonomous execution."
                  : "Adjust your status tab or search query to see more tasks."
              }
              action={
                <Button variant="outline" size="sm" onClick={onCreateTask}>
                  New task
                </Button>
              }
              className="border-none bg-transparent py-8"
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left">
              <thead>
                <tr className="border-b border-zinc-200/80 bg-zinc-50/90 text-[10px] font-semibold tracking-wider text-zinc-500 uppercase dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-400">
                  <th className="px-4 py-2.5">Task</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5">Agent</th>
                  <th className="px-3 py-2.5">Category</th>
                  <th className="px-3 py-2.5">Priority</th>
                  <th className="px-3 py-2.5 text-right">Credits</th>
                  <th className="px-3 py-2.5 text-right">Updated</th>
                  <th className="px-4 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
                {filteredTasks.map((task) => {
                  const statusMeta =
                    TASK_STATUS_META[task.status as TaskStatus] ??
                    TASK_STATUS_META.queued;
                  const priorityMeta =
                    TASK_PRIORITY_META[task.priority] ??
                    TASK_PRIORITY_META.medium;
                  const agent = getAgent(task.agentId);
                  const canRetry =
                    task.status === "failed" || task.status === "cancelled";

                  return (
                    <tr
                      key={task.id}
                      onClick={() => onSelectTask(task)}
                      className={cx(
                        "group cursor-pointer transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-900/60",
                        task.status === "running" &&
                          "bg-orange-50/30 dark:bg-orange-500/5"
                      )}
                    >
                      <td className="max-w-sm px-4 py-3">
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-zinc-950 group-hover:text-zinc-900 dark:text-zinc-50">
                            {task.title}
                          </p>
                          <p className="mt-0.5 truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                            {task.summary ?? task.description}
                          </p>
                          {(task.status === "running" ||
                            task.status === "queued") && (
                            <div className="mt-1.5 flex items-center gap-2">
                              <div className="h-1 w-28 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                                <div
                                  className={cx(
                                    "h-full rounded-full transition-all",
                                    task.status === "running"
                                      ? "bg-[#F97316]"
                                      : "bg-zinc-400"
                                  )}
                                  style={{
                                    width: `${Math.max(4, Math.min(100, task.progress))}%`,
                                  }}
                                />
                              </div>
                              <span className="font-mono text-[10px] text-zinc-500 tabular-nums">
                                {task.progress}%
                              </span>
                            </div>
                          )}
                        </div>
                      </td>

                      <td className="px-3 py-3">
                        <Badge
                          variant={statusMeta.variant}
                          dot
                          pulse={statusMeta.pulse}
                        >
                          {statusMeta.label}
                        </Badge>
                      </td>

                      <td className="px-3 py-3">
                        <div className="flex items-center gap-2">
                          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-[9px] font-semibold text-white dark:bg-zinc-100 dark:text-zinc-950">
                            {agent?.avatarInitials ?? "AI"}
                          </span>
                          <span className="text-xs text-zinc-700 dark:text-zinc-300">
                            {agent?.name ?? "Agent"}
                          </span>
                        </div>
                      </td>

                      <td className="px-3 py-3">
                        <span className="rounded border border-zinc-200/80 bg-zinc-50 px-1.5 py-0.5 text-[10px] font-medium text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
                          {TASK_CATEGORY_LABELS[task.category] ?? task.category}
                        </span>
                      </td>

                      <td className="px-3 py-3">
                        <span className={cx("text-xs", priorityMeta.className)}>
                          {priorityMeta.label}
                        </span>
                      </td>

                      <td className="px-3 py-3 text-right">
                        <span className="inline-flex items-center gap-1 font-mono text-xs text-zinc-800 tabular-nums dark:text-zinc-200">
                          <Zap className="h-3 w-3 text-[#F97316]" />
                          {task.creditCost}
                        </span>
                      </td>

                      <td className="px-3 py-3 text-right font-mono text-[11px] text-zinc-500 tabular-nums dark:text-zinc-400">
                        {formatRelativeTime(task.updatedAt)}
                      </td>

                      <td
                        className="px-4 py-3 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-center justify-end gap-1.5">
                          {canRetry && (
                            <Button
                              variant="outline"
                              size="xs"
                              loading={retryingId === task.id}
                              leftIcon={<RotateCcw className="h-3 w-3" />}
                              onClick={() => onRetryTask(task)}
                            >
                              Retry
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="xs"
                            rightIcon={<ChevronRight className="h-3.5 w-3.5" />}
                            onClick={() => onSelectTask(task)}
                          >
                            Logs
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </section>
  );
}
