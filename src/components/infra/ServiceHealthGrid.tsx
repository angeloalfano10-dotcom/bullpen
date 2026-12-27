"use client";

import * as React from "react";
import {
  Server,
  Cpu,
  Database,
  Globe,
  Mail,
  Layers,
  Activity,
  RotateCw,
  MapPin,
  Clock,
  ExternalLink,
} from "lucide-react";
import type { InfraService, InfraServiceStatus, InfraServiceType } from "@/types/polsia";
import { Badge, Button, Card, type BadgeVariant } from "@/components/ui";
import { cx } from "@/components/ui/cx";

interface ServiceHealthGridProps {
  services: InfraService[];
  restartingId?: string | null;
  onRestart?: (serviceId: string) => void;
}

const TYPE_META: Record<
  InfraServiceType,
  { label: string; icon: React.ComponentType<{ className?: string }> }
> = {
  web: { label: "Web App", icon: Globe },
  worker: { label: "Worker", icon: Cpu },
  database: { label: "Database", icon: Database },
  browser: { label: "Browser Loop", icon: Activity },
  email: { label: "Email Relay", icon: Mail },
  queue: { label: "Job Queue", icon: Layers },
};

const STATUS_META: Record<
  InfraServiceStatus,
  { label: string; variant: BadgeVariant; pulse: boolean }
> = {
  healthy: { label: "Healthy", variant: "success", pulse: false },
  degraded: { label: "Degraded", variant: "warning", pulse: true },
  deploying: { label: "Deploying", variant: "live", pulse: true },
  offline: { label: "Offline", variant: "danger", pulse: false },
};

function getMeterColor(percent: number): string {
  if (percent >= 85) return "bg-rose-500";
  if (percent >= 65) return "bg-[#F97316]";
  return "bg-zinc-950 dark:bg-zinc-100";
}

function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  if (Number.isNaN(diffMs) || diffMs < 0) return "just now";
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export function ServiceHealthGrid({
  services,
  restartingId,
  onRestart,
}: ServiceHealthGridProps) {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
      {services.map((service) => {
        const typeMeta = TYPE_META[service.type] ?? {
          label: service.type,
          icon: Server,
        };
        const statusMeta = STATUS_META[service.status] ?? {
          label: service.status,
          variant: "neutral" as BadgeVariant,
          pulse: false,
        };
        const TypeIcon = typeMeta.icon;
        const isRestarting = restartingId === service.id;

        return (
          <Card
            key={service.id}
            interactive
            className={cx(
              "flex flex-col justify-between p-5",
              service.status === "deploying" && "border-l-2 border-l-[#F97316]"
            )}
          >
            <div>
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-zinc-200/80 bg-zinc-50 text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100">
                    <TypeIcon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
                      {service.name}
                    </h3>
                    <div className="mt-0.5 flex items-center gap-2 text-[11px] text-zinc-500 dark:text-zinc-400">
                      <span>{typeMeta.label}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{service.provider}</span>
                    </div>
                  </div>
                </div>
                <Badge
                  variant={statusMeta.variant}
                  dot
                  pulse={statusMeta.pulse}
                  size="sm"
                >
                  {statusMeta.label}
                </Badge>
              </div>

              {/* Meta strip: region + uptime */}
              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-y border-zinc-100 py-2.5 text-[11px] text-zinc-600 dark:border-zinc-800/80 dark:text-zinc-400">
                <span className="inline-flex items-center gap-1 font-mono">
                  <MapPin className="h-3 w-3 text-zinc-400" />
                  {service.region}
                </span>
                <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                  <Clock className="h-3 w-3 text-zinc-400" />
                  {service.uptimePercent.toFixed(2)}% uptime
                </span>
                <span className="ml-auto font-mono text-[10px] text-zinc-400">
                  v{service.version}
                </span>
              </div>

              {/* Resource meters */}
              <div className="mt-4 space-y-3">
                <div>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="text-zinc-500 dark:text-zinc-400">CPU</span>
                    <span className="font-mono font-medium text-zinc-950 tabular-nums dark:text-zinc-50">
                      {Math.round(service.cpuPercent)}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                    <div
                      className={cx(
                        "h-full rounded-full transition-all duration-300",
                        getMeterColor(service.cpuPercent)
                      )}
                      style={{ width: `${Math.min(100, Math.max(0, service.cpuPercent))}%` }}
                    />
                  </div>
                </div>

                <div>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="text-zinc-500 dark:text-zinc-400">Memory</span>
                    <span className="font-mono font-medium text-zinc-950 tabular-nums dark:text-zinc-50">
                      {Math.round(service.memoryPercent)}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                    <div
                      className={cx(
                        "h-full rounded-full transition-all duration-300",
                        getMeterColor(service.memoryPercent)
                      )}
                      style={{ width: `${Math.min(100, Math.max(0, service.memoryPercent))}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Throughput stats */}
              <div className="mt-4 grid grid-cols-2 gap-2 rounded-lg border border-zinc-100 bg-zinc-50/70 p-2.5 dark:border-zinc-800/80 dark:bg-zinc-900/50">
                <div>
                  <p className="text-[10px] font-medium tracking-wider text-zinc-400 uppercase">
                    Throughput
                  </p>
                  <p className="mt-0.5 font-mono text-xs font-semibold text-zinc-950 tabular-nums dark:text-zinc-50">
                    {service.requestsPerMin.toLocaleString()} rpm
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-medium tracking-wider text-zinc-400 uppercase">
                    Latency
                  </p>
                  <p className="mt-0.5 font-mono text-xs font-semibold text-zinc-950 tabular-nums dark:text-zinc-50">
                    {service.latencyMs} ms
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between gap-2 pt-1">
              <span className="text-[11px] text-zinc-400">
                Restarted {formatRelativeTime(service.lastRestartAt)}
              </span>
              <div className="flex items-center gap-1.5">
                {service.endpointUrl && (
                  <a
                    href={service.endpointUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-7 items-center gap-1 rounded-md border border-zinc-200 px-2 text-[11px] font-medium text-zinc-600 transition-colors hover:bg-zinc-50 hover:text-zinc-950 dark:border-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-zinc-50"
                  >
                    Endpoint
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
                {onRestart && (
                  <Button
                    variant="outline"
                    size="xs"
                    loading={isRestarting}
                    onClick={() => onRestart(service.id)}
                    leftIcon={<RotateCw className="h-3 w-3" />}
                  >
                    Restart
                  </Button>
                )}
              </div>
            </div>
          </Card>
        );
      })}
    </div>
  );
}
