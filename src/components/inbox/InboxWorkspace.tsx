"use client";

import * as React from "react";
import {
  AlertCircle,
  Bot,
  Mail,
  PenSquare,
  RefreshCw,
  Send,
} from "lucide-react";
import { AppShell, type ShellCompany } from "@/components/layout/AppShell";
import { Button, ToastProvider, useToast } from "@/components/ui";
import { cx } from "@/components/ui/cx";
import type { Company, EmailThread } from "@/types/polsia";
import { ComposeModal, type ComposeEmailPayload } from "./ComposeModal";
import { ThreadList, type InboxFilter } from "./ThreadList";
import { ThreadReader } from "./ThreadReader";

function extractList<T>(payload: unknown): T[] {
  if (Array.isArray(payload)) return payload as T[];
  if (payload && typeof payload === "object") {
    const obj = payload as Record<string, unknown>;
    if (Array.isArray(obj.data)) return obj.data as T[];
    if (Array.isArray(obj.emails)) return obj.emails as T[];
    if (Array.isArray(obj.threads)) return obj.threads as T[];
    if (Array.isArray(obj.companies)) return obj.companies as T[];
  }
  return [];
}

function extractItem<T>(payload: unknown): T | null {
  if (!payload || typeof payload !== "object") return null;
  const obj = payload as Record<string, unknown>;
  if (obj.data && typeof obj.data === "object" && !Array.isArray(obj.data)) {
    return obj.data as T;
  }
  if ("id" in obj) return obj as unknown as T;
  return null;
}

function InboxWorkspaceInner() {
  const { toast } = useToast();
  const [companies, setCompanies] = React.useState<ShellCompany[]>([]);
  const [activeCompanyId, setActiveCompanyId] = React.useState<string>("");
  const [threads, setThreads] = React.useState<EmailThread[]>([]);
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [mobileShowReader, setMobileShowReader] = React.useState(false);
  const [filter, setFilter] = React.useState<InboxFilter>("all");
  const [searchQuery, setSearchQuery] = React.useState("");
  const [loading, setLoading] = React.useState(true);
  const [refreshing, setRefreshing] = React.useState(false);
  const [sending, setSending] = React.useState(false);
  const [togglingAutoReply, setTogglingAutoReply] = React.useState(false);
  const [composeOpen, setComposeOpen] = React.useState(false);
  const [composing, setComposing] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const loadCompanies = React.useCallback(async () => {
    try {
      const res = await fetch("/api/companies", { cache: "no-store" });
      if (!res.ok) return;
      const json = await res.json();
      const list = extractList<Company>(json);
      if (list.length > 0) {
        setCompanies(
          list.map((c) => ({
            id: c.id,
            name: c.name,
            domain: c.domain,
            plan: c.subscriptionTier,
            credits: c.creditBalance,
          }))
        );
        setActiveCompanyId((prev) => prev || list[0].id);
      }
    } catch {
      // Non-blocking: AppShell falls back gracefully.
    }
  }, []);

  const loadEmails = React.useCallback(
    async (companyId?: string, isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const query = companyId
          ? `?companyId=${encodeURIComponent(companyId)}`
          : "";
        const res = await fetch(`/api/emails${query}`, { cache: "no-store" });
        if (!res.ok) {
          throw new Error(`Failed to load inbox (${res.status})`);
        }
        const json = await res.json();
        const list = extractList<EmailThread>(json);
        setThreads(list);
        setSelectedId((prev) => {
          if (prev && list.some((t) => t.id === prev)) return prev;
          const firstApproval = list.find((t) => t.status === "needs_approval");
          return firstApproval?.id ?? list[0]?.id ?? null;
        });
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Could not load email threads."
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
    loadEmails(activeCompanyId || undefined);
  }, [activeCompanyId, loadEmails]);

  const selectedThread = React.useMemo(
    () => threads.find((t) => t.id === selectedId) ?? null,
    [threads, selectedId]
  );

  const stats = React.useMemo(() => {
    let active = 0;
    let needsApproval = 0;
    let autoHandled = 0;
    let sent = 0;
    for (const t of threads) {
      if (t.status !== "archived") active += 1;
      if (t.status === "needs_approval") needsApproval += 1;
      if (t.status === "auto_handled") autoHandled += 1;
      if (t.status === "sent") sent += 1;
    }
    return { active, needsApproval, autoHandled, sent };
  }, [threads]);

  const updateThreadInState = (updated: EmailThread) => {
    setThreads((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
  };

  const handleSelectThread = async (thread: EmailThread) => {
    setSelectedId(thread.id);
    setMobileShowReader(true);
    if (thread.unread) {
      updateThreadInState({ ...thread, unread: false });
      try {
        await fetch(`/api/emails`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: thread.id, action: "mark_read", unread: false }),
        });
      } catch {
        // Optimistic read state is fine to keep.
      }
    }
  };

  const handleSendReply = async (
    threadId: string,
    body: string,
    approvedDraft: boolean
  ) => {
    setSending(true);
    try {
      const res = await fetch(`/api/emails`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: threadId,
          action: "send_reply",
          replyBody: body,
        }),
      });
      if (!res.ok) {
        throw new Error(`Failed to send reply (${res.status})`);
      }
      const json = await res.json();
      const updated = extractItem<EmailThread>(json);
      if (updated) {
        updateThreadInState(updated);
      } else {
        await loadEmails(activeCompanyId || undefined, true);
      }
      toast({
        variant: "success",
        title: approvedDraft ? "Approved & sent" : "Reply sent",
        description: "Outbound message delivered and logged in thread history.",
      });
    } catch (err) {
      toast({
        variant: "error",
        title: "Send failed",
        description:
          err instanceof Error ? err.message : "Could not send reply.",
      });
    } finally {
      setSending(false);
    }
  };

  const handleToggleAutoReply = async (threadId: string, enabled: boolean) => {
    setTogglingAutoReply(true);
    const current = threads.find((t) => t.id === threadId);
    if (current) {
      updateThreadInState({ ...current, autoReplyEnabled: enabled });
    }
    try {
      const res = await fetch(`/api/emails`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: threadId,
          autoReplyEnabled: enabled,
        }),
      });
      if (!res.ok) {
        throw new Error("Could not update auto-reply setting.");
      }
      const json = await res.json();
      const updated = extractItem<EmailThread>(json);
      if (updated) updateThreadInState(updated);
      toast({
        variant: "info",
        title: enabled ? "Auto-reply enabled" : "Auto-reply paused",
        description: enabled
          ? "Bullpen will draft and send routine follow-ups automatically."
          : "Replies on this thread now wait for your approval.",
      });
    } catch (err) {
      if (current) updateThreadInState(current);
      toast({
        variant: "error",
        title: "Update failed",
        description:
          err instanceof Error ? err.message : "Failed to toggle auto-reply.",
      });
    } finally {
      setTogglingAutoReply(false);
    }
  };

  const handleArchive = async (threadId: string, archive: boolean) => {
    const targetStatus = archive ? "archived" : "sent";
    try {
      const res = await fetch(`/api/emails`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          archive
            ? { id: threadId, action: "archive" }
            : { id: threadId, action: "update", status: targetStatus }
        ),
      });
      if (!res.ok) throw new Error("Could not update thread status.");
      const json = await res.json();
      const updated = extractItem<EmailThread>(json);
      if (updated) updateThreadInState(updated);
      else await loadEmails(activeCompanyId || undefined, true);
      toast({
        variant: "info",
        title: archive ? "Thread archived" : "Thread reopened",
      });
    } catch (err) {
      toast({
        variant: "error",
        title: "Action failed",
        description:
          err instanceof Error ? err.message : "Could not update thread.",
      });
    }
  };

  const handleCompose = async (payload: ComposeEmailPayload) => {
    setComposing(true);
    try {
      const res = await fetch("/api/emails", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyId: activeCompanyId || companies[0]?.id,
          toName: payload.customerName,
          toEmail: payload.customerEmail,
          subject: payload.subject,
          body: payload.body,
          labels: payload.priority === "high" ? ["outbound", "high-priority"] : ["outbound"],
        }),
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => null);
        throw new Error(
          (errBody && typeof errBody.error === "string" && errBody.error) ||
            `Failed to send email (${res.status})`
        );
      }
      const json = await res.json();
      const created = extractItem<EmailThread>(json);
      if (created) {
        setThreads((prev) => [created, ...prev]);
        setSelectedId(created.id);
        setFilter("all");
        setMobileShowReader(true);
      } else {
        await loadEmails(activeCompanyId || undefined, true);
      }
      toast({
        variant: "success",
        title: "Email sent",
        description: `Message delivered to ${payload.customerEmail}.`,
      });
    } finally {
      setComposing(false);
    }
  };

  const activeCompany = companies.find((c) => c.id === activeCompanyId);

  return (
    <AppShell
      title="Email Inbox"
      subtitle="Review customer threads, approve AI-drafted replies with one tap, and toggle autonomous handling."
      companies={companies}
      activeCompanyId={activeCompanyId || undefined}
      onSelectCompany={setActiveCompanyId}
      credits={activeCompany?.credits}
      pendingApprovals={stats.needsApproval}
      onQuickAction={() => {
        const next = threads.find((t) => t.status === "needs_approval");
        if (next) {
          setFilter("needs_approval");
          setSelectedId(next.id);
          setMobileShowReader(true);
        } else {
          setComposeOpen(true);
        }
      }}
      headerActions={
        <>
          <Button
            variant="outline"
            size="sm"
            loading={refreshing}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            onClick={() => loadEmails(activeCompanyId || undefined, true)}
          >
            Refresh
          </Button>
          <Button
            variant="primary"
            size="sm"
            leftIcon={<PenSquare className="h-3.5 w-3.5" />}
            onClick={() => setComposeOpen(true)}
          >
            Compose
          </Button>
        </>
      }
    >
      {/* Compact metrics strip */}
      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <button
          type="button"
          onClick={() => setFilter("all")}
          className={cx(
            "flex items-center justify-between rounded-xl border bg-white px-4 py-3 text-left transition-colors dark:bg-zinc-950 cursor-pointer",
            filter === "all"
              ? "border-zinc-950 dark:border-zinc-100"
              : "border-zinc-200 hover:border-zinc-300 dark:border-zinc-800"
          )}
        >
          <div>
            <p className="text-[11px] font-medium text-zinc-500">All Active</p>
            <p className="mt-0.5 font-mono text-xl font-semibold text-zinc-950 tabular-nums dark:text-zinc-50">
              {stats.active}
            </p>
          </div>
          <Mail className="h-4 w-4 text-zinc-400" />
        </button>

        <button
          type="button"
          onClick={() => setFilter("needs_approval")}
          className={cx(
            "flex items-center justify-between rounded-xl border bg-white px-4 py-3 text-left transition-colors dark:bg-zinc-950 cursor-pointer",
            filter === "needs_approval"
              ? "border-[#F97316]"
              : "border-zinc-200 hover:border-orange-200 dark:border-zinc-800"
          )}
        >
          <div>
            <p className="text-[11px] font-medium text-zinc-500">Needs Approval</p>
            <p
              className={cx(
                "mt-0.5 font-mono text-xl font-semibold tabular-nums",
                stats.needsApproval > 0
                  ? "text-[#E65100] dark:text-[#F97316]"
                  : "text-zinc-950 dark:text-zinc-50"
              )}
            >
              {stats.needsApproval}
            </p>
          </div>
          <AlertCircle
            className={cx(
              "h-4 w-4",
              stats.needsApproval > 0 ? "text-[#F97316]" : "text-zinc-400"
            )}
          />
        </button>

        <button
          type="button"
          onClick={() => setFilter("auto_handled")}
          className={cx(
            "flex items-center justify-between rounded-xl border bg-white px-4 py-3 text-left transition-colors dark:bg-zinc-950 cursor-pointer",
            filter === "auto_handled"
              ? "border-emerald-600"
              : "border-zinc-200 hover:border-emerald-200 dark:border-zinc-800"
          )}
        >
          <div>
            <p className="text-[11px] font-medium text-zinc-500">Auto-Handled</p>
            <p className="mt-0.5 font-mono text-xl font-semibold text-zinc-950 tabular-nums dark:text-zinc-50">
              {stats.autoHandled}
            </p>
          </div>
          <Bot className="h-4 w-4 text-emerald-600" />
        </button>

        <button
          type="button"
          onClick={() => setFilter("sent")}
          className={cx(
            "flex items-center justify-between rounded-xl border bg-white px-4 py-3 text-left transition-colors dark:bg-zinc-950 cursor-pointer",
            filter === "sent"
              ? "border-zinc-950 dark:border-zinc-100"
              : "border-zinc-200 hover:border-zinc-300 dark:border-zinc-800"
          )}
        >
          <div>
            <p className="text-[11px] font-medium text-zinc-500">Sent</p>
            <p className="mt-0.5 font-mono text-xl font-semibold text-zinc-950 tabular-nums dark:text-zinc-50">
              {stats.sent}
            </p>
          </div>
          <Send className="h-4 w-4 text-zinc-400" />
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-400"
        >
          <span>{error}</span>
          <Button
            variant="outline"
            size="xs"
            onClick={() => loadEmails(activeCompanyId || undefined)}
          >
            Retry
          </Button>
        </div>
      )}

      {/* Split-pane inbox workspace */}
      <div className="grid min-h-[620px] gap-4 lg:h-[calc(100vh-248px)] lg:grid-cols-[380px_minmax(0,1fr)] xl:grid-cols-[420px_minmax(0,1fr)]">
        <div className={cx("min-h-[420px] lg:min-h-0", mobileShowReader && "hidden lg:block")}>
          <ThreadList
            threads={threads}
            selectedId={selectedId}
            onSelect={handleSelectThread}
            filter={filter}
            onFilterChange={setFilter}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            loading={loading}
            onCompose={() => setComposeOpen(true)}
          />
        </div>

        <div className={cx("min-h-[520px] lg:min-h-0", !mobileShowReader && "hidden lg:block")}>
          <ThreadReader
            thread={selectedThread}
            onBack={() => setMobileShowReader(false)}
            onSendReply={handleSendReply}
            onToggleAutoReply={handleToggleAutoReply}
            onArchive={handleArchive}
            sending={sending}
            togglingAutoReply={togglingAutoReply}
          />
        </div>
      </div>

      <ComposeModal
        open={composeOpen}
        onClose={() => setComposeOpen(false)}
        onSubmit={handleCompose}
        submitting={composing}
      />
    </AppShell>
  );
}

export function InboxWorkspace() {
  return (
    <ToastProvider>
      <InboxWorkspaceInner />
    </ToastProvider>
  );
}
