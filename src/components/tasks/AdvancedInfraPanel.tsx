"use client";

import * as React from "react";
import { Database, RefreshCw, Server, ShieldCheck, Terminal } from "lucide-react";
import { Button, Skeleton, Tabs, useToast } from "@/components/ui";
import {
  BrowserLogsPanel,
  DbTableBrowser,
  EnvVarsPanel,
  ServiceHealthGrid,
} from "@/components/infra";
import type {
  BrowserLoopLog,
  DbRow,
  DbTable,
  EnvVar,
  InfraService,
} from "@/types/polsia";

interface InfraPayload {
  services?: InfraService[];
  infraServices?: InfraService[];
  tables?: DbTable[];
  dbTables?: DbTable[];
  browserLogs?: BrowserLoopLog[];
  logs?: BrowserLoopLog[];
}

export interface AdvancedInfraPanelProps {
  companyId?: string;
}

export function AdvancedInfraPanel({ companyId }: AdvancedInfraPanelProps) {
  const { toast } = useToast();
  const [services, setServices] = React.useState<InfraService[]>([]);
  const [tables, setTables] = React.useState<DbTable[]>([]);
  const [browserLogs, setBrowserLogs] = React.useState<BrowserLoopLog[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [refreshing, setRefreshing] = React.useState(false);
  const [restartingId, setRestartingId] = React.useState<string | null>(null);
  const [tab, setTab] = React.useState<string>("logs");

  const loadInfra = React.useCallback(
    async (silent = false) => {
      if (silent) setRefreshing(true);
      else setLoading(true);
      try {
        const qs = companyId ? `?companyId=${encodeURIComponent(companyId)}` : "";
        const res = await fetch(`/api/infra${qs}`, { cache: "no-store" });
        if (!res.ok) return;
        const json = await res.json();
        const payload: InfraPayload = json?.data ?? json ?? {};
        setServices(payload.services ?? payload.infraServices ?? []);
        setTables(payload.tables ?? payload.dbTables ?? []);
        setBrowserLogs(payload.browserLogs ?? payload.logs ?? []);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [companyId]
  );

  React.useEffect(() => {
    void loadInfra(false);
  }, [loadInfra]);

  const handleRestart = async (serviceId: string) => {
    setRestartingId(serviceId);
    try {
      const res = await fetch("/api/infra", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "restart", serviceId, companyId }),
      });
      if (res.ok) {
        toast({
          title: "Service restarted",
          description: "Health checks passed.",
          variant: "success",
        });
        await loadInfra(true);
      }
    } finally {
      setRestartingId(null);
    }
  };

  const handleAddRow = async (tableId: string, row: DbRow): Promise<boolean> => {
    const res = await fetch("/api/infra", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "add_row", tableId, row, companyId }),
    });
    if (res.ok) {
      toast({ title: "Row added", variant: "success" });
      await loadInfra(true);
      return true;
    }
    return false;
  };

  const handleAddEnv = async (
    serviceId: string,
    envVar: { key: string; value: string; environment: EnvVar["environment"] }
  ): Promise<boolean> => {
    const res = await fetch("/api/infra", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "add_env",
        serviceId,
        ...envVar,
        companyId,
      }),
    });
    if (res.ok) {
      toast({ title: "Variable saved", variant: "success" });
      await loadInfra(true);
      return true;
    }
    return false;
  };

  return (
    <section
      aria-label="Advanced technical view"
      className="space-y-4 rounded-xl border border-[#E6E4E0] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F0EEEA] pb-3.5">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            Advanced technical view
          </h2>
          <p className="text-xs text-slate-500">
            Raw execution logs, database tables, running services, and environment variables.
          </p>
        </div>
        <Button
          variant="outline"
          size="xs"
          loading={refreshing}
          leftIcon={<RefreshCw className="h-3 w-3" />}
          onClick={() => void loadInfra(true)}
        >
          Refresh
        </Button>
      </div>

      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          {
            value: "logs",
            label: "Raw Logs",
            count: browserLogs.length,
            icon: <Terminal className="h-3.5 w-3.5" />,
          },
          {
            value: "database",
            label: "Database",
            count: tables.length,
            icon: <Database className="h-3.5 w-3.5" />,
          },
          {
            value: "env",
            label: "Environment Variables",
            count: services.reduce((s, svc) => s + (svc.envVars?.length ?? 0), 0),
            icon: <ShieldCheck className="h-3.5 w-3.5" />,
          },
          {
            value: "services",
            label: "Services",
            count: services.length,
            icon: <Server className="h-3.5 w-3.5" />,
          },
        ]}
      />

      {loading ? (
        <Skeleton className="h-56 w-full rounded-xl" />
      ) : (
        <div>
          {tab === "logs" && (
            <BrowserLogsPanel
              logs={browserLogs}
              onRefresh={() => void loadInfra(true)}
              refreshing={refreshing}
            />
          )}
          {tab === "database" && (
            <DbTableBrowser tables={tables} onAddRow={handleAddRow} />
          )}
          {tab === "env" && (
            <EnvVarsPanel services={services} onAddEnvVar={handleAddEnv} />
          )}
          {tab === "services" && (
            <ServiceHealthGrid
              services={services}
              restartingId={restartingId}
              onRestart={handleRestart}
            />
          )}
        </div>
      )}
    </section>
  );
}
