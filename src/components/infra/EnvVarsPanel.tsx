"use client";

import * as React from "react";
import {
  ShieldCheck,
  Eye,
  EyeOff,
  Copy,
  Check,
  Plus,
  KeyRound,
} from "lucide-react";
import type { EnvVar, InfraService } from "@/types/polsia";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Modal,
  Tabs,
} from "@/components/ui";

interface FlattenedEnvVar extends EnvVar {
  serviceId: string;
  serviceName: string;
}

interface EnvVarsPanelProps {
  services: InfraService[];
  onAddEnvVar?: (
    serviceId: string,
    envVar: { key: string; value: string; environment: EnvVar["environment"] }
  ) => Promise<boolean>;
}

export function EnvVarsPanel({ services, onAddEnvVar }: EnvVarsPanelProps) {
  const [envFilter, setEnvFilter] = React.useState<string>("all");
  const [revealedKeys, setRevealedKeys] = React.useState<Record<string, boolean>>({});
  const [copiedKey, setCopiedKey] = React.useState<string | null>(null);
  const [modalOpen, setModalOpen] = React.useState(false);

  const [newServiceId, setNewServiceId] = React.useState<string>(services[0]?.id ?? "");
  const [newKey, setNewKey] = React.useState("");
  const [newValue, setNewValue] = React.useState("");
  const [newEnv, setNewEnv] = React.useState<EnvVar["environment"]>("production");
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!services.find((s) => s.id === newServiceId) && services[0]) {
      setNewServiceId(services[0].id);
    }
  }, [services, newServiceId]);

  const allVars = React.useMemo<FlattenedEnvVar[]>(() => {
    const out: FlattenedEnvVar[] = [];
    for (const service of services) {
      for (const v of service.envVars ?? []) {
        out.push({
          ...v,
          serviceId: service.id,
          serviceName: service.name,
        });
      }
    }
    return out;
  }, [services]);

  const filtered = React.useMemo(() => {
    if (envFilter === "all") return allVars;
    return allVars.filter(
      (v) => v.environment === envFilter || v.environment === "all"
    );
  }, [allVars, envFilter]);

  const toggleReveal = (id: string) => {
    setRevealedKeys((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleCopyKey = (key: string) => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(key).catch(() => {});
    }
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1600);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onAddEnvVar) return;
    const cleanKey = newKey.trim().toUpperCase().replace(/[^A-Z0-9_]/g, "_");
    if (!cleanKey) {
      setError("Variable key is required.");
      return;
    }
    if (!newValue.trim()) {
      setError("Variable value is required.");
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const ok = await onAddEnvVar(newServiceId, {
        key: cleanKey,
        value: newValue.trim(),
        environment: newEnv,
      });
      if (ok) {
        setNewKey("");
        setNewValue("");
        setModalOpen(false);
      } else {
        setError("Failed to save environment variable.");
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-zinc-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between dark:border-zinc-800/80">
        <div className="flex items-start gap-2.5">
          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-zinc-200/80 bg-zinc-50 text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100">
            <ShieldCheck className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
              Environment Variables
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Secrets are encrypted at rest and masked before reaching the client.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Tabs
            value={envFilter}
            onChange={setEnvFilter}
            items={[
              { value: "all", label: "All", count: allVars.length },
              {
                value: "production",
                label: "Production",
                count: allVars.filter(
                  (v) => v.environment === "production" || v.environment === "all"
                ).length,
              },
              {
                value: "preview",
                label: "Preview",
                count: allVars.filter(
                  (v) => v.environment === "preview" || v.environment === "all"
                ).length,
              },
            ]}
          />
          {onAddEnvVar && (
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setError(null);
                setModalOpen(true);
              }}
              leftIcon={<Plus className="h-3.5 w-3.5" />}
            >
              Add variable
            </Button>
          )}
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<KeyRound className="h-5 w-5" />}
          title="No environment variables"
          description="Add encrypted runtime keys for your web app, workers, or email relay."
        />
      ) : (
        <div className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
          {filtered.map((item) => {
            const rowId = `${item.serviceId}:${item.key}:${item.environment}`;
            const revealed = Boolean(revealedKeys[rowId]);
            return (
              <div
                key={rowId}
                className="flex flex-col gap-3 px-5 py-3.5 transition-colors hover:bg-zinc-50/70 sm:flex-row sm:items-center sm:justify-between dark:hover:bg-zinc-900/40"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-zinc-950 dark:text-zinc-50">
                      {item.key}
                    </span>
                    <Badge
                      variant={
                        item.environment === "production"
                          ? "default"
                          : item.environment === "preview"
                          ? "info"
                          : "neutral"
                      }
                      size="sm"
                    >
                      {item.environment}
                    </Badge>
                    <span className="text-[11px] text-zinc-400">
                      {item.serviceName}
                    </span>
                  </div>
                  <p className="mt-1 font-mono text-xs text-zinc-500 dark:text-zinc-400">
                    {revealed ? item.maskedValue : "••••••••••••••••••••••••"}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <span className="mr-2 hidden text-[11px] text-zinc-400 tabular-nums md:inline">
                    Updated {new Date(item.updatedAt).toISOString().slice(0, 10)}
                  </span>
                  <Button
                    variant="ghost"
                    size="xs"
                    onClick={() => toggleReveal(rowId)}
                    leftIcon={
                      revealed ? (
                        <EyeOff className="h-3.5 w-3.5" />
                      ) : (
                        <Eye className="h-3.5 w-3.5" />
                      )
                    }
                  >
                    {revealed ? "Hide" : "Reveal"}
                  </Button>
                  <Button
                    variant="outline"
                    size="xs"
                    onClick={() => handleCopyKey(item.key)}
                    leftIcon={
                      copiedKey === item.key ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )
                    }
                  >
                    {copiedKey === item.key ? "Copied" : "Copy key"}
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {onAddEnvVar && (
        <Modal
          open={modalOpen}
          onClose={() => setModalOpen(false)}
          title="Add environment variable"
          description="Values are immediately masked and persisted per service."
          size="sm"
          footer={
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setModalOpen(false)}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                loading={saving}
                onClick={handleCreate}
              >
                Save variable
              </Button>
            </>
          }
        >
          <form onSubmit={handleCreate} className="space-y-4">
            {error && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
                {error}
              </div>
            )}
            <div>
              <label
                htmlFor="env-service"
                className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                Target Service
              </label>
              <select
                id="env-service"
                value={newServiceId}
                onChange={(e) => setNewServiceId(e.target.value)}
                className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-xs text-zinc-900 focus:border-zinc-950 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
              >
                {services.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.region})
                  </option>
                ))}
              </select>
            </div>
            <Input
              label="Key"
              value={newKey}
              onChange={(e) => setNewKey(e.target.value)}
              placeholder="STRIPE_WEBHOOK_SECRET"
              className="font-mono text-xs uppercase"
            />
            <Input
              label="Value"
              type="password"
              value={newValue}
              onChange={(e) => setNewValue(e.target.value)}
              placeholder="whsec_..."
              className="font-mono text-xs"
            />
            <div>
              <label
                htmlFor="env-scope"
                className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                Environment
              </label>
              <select
                id="env-scope"
                value={newEnv}
                onChange={(e) =>
                  setNewEnv(e.target.value as EnvVar["environment"])
                }
                className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-xs text-zinc-900 focus:border-zinc-950 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
              >
                <option value="production">production</option>
                <option value="preview">preview</option>
                <option value="all">all</option>
              </select>
            </div>
          </form>
        </Modal>
      )}
    </Card>
  );
}
