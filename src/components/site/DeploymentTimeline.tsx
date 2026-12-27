"use client";

import * as React from "react";
import {
  CheckCircle2,
  XCircle,
  Loader2,
  RotateCcw,
  GitCommitHorizontal,
  Clock,
} from "lucide-react";
import { Badge, Button, Card, EmptyState, cx } from "@/components/ui";
import { formatDateTime, formatRelativeTime } from "@/lib/utils";
import type { SitePageDeployment } from "@/types/polsia";

export interface DeploymentTimelineProps {
  deployments: SitePageDeployment[];
  isPublishing: boolean;
  onRedeploy: (note: string) => void;
}

export function DeploymentTimeline({
  deployments,
  isPublishing,
  onRedeploy,
}: DeploymentTimelineProps) {
  if (deployments.length === 0) {
    return (
      <EmptyState
        icon={<GitCommitHorizontal className="h-5 w-5" />}
        title="No deployments yet"
        description="Publish this page to create its first live snapshot and version history."
        action={
          <Button
            variant="live"
            size="sm"
            loading={isPublishing}
            onClick={() => onRedeploy("Initial production deploy")}
          >
            Publish now
          </Button>
        }
      />
    );
  }

  return (
    <Card>
      <div className="flex items-center justify-between border-b border-zinc-100 px-5 py-3.5 dark:border-zinc-800/80">
        <div>
          <h3 className="text-sm font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
            Deployment History
          </h3>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Immutable snapshots of every publish. Restore any version in one click.
          </p>
        </div>
        <Badge variant="neutral" size="sm">
          {deployments.length} {deployments.length === 1 ? "build" : "builds"}
        </Badge>
      </div>

      <ol className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
        {deployments.map((dep, idx) => {
          const isLatest = idx === 0;
          const icon =
            dep.status === "success" ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
            ) : dep.status === "building" ? (
              <Loader2 className="h-4 w-4 animate-spin text-[#F97316]" />
            ) : (
              <XCircle className="h-4 w-4 text-rose-500" />
            );

          return (
            <li
              key={dep.id}
              className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-start gap-3 min-w-0">
                <div className="mt-0.5 shrink-0">{icon}</div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-zinc-950 dark:text-zinc-50">
                      {dep.version}
                    </span>
                    <Badge
                      variant={
                        dep.status === "success"
                          ? "success"
                          : dep.status === "building"
                            ? "live"
                            : "danger"
                      }
                      size="sm"
                      dot={dep.status === "building"}
                    >
                      {dep.status === "success"
                        ? "Ready"
                        : dep.status === "building"
                          ? "Building"
                          : "Failed"}
                    </Badge>
                    {isLatest && dep.status === "success" && (
                      <Badge variant="default" size="sm">
                        Current
                      </Badge>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-zinc-700 dark:text-zinc-300">
                    {dep.note}
                  </p>
                  <p className="mt-1 inline-flex items-center gap-1.5 font-mono text-[11px] text-zinc-400">
                    <Clock className="h-3 w-3" />
                    <span>{formatRelativeTime(dep.deployedAt)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatDateTime(dep.deployedAt)}</span>
                  </p>
                </div>
              </div>

              {!isLatest && (
                <Button
                  size="xs"
                  variant="outline"
                  className={cx("shrink-0 self-start sm:self-center")}
                  leftIcon={<RotateCcw className="h-3 w-3" />}
                  disabled={isPublishing}
                  onClick={() => onRedeploy(`Rollback to ${dep.version}`)}
                >
                  Restore
                </Button>
              )}
            </li>
          );
        })}
      </ol>
    </Card>
  );
}
