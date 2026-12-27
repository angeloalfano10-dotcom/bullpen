"use client";

import * as React from "react";
import {
  CheckCircle2,
  Clock,
  FileCheck2,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
} from "lucide-react";
import type { Agent, Company, Task } from "@/types/polsia";
import { AppShell, type ShellCompany } from "@/components/layout";
import {
  Button,
  Skeleton,
  ToastProvider,
  Toggle,
  useToast,
} from "@/components/ui";
import { cx } from "@/components/ui/cx";
import { formatRelativeTime } from "@/lib/utils";
import { ProofDrawer } from "./ProofDrawer";
import { AdvancedInfraPanel } from "./AdvancedInfraPanel";
import { unwrapData } from "./types";

type ActivityFilter = "all" | "verified" | "running" | "refunded";

const DOT_COLOR_MAP: Record<string, string> = {
  indigo: "bg-indigo-500",
  sky: "bg-sky-500",
  violet: "bg-violet-500",
  amber: "bg-amber-500",
  emerald: "bg-emerald-500",
  slate: "bg-slate-500",
};

function TasksWorkspaceInner() {
  const { toast } = useToast();

  const [companies, setCompanies] = React.useState<Company[]>([]);
  const [activeCompanyId, setActiveCompanyId] = React.useState<string>("");
  const [agents, setAgents] = React.useState<Agent[]>([]);
  const [tasks, setTasks] = React.useState<Task[]>([]);

  const [loading, setLoading] = React.useState(true);
  const [refreshing, setRefreshing] = React.useState(false);
  const [search, setSearch] = React.useState("");
  const [filter, setFilter] = React.useState<ActivityFilter>("all");
  const [showAdvanced, setShowAdvanced] = React.useState(false);

  const [selectedTaskId, setSelectedTaskId] = React.useState<string | null>(
    null
  );
  const [busyTaskId, setBusyTaskId] = React.useState<string | null>(null);

  const loadActivity = React.useCallback(
    async (companyIdOverride?: string, silent = false) => {
      if (!silent) setLoading(true);
      else setRefreshing(true);

      try {
        const compRes = await fetch("/api/companies", { cache: "no-store" });
        let loadedCompanies: Company[] = [];
        if (compRes.ok) {
          const raw = unwrapData<Company[]>(await compRes.json());
          loadedCompanies = Array.isArray(raw) ? raw : [];
        }

        const resolvedCompanyId =
          companyIdOverride ||
          (loadedCompanies.some((c) => c.id === activeCompanyId)
            ? activeCompanyId
            : loadedCompanies[0]?.id || "");

        setCompanies(loadedCompanies);
        if (resolvedCompanyId && resolvedCompanyId !== activeCompanyId) {
          setActiveCompanyId(resolvedCompanyId);
        }

        const qs = resolvedCompanyId
          ? `?companyId=${encodeURIComponent(resolvedCompanyId)}`
          : "";

        const [tasksRes, agentsRes] = await Promise.all([
          fetch(`/api/tasks${qs}`, { cache: "no-store" }),
          fetch(`/api/agents${qs}`, { cache: "no-store" }),
        ]);

        if (tasksRes.ok) {
          const taskData = unwrapData<Task[]>(await tasksRes.json());
          setTasks(Array.isArray(taskData) ? taskData : []);
        }

        if (agentsRes.ok) {
          const agentData = unwrapData<Agent[]>(await agentsRes.json());
          setAgents(Array.isArray(agentData) ? agentData : []);
        }
      } catch (err) {
        toast({
          title: "Could not load activity",
          description:
            err instanceof Error ? err.message : "Please try again.",
          variant: "error",
        });
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [activeCompanyId, toast]
  );

  React.useEffect(() => {
    void loadActivity();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const activeCompany =
    companies.find((c) => c.id === activeCompanyId) ?? companies[0] ?? null;

  const agentsById = React.useMemo(() => {
    const map: Record<string, Agent> = {};
    for (const a of agents) map[a.id] = a;
    return map;
  }, [agents]);

  const verifiedCount = tasks.filter(
    (t) => t.status === "completed" && !t.refunded
  ).length;
  const runningCount = tasks.filter(
    (t) => t.status === "running"
  ).length;
  const refundedCount = tasks.filter((t) => Boolean(t.refunded)).length;
  const totalRefundedCredits = tasks.reduce(
    (sum, t) => sum + (t.refunded ? t.refundAmount ?? t.creditCost : 0),
    0
  );

  const filteredTasks = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...tasks]
      .sort(
        (a, b) =>
          new Date(b.updatedAt || b.createdAt).getTime() -
          new Date(a.updatedAt || a.createdAt).getTime()
      )
      .filter((t) => {
        if (filter === "verified") return t.status === "completed" && !t.refunded;
        if (filter === "running")
          return t.status === "running";
        if (filter === "refunded") return Boolean(t.refunded);
        return true;
      })
      .filter((t) => {
        if (!q) return true;
        const agentName = agentsById[t.agentId]?.name ?? "";
        return (
          t.title.toLowerCase().includes(q) ||
          (t.summary || "").toLowerCase().includes(q) ||
          t.description.toLowerCase().includes(q) ||
          agentName.toLowerCase().includes(q)
        );
      });
  }, [tasks, filter, search, agentsById]);

  const selectedTask = tasks.find((t) => t.id === selectedTaskId) ?? null;

  const handleRetryTask = async (task: Task) => {
    setBusyTaskId(task.id);
    try {
      const res = await fetch("/api/tasks", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: task.id, action: "retry" }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error || "Could not run task again.");
      toast({
        variant: "success",
        title: "Retrying",
        description: `Working on "${task.title}" again.`,
      });
      await loadActivity(activeCompany?.id, true);
    } catch (err) {
      toast({
        variant: "error",
        title: "Retry failed",
        description: err instanceof Error ? err.message : "Please try again.",
      });
    } finally {
      setBusyTaskId(null);
    }
  };

  const handleCancelTask = async (task: Task) => {
    setBusyTaskId(task.id);
    try {
      const res = await fetch("/api/tasks", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: task.id, action: "cancel" }),
      });
      const body = (await res.json().catch(() => null)) as {
        message?: string;
        error?: string;
      } | null;
      if (!res.ok) throw new Error(body?.error || "Could not stop task.");
      toast({
        variant: "default",
        title: "Stopped & auto-refunded",
        description:
          body?.message || "100% of credits for this task were returned.",
      });
      await loadActivity(activeCompany?.id, true);
    } catch (err) {
      toast({
        variant: "error",
        title: "Could not stop task",
        description: err instanceof Error ? err.message : "Please try again.",
      });
    } finally {
      setBusyTaskId(null);
    }
  };

  const shellCompanies: ShellCompany[] = companies.map((c) => ({
    id: c.id,
    name: c.name,
    domain: c.customDomain || c.domain,
    plan: c.subscriptionTier
      ? c.subscriptionTier.charAt(0).toUpperCase() + c.subscriptionTier.slice(1)
      : undefined,
    credits: c.creditBalance,
  }));

  return (
    <AppShell
      title="Activity"
      subtitle="Every action your team has taken, with proof and automatic credit refunds if anything fails."
      companies={shellCompanies}
      activeCompanyId={activeCompany?.id}
      onSelectCompany={(id) => {
        setActiveCompanyId(id);
        void loadActivity(id, true);
      }}
      credits={activeCompany?.creditBalance}
      pendingApprovals={activeCompany?.pendingApprovalsCount ?? 0}
      headerActions={
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 rounded-lg border border-[#E6E4E0] bg-white px-3 py-1.5">
            <span className="text-xs font-medium text-slate-600">Advanced</span>
            <Toggle
              size="sm"
              checked={showAdvanced}
              onChange={setShowAdvanced}
            />
          </div>
          <Button
            variant="outline"
            size="sm"
            loading={refreshing}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            onClick={() => void loadActivity(activeCompany?.id, true)}
          >
            Refresh
          </Button>
        </div>
      }
    >
      <div className="space-y-6">
        {/* Compact 3-stat strip */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-[#E6E4E0] bg-white px-4 py-3.5">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Finished work</span>
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
            </div>
            <p className="mt-1 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
              {loading ? "—" : verifiedCount}
            </p>
          </div>

          <div className="rounded-xl border border-[#E6E4E0] bg-white px-4 py-3.5">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Running right now</span>
              <Clock className="h-4 w-4 text-amber-500" />
            </div>
            <p className="mt-1 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
              {loading ? "—" : runningCount}
            </p>
          </div>

          <div className="rounded-xl border border-rose-200/70 bg-rose-50/40 px-4 py-3.5">
            <div className="flex items-center justify-between text-xs text-rose-700">
              <span>Auto-Refunded (100% Guarantee)</span>
              <ShieldCheck className="h-4 w-4 text-rose-500" />
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <p className="text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
                {loading ? "—" : refundedCount}
              </p>
              {!loading && totalRefundedCredits > 0 && (
                <span className="text-xs font-medium text-rose-700 tabular-nums">
                  +{totalRefundedCredits} credits returned
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Search & filter bar */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search activity or employee..."
              className="h-9 w-full rounded-lg border border-[#E6E4E0] bg-white pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: "all", label: "All", count: tasks.length },
                { id: "verified", label: "Done ✓", count: verifiedCount },
                { id: "running", label: "Running", count: runningCount },
                { id: "refunded", label: "Refunded", count: refundedCount },
              ] as const
            ).map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => setFilter(pill.id)}
                className={cx(
                  "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors cursor-pointer",
                  filter === pill.id
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-[#E6E4E0] bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900"
                )}
              >
                <span>{pill.label}</span>
                <span
                  className={cx(
                    "tabular-nums text-[11px]",
                    filter === pill.id ? "text-slate-300" : "text-slate-400"
                  )}
                >
                  {pill.count}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Timeline list */}
        {loading ? (
          <div className="space-y-3">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-20 w-full rounded-xl" />
            ))}
          </div>
        ) : filteredTasks.length === 0 ? (
          <div className="rounded-xl border border-[#E6E4E0] bg-white px-6 py-12 text-center">
            <p className="text-sm font-semibold text-slate-900">
              No matching activity
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Try clearing your search or switching filters.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#F0EEEA] overflow-hidden rounded-xl border border-[#E6E4E0] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            {filteredTasks.map((task) => {
              const agent = agentsById[task.agentId];
              const dotClass =
                DOT_COLOR_MAP[agent?.dotColor ?? "indigo"] ?? "bg-indigo-500";
              const isRefunded = Boolean(task.refunded);
              const isRunning =
                task.status === "running";

              return (
                <div
                  key={task.id}
                  className="flex flex-col gap-3 px-4 py-4 transition-colors hover:bg-[#FAFAF9] sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <span
                      className={cx(
                        "mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full",
                        dotClass
                      )}
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-medium text-slate-900">
                          {task.title}
                        </h3>
                        {isRefunded ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-medium text-rose-700">
                            <RotateCcw className="h-3 w-3" />
                            Refunded
                          </span>
                        ) : isRunning ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-500" />
                            Running
                          </span>
                        ) : task.status !== "completed" ? (
                          <span className="rounded-full border border-slate-200 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                            {task.status === "queued" ? "Not started" : task.status === "failed" ? "Failed" : "Cancelled"}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                            <CheckCircle2 className="h-3 w-3" />
                            Done ✓
                          </span>
                        )}
                      </div>
                      <p className="mt-1 line-clamp-1 text-xs text-slate-500">
                        {task.summary || task.description}
                      </p>
                      <p className="mt-1 text-[11px] text-slate-400 tabular-nums">
                        {agent ? agent.name : "Your team"} ·{" "}
                        {formatRelativeTime(task.completedAt || task.updatedAt)}{" "}
                        ·{" "}
                        {isRefunded
                          ? `+${task.refundAmount ?? task.creditCost} credits returned`
                          : `${task.creditCost} ${
                              task.creditCost === 1 ? "credit" : "credits"
                            }`}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2 pl-5 sm:pl-0">
                    <Button
                      variant="outline"
                      size="xs"
                      leftIcon={<FileCheck2 className="h-3.5 w-3.5" />}
                      onClick={() => setSelectedTaskId(task.id)}
                    >
                      View Proof
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Progressive disclosure: Advanced technical panel (off by default) */}
        {showAdvanced && <AdvancedInfraPanel companyId={activeCompany?.id} />}
      </div>

      <ProofDrawer
        task={selectedTask}
        agent={selectedTask ? agentsById[selectedTask.agentId] : undefined}
        busy={busyTaskId === selectedTask?.id}
        onClose={() => setSelectedTaskId(null)}
        onRetry={(t) => void handleRetryTask(t)}
        onCancel={(t) => void handleCancelTask(t)}
      />
    </AppShell>
  );
}

export function TasksWorkspace() {
  return (
    <ToastProvider>
      <TasksWorkspaceInner />
    </ToastProvider>
  );
}
