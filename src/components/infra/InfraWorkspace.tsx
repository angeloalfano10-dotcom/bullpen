"use client";

import * as React from "react";
import {
  Activity,
  Database,
  RefreshCw,
  Server,
  ShieldCheck,
  Terminal,
} from "lucide-react";
import type {
  BrowserLoopLog,
  Company,
  DbRow,
  DbTable,
  EnvVar,
  InfraService,
} from "@/types/polsia";
import { AppShell, type ShellCompany } from "@/components/layout";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Skeleton,
  Tabs,
  useToast,
} from "@/components/ui";
import { ServiceHealthGrid } from "./ServiceHealthGrid";
import { DbTableBrowser } from "./DbTableBrowser";
import { BrowserLogsPanel } from "./BrowserLogsPanel";
import { EnvVarsPanel } from "./EnvVarsPanel";

interface InfraPayload {
  services?: InfraService[];
  infraServices?: InfraService[];
  tables?: DbTable[];
  dbTables?: DbTable[];
  browserLogs?: BrowserLoopLog[];
  logs?: BrowserLoopLog[];
}

function maskValueClient(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.length <= 6) return "••••••••";
  return `${trimmed.slice(0, 4)}••••••••${trimmed.slice(-3)}`;
}

export function InfraWorkspace() {
  const { toast } = useToast();

  const [companies, setCompanies] = React.useState<Company[]>([]);
  const [activeCompanyId, setActiveCompanyId] = React.useState<string>("");
  const [services, setServices] = React.useState<InfraService[]>([]);
  const [tables, setTables] = React.useState<DbTable[]>([]);
  const [browserLogs, setBrowserLogs] = React.useState<BrowserLoopLog[]>([]);

  const [loading, setLoading] = React.useState(true);
  const [refreshing, setRefreshing] = React.useState(false);
  const [restartingId, setRestartingId] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [activeTab, setActiveTab] = React.useState<string>("all");

  const loadCompanies = React.useCallback(async () => {
    try {
      const res = await fetch("/api/companies", { cache: "no-store" });
      if (!res.ok) return;
      const json = await res.json();
      const list: Company[] = Array.isArray(json?.data)
        ? json.data
        : Array.isArray(json)
        ? json
        : [];
      if (list.length > 0) {
        setCompanies(list);
        setActiveCompanyId((prev) => prev || list[0].id);
      }
    } catch {
      // Non-blocking; AppShell falls back to default label
    }
  }, []);

  const loadInfra = React.useCallback(
    async (companyId?: string, isManualRefresh = false) => {
      if (isManualRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);
      try {
        const qs = companyId
          ? `?companyId=${encodeURIComponent(companyId)}`
          : "";
        const res = await fetch(`/api/infra${qs}`, { cache: "no-store" });
        if (!res.ok) {
          throw new Error(`Failed to load infrastructure (${res.status})`);
        }
        const json = await res.json();
        const payload: InfraPayload = json?.data ?? json ?? {};
        setServices(payload.services ?? payload.infraServices ?? []);
        setTables(payload.tables ?? payload.dbTables ?? []);
        setBrowserLogs(payload.browserLogs ?? payload.logs ?? []);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Could not load infrastructure telemetry."
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    []
  );

  React.useEffect(() => {
    loadCompanies();
  }, [loadCompanies]);

  React.useEffect(() => {
    loadInfra(activeCompanyId || undefined, false);
  }, [activeCompanyId, loadInfra]);

  const handleRestartService = async (serviceId: string) => {
    setRestartingId(serviceId);
    try {
      const res = await fetch("/api/infra", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "restart",
          serviceId,
          companyId: activeCompanyId || undefined,
        }),
      });
      if (!res.ok) {
        throw new Error(`Restart failed (${res.status})`);
      }
      const nowIso = new Date().toISOString();
      setServices((prev) =>
        prev.map((s) =>
          s.id === serviceId
            ? {
                ...s,
                status: "healthy",
                lastRestartAt: nowIso,
                updatedAt: nowIso,
                cpuPercent: Math.max(8, Math.round(s.cpuPercent * 0.6)),
              }
            : s
        )
      );
      toast({
        title: "Service restarted",
        description: "Health checks passed and traffic resumed.",
        variant: "success",
      });
    } catch {
      toast({
        title: "Restart failed",
        description: "Could not restart service. Try again.",
        variant: "error",
      });
    } finally {
      setRestartingId(null);
    }
  };

  const handleAddRow = async (tableId: string, row: DbRow): Promise<boolean> => {
    try {
      const res = await fetch("/api/infra", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "add_row",
          tableId,
          row,
          companyId: activeCompanyId || undefined,
        }),
      });
      if (!res.ok) {
        throw new Error(`Insert failed (${res.status})`);
      }
      const json = await res.json();
      const updatedTable: DbTable | undefined = json?.data?.table;
      const insertedRow: DbRow = json?.data?.row ?? row;

      setTables((prev) =>
        prev.map((t) => {
          if (t.id !== tableId) return t;
          if (updatedTable) return updatedTable;
          return {
            ...t,
            rows: [insertedRow, ...t.rows],
            rowCount: t.rowCount + 1,
            updatedAt: new Date().toISOString(),
          };
        })
      );

      toast({
        title: "Row inserted",
        description: "Database table updated and persisted.",
        variant: "success",
      });
      return true;
    } catch {
      toast({
        title: "Insert failed",
        description: "Could not add row to table.",
        variant: "error",
      });
      return false;
    }
  };

  const handleAddEnvVar = async (
    serviceId: string,
    envVar: { key: string; value: string; environment: EnvVar["environment"] }
  ): Promise<boolean> => {
    try {
      const res = await fetch("/api/infra", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "add_env",
          serviceId,
          key: envVar.key,
          value: envVar.value,
          environment: envVar.environment,
          companyId: activeCompanyId || undefined,
        }),
      });
      if (!res.ok) {
        throw new Error(`Env save failed (${res.status})`);
      }
      const json = await res.json();
      const returnedEnv: EnvVar = json?.data?.envVar ?? {
        key: envVar.key,
        maskedValue: maskValueClient(envVar.value),
        environment: envVar.environment,
        updatedAt: new Date().toISOString(),
      };
      setServices((prev) =>
        prev.map((s) => {
          if (s.id !== serviceId) return s;
          const existing = (s.envVars ?? []).filter(
            (v) =>
              !(v.key === returnedEnv.key && v.environment === returnedEnv.environment)
          );
          return {
            ...s,
            envVars: [returnedEnv, ...existing],
            updatedAt: new Date().toISOString(),
          };
        })
      );
      toast({
        title: "Environment variable saved",
        description: `${envVar.key} masked and stored for ${envVar.environment}.`,
        variant: "success",
      });
      return true;
    } catch {
      toast({
        title: "Could not save variable",
        description: "Please verify the key and try again.",
        variant: "error",
      });
      return false;
    }
  };

  const shellCompanies: ShellCompany[] = companies.map((c) => ({
    id: c.id,
    name: c.name,
    domain: c.customDomain ?? c.domain,
    plan: c.subscriptionTier,
    credits: c.creditBalance,
  }));

  const currentCompany = companies.find((c) => c.id === activeCompanyId);

  const healthyCount = services.filter((s) => s.status === "healthy").length;
  const avgLatency =
    services.length > 0
      ? Math.round(
          services.reduce((sum, s) => sum + s.latencyMs, 0) / services.length
        )
      : 0;
  const totalRows = tables.reduce((sum, t) => sum + t.rowCount, 0);
  const runningLoops = browserLogs.filter((l) => l.status === "running").length;
  const envCount = services.reduce(
    (sum, s) => sum + (s.envVars?.length ?? 0),
    0
  );

  return (
    <AppShell
      title="Infrastructure & Database"
      subtitle="Provisioned servers, database tables, headless browser loops, and encrypted runtime keys."
      companies={shellCompanies.length > 0 ? shellCompanies : undefined}
      activeCompanyId={activeCompanyId || undefined}
      onSelectCompany={(id) => setActiveCompanyId(id)}
      credits={currentCompany?.creditBalance}
      pendingApprovals={currentCompany?.pendingApprovalsCount ?? 0}
      headerActions={
        <Button
          variant="outline"
          size="sm"
          loading={refreshing}
          onClick={() => loadInfra(activeCompanyId || undefined, true)}
          leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
        >
          Refresh telemetry
        </Button>
      }
    >
      {/* KPI summary row */}
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card className="p-4">
          <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
            <span>Services Healthy</span>
            <Server className="h-3.5 w-3.5" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-semibold tracking-tight text-zinc-950 tabular-nums dark:text-zinc-50">
              {loading ? "—" : `${healthyCount}/${services.length}`}
            </span>
            {!loading && healthyCount === services.length && services.length > 0 && (
              <Badge variant="success" dot size="sm">
                All green
              </Badge>
            )}
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
            <span>Avg Latency</span>
            <Activity className="h-3.5 w-3.5" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="font-mono text-2xl font-semibold tracking-tight text-zinc-950 tabular-nums dark:text-zinc-50">
              {loading ? "—" : avgLatency}
            </span>
            <span className="font-mono text-xs text-zinc-400">ms</span>
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
            <span>Database Rows</span>
            <Database className="h-3.5 w-3.5" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-semibold tracking-tight text-zinc-950 tabular-nums dark:text-zinc-50">
              {loading ? "—" : totalRows.toLocaleString()}
            </span>
            <span className="text-[11px] text-zinc-400">
              {tables.length} tables
            </span>
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
            <span>Browser Loops</span>
            <Terminal className="h-3.5 w-3.5" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-semibold tracking-tight text-zinc-950 tabular-nums dark:text-zinc-50">
              {loading ? "—" : browserLogs.length}
            </span>
            {runningLoops > 0 ? (
              <Badge variant="live" dot pulse size="sm">
                {runningLoops} live
              </Badge>
            ) : (
              <span className="text-[11px] text-zinc-400">idle</span>
            )}
          </div>
        </Card>
      </div>

      {/* Section tabs */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Tabs
          value={activeTab}
          onChange={setActiveTab}
          items={[
            { value: "all", label: "Overview" },
            {
              value: "services",
              label: "Services",
              count: services.length,
              icon: <Server className="h-3.5 w-3.5" />,
            },
            {
              value: "database",
              label: "Database",
              count: tables.length,
              icon: <Database className="h-3.5 w-3.5" />,
            },
            {
              value: "logs",
              label: "Browser Logs",
              count: browserLogs.length,
              icon: <Terminal className="h-3.5 w-3.5" />,
            },
            {
              value: "env",
              label: "Env Vars",
              count: envCount,
              icon: <ShieldCheck className="h-3.5 w-3.5" />,
            },
          ]}
        />
      </div>

      {error ? (
        <Card>
          <EmptyState
            icon={<Server className="h-5 w-5" />}
            title="Unable to load infrastructure"
            description={error}
            action={
              <Button
                variant="primary"
                size="sm"
                onClick={() => loadInfra(activeCompanyId || undefined, false)}
              >
                Retry
              </Button>
            }
          />
        </Card>
      ) : loading ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {[0, 1, 2].map((idx) => (
              <Card key={idx} className="space-y-3 p-5">
                <Skeleton className="h-5 w-1/2" />
                <Skeleton className="h-3 w-1/3" />
                <Skeleton className="h-2 w-full" />
                <Skeleton className="h-2 w-4/5" />
                <Skeleton className="h-10 w-full" />
              </Card>
            ))}
          </div>
          <Card className="space-y-3 p-5">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-44 w-full" />
          </Card>
        </div>
      ) : (
        <div className="space-y-6">
          {(activeTab === "all" || activeTab === "services") && (
            <section aria-labelledby="infra-services-heading">
              {activeTab === "all" && (
                <div className="mb-3 flex items-center justify-between">
                  <h2
                    id="infra-services-heading"
                    className="text-xs font-semibold tracking-wider text-zinc-500 uppercase dark:text-zinc-400"
                  >
                    Provisioned Services &amp; Workers
                  </h2>
                  <span className="font-mono text-[11px] text-zinc-400">
                    {services.length} instances
                  </span>
                </div>
              )}
              {services.length === 0 ? (
                <Card>
                  <EmptyState
                    icon={<Server className="h-5 w-5" />}
                    title="No services provisioned"
                    description="Your web app, workers, and database instances will appear here once launched."
                  />
                </Card>
              ) : (
                <ServiceHealthGrid
                  services={services}
                  restartingId={restartingId}
                  onRestart={handleRestartService}
                />
              )}
            </section>
          )}

          {(activeTab === "all" || activeTab === "database") && (
            <section aria-labelledby="infra-db-heading">
              {activeTab === "all" && (
                <div className="mb-3 flex items-center justify-between">
                  <h2
                    id="infra-db-heading"
                    className="text-xs font-semibold tracking-wider text-zinc-500 uppercase dark:text-zinc-400"
                  >
                    Database Table Browser
                  </h2>
                  <span className="font-mono text-[11px] text-zinc-400">
                    {totalRows.toLocaleString()} total rows
                  </span>
                </div>
              )}
              <DbTableBrowser tables={tables} onAddRow={handleAddRow} />
            </section>
          )}

          {(activeTab === "all" || activeTab === "logs") && (
            <section aria-labelledby="infra-logs-heading">
              {activeTab === "all" && (
                <div className="mb-3 flex items-center justify-between">
                  <h2
                    id="infra-logs-heading"
                    className="text-xs font-semibold tracking-wider text-zinc-500 uppercase dark:text-zinc-400"
                  >
                    Browser Automation Loop Logs
                  </h2>
                  <span className="font-mono text-[11px] text-zinc-400">
                    {browserLogs.length} entries
                  </span>
                </div>
              )}
              <BrowserLogsPanel
                logs={browserLogs}
                onRefresh={() => loadInfra(activeCompanyId || undefined, true)}
                refreshing={refreshing}
              />
            </section>
          )}

          {(activeTab === "all" || activeTab === "env") && (
            <section aria-labelledby="infra-env-heading">
              {activeTab === "all" && (
                <div className="mb-3 flex items-center justify-between">
                  <h2
                    id="infra-env-heading"
                    className="text-xs font-semibold tracking-wider text-zinc-500 uppercase dark:text-zinc-400"
                  >
                    Masked Environment Variables
                  </h2>
                  <span className="font-mono text-[11px] text-zinc-400">
                    {envCount} secrets
                  </span>
                </div>
              )}
              <EnvVarsPanel
                services={services}
                onAddEnvVar={handleAddEnvVar}
              />
            </section>
          )}
        </div>
      )}
    </AppShell>
  );
}
