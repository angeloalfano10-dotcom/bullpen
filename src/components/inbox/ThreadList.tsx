"use client";

import * as React from "react";
import {
  Mail,
  Search,
  Sparkles,
  Bot,
  Send,
  AlertCircle,
  CheckCircle2,
  X,
} from "lucide-react";
import { Badge, EmptyState, Input, Skeleton, Tabs } from "@/components/ui";
import { cx } from "@/components/ui/cx";
import { formatRelativeTime } from "@/lib/utils";
import type { EmailThread, EmailThreadStatus } from "@/types/polsia";

export type InboxFilter = "all" | "needs_approval" | "auto_handled" | "sent";

export interface ThreadListProps {
  threads: EmailThread[];
  selectedId: string | null;
  onSelect: (thread: EmailThread) => void;
  filter: InboxFilter;
  onFilterChange: (filter: InboxFilter) => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  loading: boolean;
  onCompose: () => void;
}

const STATUS_BADGE: Record<
  EmailThreadStatus,
  { label: string; variant: "live" | "success" | "neutral" | "warning" }
> = {
  needs_approval: { label: "Needs Approval", variant: "live" },
  auto_handled: { label: "Auto-Handled", variant: "success" },
  sent: { label: "Sent", variant: "neutral" },
  archived: { label: "Archived", variant: "neutral" },
};

export function ThreadList({
  threads,
  selectedId,
  onSelect,
  filter,
  onFilterChange,
  searchQuery,
  onSearchChange,
  loading,
  onCompose,
}: ThreadListProps) {
  const counts = React.useMemo(() => {
    const c = { all: 0, needs_approval: 0, auto_handled: 0, sent: 0 };
    for (const t of threads) {
      if (t.status !== "archived") c.all += 1;
      if (t.status === "needs_approval") c.needs_approval += 1;
      if (t.status === "auto_handled") c.auto_handled += 1;
      if (t.status === "sent") c.sent += 1;
    }
    return c;
  }, [threads]);

  const filtered = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return threads
      .filter((t) => {
        if (filter === "all") return t.status !== "archived";
        return t.status === filter;
      })
      .filter((t) => {
        if (!q) return true;
        return (
          t.customerName.toLowerCase().includes(q) ||
          t.customerEmail.toLowerCase().includes(q) ||
          t.subject.toLowerCase().includes(q) ||
          t.preview.toLowerCase().includes(q) ||
          t.labels.some((l) => l.toLowerCase().includes(q))
        );
      })
      .sort(
        (a, b) =>
          new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime()
      );
  }, [threads, filter, searchQuery]);

  const tabItems = [
    { value: "all", label: "All", count: counts.all },
    {
      value: "needs_approval",
      label: "Needs Approval",
      count: counts.needs_approval,
      icon: <AlertCircle className="h-3.5 w-3.5 text-[#F97316]" />,
    },
    {
      value: "auto_handled",
      label: "Auto-Handled",
      count: counts.auto_handled,
      icon: <Bot className="h-3.5 w-3.5 text-emerald-600" />,
    },
    {
      value: "sent",
      label: "Sent",
      count: counts.sent,
      icon: <Send className="h-3.5 w-3.5 text-zinc-500" />,
    },
  ];

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
      <div className="space-y-3 border-b border-zinc-200/80 p-3.5 dark:border-zinc-800/80">
        <Input
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search threads, customers, labels..."
          leftIcon={<Search className="h-4 w-4" />}
          rightElement={
            searchQuery ? (
              <button
                type="button"
                onClick={() => onSearchChange("")}
                className="rounded p-0.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 cursor-pointer"
                aria-label="Clear search"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            ) : undefined
          }
          aria-label="Search email threads"
        />

        <div className="-mx-0.5 overflow-x-auto pb-0.5">
          <Tabs
            items={tabItems}
            value={filter}
            onChange={(val) => onFilterChange(val as InboxFilter)}
            variant="pill"
            className="w-max min-w-full"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto divide-y divide-zinc-100 dark:divide-zinc-800/70">
        {loading ? (
          <div className="space-y-3 p-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="space-y-2 rounded-lg border border-zinc-100 p-3 dark:border-zinc-800">
                <div className="flex items-center justify-between">
                  <Skeleton className="h-3.5 w-28" />
                  <Skeleton className="h-3 w-12" />
                </div>
                <Skeleton className="h-3.5 w-48" />
                <Skeleton className="h-3 w-full" />
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<Mail className="h-5 w-5" />}
              title={searchQuery ? "No matching threads" : "Inbox zero"}
              description={
                searchQuery
                  ? "Try clearing your search or switching to another filter."
                  : filter === "needs_approval"
                  ? "Bullpen has no drafts waiting for your approval."
                  : "No email threads in this view yet."
              }
              action={
                searchQuery ? (
                  <button
                    type="button"
                    onClick={() => onSearchChange("")}
                    className="text-xs font-medium text-zinc-900 underline underline-offset-4 hover:text-[#E65100] cursor-pointer dark:text-zinc-100"
                  >
                    Clear search
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onCompose}
                    className="text-xs font-medium text-zinc-900 underline underline-offset-4 hover:text-[#E65100] cursor-pointer dark:text-zinc-100"
                  >
                    Compose new email
                  </button>
                )
              }
            />
          </div>
        ) : (
          filtered.map((thread) => {
            const active = thread.id === selectedId;
            const statusMeta = STATUS_BADGE[thread.status] ?? STATUS_BADGE.sent;
            const isNeedsApproval = thread.status === "needs_approval";
            return (
              <button
                key={thread.id}
                type="button"
                onClick={() => onSelect(thread)}
                className={cx(
                  "group relative flex w-full flex-col gap-1.5 px-4 py-3.5 text-left transition-colors cursor-pointer",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#F97316]/50",
                  active
                    ? "bg-zinc-50 dark:bg-zinc-900/90"
                    : "bg-white hover:bg-zinc-50/70 dark:bg-zinc-950 dark:hover:bg-zinc-900/40",
                  isNeedsApproval && "border-l-2 border-l-[#F97316]",
                  !isNeedsApproval && active && "border-l-2 border-l-zinc-950 dark:border-l-zinc-100",
                  !isNeedsApproval && !active && "border-l-2 border-l-transparent"
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    {thread.unread && (
                      <span
                        className="h-2 w-2 shrink-0 rounded-full bg-[#F97316]"
                        aria-label="Unread"
                      />
                    )}
                    <span
                      className={cx(
                        "truncate text-xs",
                        thread.unread
                          ? "font-semibold text-zinc-950 dark:text-zinc-50"
                          : "font-medium text-zinc-700 dark:text-zinc-300"
                      )}
                    >
                      {thread.customerName}
                    </span>
                    {thread.priority === "high" && (
                      <span className="shrink-0 rounded bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700 dark:bg-rose-500/15 dark:text-rose-400">
                        High
                      </span>
                    )}
                  </div>
                  <span className="shrink-0 font-mono text-[10px] text-zinc-400 tabular-nums">
                    {formatRelativeTime(thread.lastMessageAt)}
                  </span>
                </div>

                <p
                  className={cx(
                    "truncate text-[13px]",
                    thread.unread || active
                      ? "font-semibold text-zinc-950 dark:text-zinc-50"
                      : "font-medium text-zinc-800 dark:text-zinc-200"
                  )}
                >
                  {thread.subject}
                </p>

                <p className="line-clamp-2 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                  {thread.preview}
                </p>

                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  <Badge
                    variant={statusMeta.variant}
                    dot={isNeedsApproval}
                    pulse={isNeedsApproval}
                  >
                    {statusMeta.label}
                  </Badge>

                  {thread.aiDraftReply && isNeedsApproval && (
                    <Badge variant="outline" className="gap-1 text-[10px]">
                      <Sparkles className="h-2.5 w-2.5 text-[#F97316]" />
                      {thread.confidenceScore
                        ? `${thread.confidenceScore}% conf`
                        : "AI draft"}
                    </Badge>
                  )}

                  {thread.autoReplyEnabled && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 className="h-2.5 w-2.5" />
                      Auto-reply
                    </span>
                  )}

                  <span className="ml-auto font-mono text-[10px] text-zinc-400 tabular-nums">
                    {thread.messages.length} msg{thread.messages.length === 1 ? "" : "s"}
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
