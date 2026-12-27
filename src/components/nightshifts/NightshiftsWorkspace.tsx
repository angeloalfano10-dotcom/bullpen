"use client";

import * as React from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Moon,
  Play,
  RefreshCw,
  Zap,
} from "lucide-react";
import { AppShell, type ShellCompany } from "@/components/layout";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Skeleton,
  ToastCard,
  type ToastItem,
} from "@/components/ui";
import { formatRelativeTime } from "@/lib/utils";
import type { Company, Nightshift } from "@/types/polsia";
import { LoopCard } from "./LoopCard";
import { RunHistory } from "./RunHistory";
import {
  ScheduleConfigurator,
  type ScheduleDraft,
} from "./ScheduleConfigurator";

const DEFAULT_SCHEDULE: ScheduleDraft = {
  cadence: "nightly",
  windowStart: "01:00",
  windowEnd: "05:00",
  timezone: "UTC",
  autonomyLevel: "balanced",
};

function unwrapData<T>(payload: unknown): T {
  if (
    payload &&
    typeof payload === "object" &&
    "data" in payload &&
    (payload as { data?: unknown }).data !== undefined
  ) {
    return (payload as { data: T }).data;
  }
  return payload as T;
}

export function NightshiftsWorkspace() {
  const [companies, setCompanies] = React.useState<Company[]>([]);
  const [activeCompanyId, setActiveCompanyId] = React.useState<string>("");
  const [loops, setLoops] = React.useState<Nightshift[]>([]);
  const [loading, setLoading] = React.useState<boolean>(true);
  const [refreshing, setRefreshing] = React.useState<boolean>(false);
  const [error, setError] = React.useState<string | null>(null);
  const [savingSchedule, setSavingSchedule] = React.useState<boolean>(false);
  const [togglingIds, setTogglingIds] = React.useState<Record<string, boolean>>(
    {}
  );
  const [runningIds, setRunningIds] = React.useState<Record<string, boolean>>(
    {}
  );
  const [runningAll, setRunningAll] = React.useState<boolean>(false);
  const [toast, setToast] = React.useState<ToastItem | null>(null);

  const toastTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = React.useCallback(
    (item: Omit<ToastItem, "id">) => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      setToast({ ...item, id: String(Date.now()) });
      toastTimerRef.current = setTimeout(() => setToast(null), 4000);
    },
    []
  );

  React.useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const fetchCompanies = React.useCallback(async () => {
    try {
      const res = await fetch("/api/companies", { cache: "no-store" });
      if (!res.ok) return [];
      const json = await res.json();
      const list = unwrapData<Company[]>(json);
      if (Array.isArray(list)) {
        setCompanies(list);
        setActiveCompanyId((prev) => prev || list[0]?.id || "");
        return list;
      }
    } catch {
      // Companies endpoint optional for fallback rendering
    }
    return [];
  }, []);

  const fetchNightshifts = React.useCallback(
    async (companyId?: string, silent = false) => {
      if (silent) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);
      try {
        const query = companyId
          ? `?companyId=${encodeURIComponent(companyId)}`
          : "";
        const res = await fetch(`/api/nightshifts${query}`, {
          cache: "no-store",
        });
        if (!res.ok) {
          const errJson = await res.json().catch(() => null);
          throw new Error(
            (errJson as { error?: string } | null)?.error ??
              `Failed to load nightshifts (${res.status})`
          );
        }
        const json = await res.json();
        const data = unwrapData<Nightshift[]>(json);
        setLoops(Array.isArray(data) ? data : []);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Could not load nightshift schedules."
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    []
  );

  React.useEffect(() => {
    let mounted = true;
    (async () => {
      const list = await fetchCompanies();
      if (!mounted) return;
      await fetchNightshifts(list[0]?.id);
    })();
    return () => {
      mounted = false;
    };
  }, [fetchCompanies, fetchNightshifts]);

  const handleSelectCompany = async (companyId: string) => {
    setActiveCompanyId(companyId);
    await fetchNightshifts(companyId);
  };

  const activeCompany = companies.find((c) => c.id === activeCompanyId);
  const shellCompanies: ShellCompany[] = companies.map((c) => ({
    id: c.id,
    name: c.name,
    domain: c.customDomain ?? c.domain,
    plan: c.subscriptionTier,
    credits: c.creditBalance,
  }));

  const enabledLoops = loops.filter((l) => l.enabled);
  const totalRuns = loops.reduce((sum, l) => sum + l.totalRuns, 0);
  const totalCreditsSpent = loops.reduce(
    (sum, l) => sum + l.totalCreditsSpent,
    0
  );
  const nextRunLoop = React.useMemo(() => {
    const active = loops.filter((l) => l.enabled && l.nextRunAt);
    if (active.length === 0) return null;
    return active.sort(
      (a, b) =>
        new Date(a.nextRunAt).getTime() - new Date(b.nextRunAt).getTime()
    )[0];
  }, [loops]);

  const currentSchedule: ScheduleDraft = React.useMemo(() => {
    const ref = enabledLoops[0] ?? loops[0];
    if (!ref) return DEFAULT_SCHEDULE;
    return {
      cadence: ref.cadence,
      windowStart: ref.windowStart,
      windowEnd: ref.windowEnd,
      timezone: ref.timezone,
      autonomyLevel: ref.autonomyLevel,
    };
  }, [enabledLoops, loops]);

  const handleSaveSchedule = async (draft: ScheduleDraft) => {
    if (loops.length === 0) return;
    setSavingSchedule(true);
    try {
      await Promise.all(
        loops.map(async (loop) => {
          const res = await fetch("/api/nightshifts", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              id: loop.id,
              cadence: draft.cadence,
              windowStart: draft.windowStart,
              windowEnd: draft.windowEnd,
              timezone: draft.timezone,
              autonomyLevel: draft.autonomyLevel,
            }),
          });
          if (!res.ok) {
            throw new Error(`Failed updating ${loop.name}`);
          }
        })
      );
      await fetchNightshifts(activeCompanyId || undefined, true);
      showToast({
        title: "Schedule saved",
        description: `${draft.cadence.replace("_", " ")} window set to ${draft.windowStart}–${draft.windowEnd} ${draft.timezone}.`,
        variant: "success",
      });
    } catch (err) {
      showToast({
        title: "Could not save schedule",
        description:
          err instanceof Error ? err.message : "Please try again.",
        variant: "error",
      });
    } finally {
      setSavingSchedule(false);
    }
  };

  const handleToggleLoop = async (loop: Nightshift, enabled: boolean) => {
    setTogglingIds((prev) => ({ ...prev, [loop.id]: true }));
    setLoops((prev) =>
      prev.map((item) => (item.id === loop.id ? { ...item, enabled } : item))
    );
    try {
      const res = await fetch("/api/nightshifts", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: loop.id, enabled }),
      });
      if (!res.ok) {
        throw new Error(`Failed to ${enabled ? "resume" : "pause"} ${loop.name}`);
      }
      const json = await res.json();
      const updated = unwrapData<Nightshift>(json);
      if (updated && updated.id) {
        setLoops((prev) =>
          prev.map((item) => (item.id === updated.id ? updated : item))
        );
      }
      showToast({
        title: enabled ? "Loop resumed" : "Loop paused",
        description: `${loop.name} is now ${enabled ? "armed for overnight runs" : "paused"}.`,
        variant: enabled ? "success" : "default",
      });
    } catch (err) {
      setLoops((prev) =>
        prev.map((item) =>
          item.id === loop.id ? { ...item, enabled: !enabled } : item
        )
      );
      showToast({
        title: "Update failed",
        description: err instanceof Error ? err.message : "Please try again.",
        variant: "error",
      });
    } finally {
      setTogglingIds((prev) => ({ ...prev, [loop.id]: false }));
    }
  };

  const handleRunNow = async (loop: Nightshift) => {
    setRunningIds((prev) => ({ ...prev, [loop.id]: true }));
    try {
      const res = await fetch("/api/nightshifts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "run",
          id: loop.id,
          companyId: loop.companyId,
        }),
      });
      if (!res.ok) {
        const errJson = await res.json().catch(() => null);
        throw new Error(
          (errJson as { error?: string } | null)?.error ??
            `Run failed for ${loop.name}`
        );
      }
      await Promise.all([
        fetchNightshifts(activeCompanyId || undefined, true),
        fetchCompanies(),
      ]);
      showToast({
        title: "Nightshift complete",
        description: `${loop.name} finished and logged a new diff.`,
        variant: "success",
      });
    } catch (err) {
      showToast({
        title: "Run failed",
        description:
          err instanceof Error ? err.message : "Retry for 1 credit.",
        variant: "error",
      });
    } finally {
      setRunningIds((prev) => ({ ...prev, [loop.id]: false }));
    }
  };

  const handleRunAllActive = async () => {
    const targets = enabledLoops.length > 0 ? enabledLoops : loops.slice(0, 1);
    if (targets.length === 0) return;
    setRunningAll(true);
    try {
      for (const loop of targets) {
        await handleRunNow(loop);
      }
    } finally {
      setRunningAll(false);
    }
  };

  const anyRunning =
    runningAll || Object.values(runningIds).some(Boolean);

  return (
    <AppShell
      title="Nightshifts & Loops"
      subtitle="Autonomous overnight cycles that audit, fix, optimize, and report while you sleep."
      companies={shellCompanies}
      activeCompanyId={activeCompanyId}
      onSelectCompany={handleSelectCompany}
      credits={activeCompany?.creditBalance}
      pendingApprovals={activeCompany?.pendingApprovalsCount ?? 0}
      headerActions={
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            loading={refreshing}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            onClick={() => fetchNightshifts(activeCompanyId || undefined, true)}
          >
            Refresh
          </Button>
          <Button
            variant="live"
            size="sm"
            loading={runningAll}
            disabled={loading || loops.length === 0 || anyRunning}
            leftIcon={<Play className="h-3.5 w-3.5" />}
            onClick={handleRunAllActive}
          >
            Run now
          </Button>
        </div>
      }
    >
      {/* Error banner */}
      {error && (
        <div className="mb-5 flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
          <Button
            variant="outline"
            size="xs"
            onClick={() => fetchNightshifts(activeCompanyId || undefined)}
          >
            Retry
          </Button>
        </div>
      )}

      {/* KPI Strip */}
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card padding="sm">
          <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
            <span>Active loops</span>
            <Moon className="h-3.5 w-3.5 text-orange-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-semibold text-zinc-950 tabular-nums dark:text-zinc-50">
              {loading ? "—" : `${enabledLoops.length}/${loops.length}`}
            </span>
            <Badge variant={enabledLoops.length > 0 ? "live" : "neutral"} dot>
              {enabledLoops.length > 0 ? "Armed" : "Paused"}
            </Badge>
          </div>
        </Card>

        <Card padding="sm">
          <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
            <span>Next run</span>
            <Clock className="h-3.5 w-3.5 text-zinc-400" />
          </div>
          <div className="mt-2 font-mono text-lg font-semibold text-zinc-950 tabular-nums dark:text-zinc-50">
            {loading
              ? "—"
              : nextRunLoop
              ? formatRelativeTime(nextRunLoop.nextRunAt)
              : "Paused"}
          </div>
          {nextRunLoop && (
            <p className="mt-0.5 truncate text-[11px] text-zinc-500 dark:text-zinc-400">
              {nextRunLoop.name}
            </p>
          )}
        </Card>

        <Card padding="sm">
          <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
            <span>Total runs</span>
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold text-zinc-950 tabular-nums dark:text-zinc-50">
            {loading ? "—" : totalRuns}
          </div>
        </Card>

        <Card padding="sm">
          <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
            <span>Credits spent</span>
            <Zap className="h-3.5 w-3.5 text-amber-500" />
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold text-zinc-950 tabular-nums dark:text-zinc-50">
            {loading ? "—" : totalCreditsSpent}
          </div>
        </Card>
      </div>

      {/* Main content */}
      {loading ? (
        <div className="space-y-6">
          <Skeleton className="h-64 w-full rounded-xl" />
          <div className="grid gap-4 md:grid-cols-2">
            <Skeleton className="h-48 w-full rounded-xl" />
            <Skeleton className="h-48 w-full rounded-xl" />
            <Skeleton className="h-48 w-full rounded-xl" />
            <Skeleton className="h-48 w-full rounded-xl" />
          </div>
        </div>
      ) : loops.length === 0 ? (
        <EmptyState
          icon={<Moon className="h-5 w-5" />}
          title="No recurring loops configured"
          description="Your company does not have any automated nightshift loops yet. Reload or check back once agents finish provisioning."
          action={
            <Button
              variant="primary"
              size="sm"
              onClick={() => fetchNightshifts(activeCompanyId || undefined)}
            >
              Reload nightshifts
            </Button>
          }
        />
      ) : (
        <div className="space-y-6">
          {/* Overnight Schedule Configurator */}
          <ScheduleConfigurator
            value={currentSchedule}
            enabledCount={enabledLoops.length}
            totalCount={loops.length}
            saving={savingSchedule}
            onSave={handleSaveSchedule}
          />

          {/* Active Recurring Loops Grid */}
          <section aria-labelledby="recurring-loops-heading">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h2
                  id="recurring-loops-heading"
                  className="text-sm font-semibold tracking-tight text-zinc-950 dark:text-zinc-50"
                >
                  Recurring Loops
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Pause, resume, or trigger individual overnight workflows.
                </p>
              </div>
              <Badge variant="outline">
                {loops.length} loops configured
              </Badge>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              {loops.map((loop) => (
                <LoopCard
                  key={loop.id}
                  loop={loop}
                  toggling={Boolean(togglingIds[loop.id])}
                  running={Boolean(runningIds[loop.id])}
                  onToggle={handleToggleLoop}
                  onRunNow={handleRunNow}
                />
              ))}
            </div>
          </section>

          {/* Chronological Run History */}
          <RunHistory loops={loops} />
        </div>
      )}

      {/* Local feedback toast */}
      {toast && (
        <div className="pointer-events-none fixed right-4 bottom-4 z-50 w-full max-w-sm">
          <ToastCard item={toast} onDismiss={() => setToast(null)} />
        </div>
      )}
    </AppShell>
  );
}
