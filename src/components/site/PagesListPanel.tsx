"use client";

import * as React from "react";
import {
  FileText,
  Home,
  Plus,
  Search,
  Layers,
  Eye,
} from "lucide-react";
import { Button, Input, cx } from "@/components/ui";
import { formatNumber, formatPercent } from "@/lib/utils";
import type { SitePage, SitePageStatus } from "@/types/polsia";
import { PageStatusBadge } from "./PageStatusBadge";

export interface PagesListPanelProps {
  pages: SitePage[];
  activePageId: string | null;
  onSelectPage: (pageId: string) => void;
  onCreateClick: () => void;
  statusFilter: "all" | SitePageStatus;
  onStatusFilterChange: (filter: "all" | SitePageStatus) => void;
}

const FILTERS: Array<{ value: "all" | SitePageStatus; label: string }> = [
  { value: "all", label: "All" },
  { value: "live", label: "Live" },
  { value: "draft", label: "Draft" },
  { value: "deploying", label: "Deploying" },
];

export function PagesListPanel({
  pages,
  activePageId,
  onSelectPage,
  onCreateClick,
  statusFilter,
  onStatusFilterChange,
}: PagesListPanelProps) {
  const [query, setQuery] = React.useState("");

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return pages.filter((p) => {
      if (statusFilter !== "all" && p.status !== statusFilter) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.path.toLowerCase().includes(q) ||
        p.slug.toLowerCase().includes(q)
      );
    });
  }, [pages, query, statusFilter]);

  return (
    <div className="flex h-full flex-col rounded-xl border border-zinc-200/90 bg-white dark:border-zinc-800 dark:bg-zinc-950">
      <div className="flex items-center justify-between gap-2 border-b border-zinc-100 px-3.5 py-3 dark:border-zinc-800/80">
        <div className="min-w-0">
          <h2 className="text-xs font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
            Generated Pages
          </h2>
          <p className="text-[11px] text-zinc-500 tabular-nums dark:text-zinc-400">
            {pages.length} {pages.length === 1 ? "route" : "routes"}
          </p>
        </div>
        <Button
          size="xs"
          variant="outline"
          leftIcon={<Plus className="h-3.5 w-3.5" />}
          onClick={onCreateClick}
        >
          New
        </Button>
      </div>

      <div className="space-y-2 border-b border-zinc-100 p-3 dark:border-zinc-800/80">
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Filter pages..."
          leftIcon={<Search className="h-3.5 w-3.5" />}
          className="h-8 text-xs"
        />
        <div className="flex flex-wrap gap-1">
          {FILTERS.map((f) => {
            const active = statusFilter === f.value;
            return (
              <button
                key={f.value}
                type="button"
                onClick={() => onStatusFilterChange(f.value)}
                className={cx(
                  "rounded-md px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer",
                  active
                    ? "bg-zinc-950 text-white dark:bg-zinc-100 dark:text-zinc-950"
                    : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200/70 hover:text-zinc-900 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800"
                )}
              >
                {f.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex-1 divide-y divide-zinc-100 overflow-y-auto dark:divide-zinc-800/70">
        {filtered.length === 0 ? (
          <div className="px-4 py-10 text-center">
            <FileText className="mx-auto h-5 w-5 text-zinc-400" />
            <p className="mt-2 text-xs font-medium text-zinc-700 dark:text-zinc-300">
              No matching pages
            </p>
            <p className="mt-0.5 text-[11px] text-zinc-500">
              Try clearing your filter or create a new page.
            </p>
          </div>
        ) : (
          filtered.map((page) => {
            const isSelected = page.id === activePageId;
            const visibleSections = page.sections.filter((s) => s.visible).length;
            return (
              <button
                key={page.id}
                type="button"
                onClick={() => onSelectPage(page.id)}
                className={cx(
                  "group relative flex w-full flex-col gap-2 px-3.5 py-3 text-left transition-colors cursor-pointer",
                  isSelected
                    ? "bg-zinc-50 dark:bg-zinc-900/90"
                    : "hover:bg-zinc-50/70 dark:hover:bg-zinc-900/40"
                )}
              >
                {isSelected && (
                  <span
                    className="absolute top-2 bottom-2 left-0 w-0.5 rounded-r bg-[#F97316]"
                    aria-hidden="true"
                  />
                )}
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      {page.isHome ? (
                        <Home className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
                      ) : (
                        <FileText className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                      )}
                      <span className="truncate text-xs font-semibold text-zinc-950 dark:text-zinc-50">
                        {page.title}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                      {page.path || "/"}
                    </p>
                  </div>
                  <PageStatusBadge status={page.status} />
                </div>

                <div className="flex items-center justify-between text-[11px] text-zinc-500 tabular-nums dark:text-zinc-400">
                  <span className="inline-flex items-center gap-1">
                    <Layers className="h-3 w-3" />
                    {visibleSections}/{page.sections.length} sections
                  </span>
                  <span className="inline-flex items-center gap-2">
                    <span className="inline-flex items-center gap-1">
                      <Eye className="h-3 w-3" />
                      {formatNumber(page.views30d, true)}
                    </span>
                    <span className="text-zinc-400">
                      {formatPercent(page.conversionRate, 1)}
                    </span>
                  </span>
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
