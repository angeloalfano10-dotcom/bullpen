"use client";

import * as React from "react";
import { Badge, type BadgeVariant } from "@/components/ui";
import type { SitePageStatus } from "@/types/polsia";

const STATUS_META: Record<
  SitePageStatus,
  { label: string; variant: BadgeVariant; pulse?: boolean }
> = {
  live: { label: "Live", variant: "success" },
  deploying: { label: "Deploying", variant: "live", pulse: true },
  draft: { label: "Draft", variant: "neutral" },
  archived: { label: "Archived", variant: "outline" },
};

export interface PageStatusBadgeProps {
  status: SitePageStatus;
  size?: "sm" | "md";
  className?: string;
}

export function PageStatusBadge({
  status,
  size = "sm",
  className,
}: PageStatusBadgeProps) {
  const meta = STATUS_META[status] ?? STATUS_META.draft;
  return (
    <Badge
      variant={meta.variant}
      dot
      pulse={meta.pulse}
      size={size}
      className={className}
    >
      {meta.label}
    </Badge>
  );
}
