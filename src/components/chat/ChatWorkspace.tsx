"use client";

import * as React from "react";
import { ArrowUp, Slash, Sparkles, RefreshCw } from "lucide-react";
import { AppShell, type ShellCompany } from "@/components/layout/AppShell";
import { Badge, Button, Skeleton, ToastCard } from "@/components/ui";
import { cx } from "@/components/ui/cx";
import type {
  Agent,
  ApprovalCard,
  ChannelConnection,
  ChannelType,
  ChatMessage,
  Company,
} from "@/types/polsia";
import {
  ChannelSidebar,
  type ChannelFilter,
} from "./ChannelSidebar";
import { MessageThread } from "./MessageThread";
import {
  SlashCommandMenu,
  filterSlashCommands,
  type SlashCommand,
} from "./SlashCommandMenu";

const DEFAULT_CONNECTIONS: ChannelConnection[] = [
  { channel: "web", enabled: true, handle: "polsia.app/chat", verified: true, syncStatus: "connected" },
  { channel: "sms", enabled: true, handle: "+1 (415) 555-0192", verified: true, syncStatus: "connected" },
  { channel: "whatsapp", enabled: false, handle: "+1 (415) 555-0192", verified: false, syncStatus: "pending" },
  { channel: "telegram", enabled: true, handle: "@polsia_cofounder_bot", verified: true, syncStatus: "connected" },
];

export function ChatWorkspace() {
  const [companies, setCompanies] = React.useState<Company[]>([]);
  const [activeCompanyId, setActiveCompanyId] = React.useState<string>("");
  const [agents, setAgents] = React.useState<Agent[]>([]);
  const [messages, setMessages] = React.useState<ChatMessage[]>([]);
  const [connections, setConnections] =
    React.useState<ChannelConnection[]>(DEFAULT_CONNECTIONS);

  const [selectedChannel, setSelectedChannel] =
    React.useState<ChannelFilter>("all");
  const [draft, setDraft] = React.useState("");
  const [slashIndex, setSlashIndex] = React.useState(0);
  const [loading, setLoading] = React.useState(true);
  const [sending, setSending] = React.useState(false);
  const [busyApprovalId, setBusyApprovalId] = React.useState<string | null>(null);
  const [toast, setToast] = React.useState<{
    title: string;
    description?: string;
    variant: "success" | "error" | "info";
  } | null>(null);

  const inputRef = React.useRef<HTMLTextAreaElement>(null);

  const showToast = React.useCallback(
    (title: string, variant: "success" | "error" | "info" = "info", description?: string) => {
      setToast({ title, variant, description });
    },
    []
  );

  React.useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const loadCompanies = React.useCallback(async () => {
    try {
      const res = await fetch("/api/companies", { cache: "no-store" });
      if (!res.ok) return null;
      const json = await res.json();
      const raw = json?.data ?? json;
      const list: Company[] = Array.isArray(raw)
        ? raw
        : Array.isArray(raw?.companies)
        ? raw.companies
        : [];
      setCompanies(list);
      const firstId = list[0]?.id ?? "";
      setActiveCompanyId((prev) => prev || firstId);
      return firstId;
    } catch {
      return null;
    }
  }, []);

  const loadChat = React.useCallback(async (companyId?: string) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (companyId) params.set("companyId", companyId);
      const url = `/api/chat${params.toString() ? `?${params.toString()}` : ""}`;
      const res = await fetch(url, { cache: "no-store" });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const json = await res.json();
      const data = json?.data ?? json;

      if (Array.isArray(data)) {
        setMessages(data);
      } else {
        setMessages(Array.isArray(data?.messages) ? data.messages : []);
        if (Array.isArray(data?.agents)) {
          setAgents(data.agents);
        }
        if (Array.isArray(data?.channels)) {
          setConnections(data.channels);
        }
      }
    } catch {
      showToast("Could not load chat thread", "error", "Check /api/chat and retry.");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  const loadSettings = React.useCallback(async (companyId: string) => {
    try {
      const res = await fetch(`/api/settings?companyId=${encodeURIComponent(companyId)}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const json = await res.json();
      const data = json?.data ?? json;
      if (Array.isArray(data?.channels) && data.channels.length > 0) {
        setConnections(data.channels);
      }
    } catch {
      // Keep current connection state if settings endpoint is unavailable
    }
  }, []);

  React.useEffect(() => {
    let active = true;
    (async () => {
      const firstId = await loadCompanies();
      if (!active) return;
      await loadChat(firstId ?? undefined);
      if (firstId) {
        await loadSettings(firstId);
      }
    })();
    return () => {
      active = false;
    };
  }, [loadCompanies, loadChat, loadSettings]);

  const handleSelectCompany = async (id: string) => {
    setActiveCompanyId(id);
    await loadChat(id);
    await loadSettings(id);
  };

  const activeCompany = companies.find((c) => c.id === activeCompanyId) ?? companies[0];

  const shellCompanies: ShellCompany[] = companies.map((c) => ({
    id: c.id,
    name: c.name,
    domain: c.customDomain || c.domain,
    plan: c.subscriptionTier,
    credits: c.creditBalance,
  }));

  const visibleMessages = React.useMemo(() => {
    if (selectedChannel === "all") return messages;
    return messages.filter((m) => m.channel === selectedChannel);
  }, [messages, selectedChannel]);

  const messageCounts = React.useMemo(() => {
    const counts: Record<string, number> = {
      web: 0,
      sms: 0,
      whatsapp: 0,
      telegram: 0,
    };
    for (const m of messages) {
      if (m.channel in counts) counts[m.channel] += 1;
    }
    return counts;
  }, [messages]);

  const pendingCardsCount = React.useMemo(
    () =>
      messages.filter(
        (m) => m.proposalCard && m.proposalCard.status === "pending"
      ).length,
    [messages]
  );

  const cofounder = React.useMemo(
    () => agents.find((a) => a.role === "cofounder") ?? agents[0],
    [agents]
  );

  const slashMatches = React.useMemo(() => filterSlashCommands(draft), [draft]);

  React.useEffect(() => {
    setSlashIndex(0);
  }, [draft]);

  const handleSelectSlashCommand = (cmd: SlashCommand) => {
    setDraft(`${cmd.command} `);
    inputRef.current?.focus();
  };

  const handleSend = async (overrideText?: string) => {
    const text = (overrideText ?? draft).trim();
    if (!text || sending) return;

    const targetChannel: ChannelType =
      selectedChannel === "all" ? "web" : selectedChannel;
    const commandMatch = text.match(/^\/(build|ads|nightshift|deploy|report)\b/i);
    const command = commandMatch ? `/${commandMatch[1].toLowerCase()}` : undefined;

    const tempId = `tmp_${Date.now()}`;
    const optimisticUserMsg: ChatMessage = {
      id: tempId,
      companyId: activeCompany?.id ?? "comp_1",
      channel: targetChannel,
      sender: "user",
      content: text,
      command,
      read: true,
      createdAt: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, optimisticUserMsg]);
    setDraft("");
    setSending(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyId: activeCompany?.id,
          channel: targetChannel,
          content: text,
          command,
        }),
      });

      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json?.error ?? `HTTP ${res.status}`);
      }

      const data = json?.data ?? json;

      if (data?.userMessage || data?.agentMessage) {
        setMessages((prev) => {
          const withoutTemp = prev.filter((m) => m.id !== tempId);
          const next = [...withoutTemp];
          if (data.userMessage) next.push(data.userMessage as ChatMessage);
          if (data.agentMessage) next.push(data.agentMessage as ChatMessage);
          return next;
        });
      } else if (Array.isArray(data?.messages)) {
        setMessages(data.messages);
      } else if (Array.isArray(data)) {
        setMessages((prev) => [
          ...prev.filter((m) => m.id !== tempId),
          ...data,
        ]);
      } else if (data?.id && data?.content) {
        setMessages((prev) => [
          ...prev.filter((m) => m.id !== tempId),
          optimisticUserMsg,
          data as ChatMessage,
        ]);
      } else {
        await loadChat(activeCompany?.id);
      }
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.id !== tempId));
      setDraft(text);
      showToast(
        "Message failed to send",
        "error",
        err instanceof Error ? err.message : "Retry in a moment."
      );
    } finally {
      setSending(false);
    }
  };

  const handleToggleSync = async (channel: ChannelType, enabled: boolean) => {
    const previous = connections;
    const updated = connections.map((c) =>
      c.channel === channel
        ? {
            ...c,
            enabled,
            syncStatus: (enabled ? "connected" : "disconnected") as ChannelConnection["syncStatus"],
          }
        : c
    );
    const exists = connections.some((c) => c.channel === channel);
    const nextList = exists
      ? updated
      : [
          ...connections,
          {
            channel,
            enabled,
            handle: channel === "telegram" ? "@polsia_cofounder_bot" : "+1 (415) 555-0192",
            verified: true,
            syncStatus: (enabled ? "connected" : "disconnected") as ChannelConnection["syncStatus"],
          },
        ];

    setConnections(nextList);

    if (activeCompany?.id) {
      try {
        const res = await fetch("/api/settings", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            companyId: activeCompany.id,
            channels: nextList,
          }),
        });
        if (!res.ok) {
          throw new Error("Settings save failed");
        }
        showToast(
          `${channel.toUpperCase()} sync ${enabled ? "enabled" : "paused"}`,
          "info"
        );
      } catch {
        setConnections(previous);
        showToast("Could not update channel sync", "error");
      }
    }
  };

  const handleApprovalAction = async (
    card: ApprovalCard,
    decision: "approved" | "rejected" | "edited",
    note?: string
  ) => {
    setBusyApprovalId(card.id);
    try {
      const actionMap = {
        approved: "approve",
        edited: "edit",
        rejected: "reject",
      } as const;

      const res = await fetch("/api/approvals", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: card.id,
          approvalId: card.id,
          status: decision,
          action: actionMap[decision],
          userNote: note,
          companyId: activeCompany?.id,
        }),
      });

      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json?.error ?? `HTTP ${res.status}`);
      }

      setMessages((prev) =>
        prev.map((m) =>
          m.proposalCard?.id === card.id
            ? {
                ...m,
                proposalCard: {
                  ...m.proposalCard,
                  status: decision,
                  userNote: note ?? m.proposalCard.userNote,
                  decidedAt: new Date().toISOString(),
                },
              }
            : m
        )
      );

      if (decision === "rejected") {
        showToast("Proposal skipped", "info", "No task credits deducted.");
      } else {
        showToast(
          "Approved — task queued",
          "success",
          `${card.estimatedCreditCost} ${
            card.estimatedCreditCost === 1 ? "credit" : "credits"
          } reserved.`
        );
        await loadCompanies();
      }
    } catch (err) {
      showToast(
        "Approval action failed",
        "error",
        err instanceof Error ? err.message : "Try again."
      );
    } finally {
      setBusyApprovalId(null);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (slashMatches.length > 0) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setSlashIndex((i) => (i + 1) % slashMatches.length);
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setSlashIndex((i) => (i - 1 + slashMatches.length) % slashMatches.length);
        return;
      }
      if (e.key === "Tab" || (e.key === "Enter" && !e.shiftKey)) {
        e.preventDefault();
        handleSelectSlashCommand(slashMatches[slashIndex]);
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        setDraft("");
        return;
      }
    }

    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void handleSend();
    }
  };

  const activeChannelLabel =
    selectedChannel === "all"
      ? "All channels"
      : selectedChannel.toUpperCase();

  return (
    <AppShell
      title="AI Co-Founder"
      subtitle="Message across Web, SMS, WhatsApp, or Telegram. Chat is free — executions cost credits."
      companies={shellCompanies}
      activeCompanyId={activeCompany?.id}
      onSelectCompany={(id) => void handleSelectCompany(id)}
      credits={activeCompany?.creditBalance}
      pendingApprovals={activeCompany?.pendingApprovalsCount ?? pendingCardsCount}
      onQuickAction={() => {
        setDraft("/build ");
        inputRef.current?.focus();
      }}
      headerActions={
        <Button
          size="sm"
          variant="outline"
          leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          onClick={() => void loadChat(activeCompany?.id)}
        >
          Sync
        </Button>
      }
    >
      <div className="flex h-[calc(100vh-13.5rem)] min-h-[580px] flex-col overflow-hidden rounded-2xl border border-zinc-200/90 bg-white shadow-xs lg:flex-row dark:border-zinc-800 dark:bg-zinc-950">
        {/* Multi-channel sidebar */}
        <ChannelSidebar
          selectedChannel={selectedChannel}
          onSelectChannel={setSelectedChannel}
          connections={connections}
          onToggleSync={(ch, enabled) => void handleToggleSync(ch, enabled)}
          messageCounts={messageCounts}
          cofounder={cofounder}
          pendingCardsCount={pendingCardsCount}
        />

        {/* Thread + composer */}
        <section className="flex min-w-0 flex-1 flex-col">
          {/* Thread header bar */}
          <div className="flex items-center justify-between gap-3 border-b border-zinc-200/80 px-4 py-3 sm:px-6 dark:border-zinc-800/80">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-zinc-950 text-white dark:bg-zinc-50 dark:text-zinc-950">
                <Sparkles className="h-3.5 w-3.5" />
                <span className="absolute -right-0.5 -bottom-0.5 h-2 w-2 rounded-full border-2 border-white bg-orange-500 dark:border-zinc-950" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="truncate text-sm font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
                    {cofounder?.name ?? "Bullpen Co-Founder"}
                  </h2>
                  <Badge variant="outline" className="font-mono text-[10px] uppercase">
                    {activeChannelLabel}
                  </Badge>
                </div>
                <p className="truncate font-mono text-[10px] text-zinc-500 dark:text-zinc-400">
                  {activeCompany?.name ?? "Bullpen Workspace"} · Just say yes
                </p>
              </div>
            </div>

            <div className="hidden items-center gap-2 sm:flex">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200/80 bg-zinc-50 px-2.5 py-1 font-mono text-[10px] text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-orange-500" />
                Live thread
              </span>
            </div>
          </div>

          {/* Messages */}
          {loading ? (
            <div className="flex-1 space-y-4 p-6">
              <Skeleton className="h-16 w-3/4 rounded-2xl" />
              <Skeleton className="ml-auto h-12 w-1/2 rounded-2xl" />
              <Skeleton className="h-36 w-2/3 rounded-2xl" />
            </div>
          ) : (
            <MessageThread
              messages={visibleMessages}
              agents={agents}
              sending={sending}
              busyApprovalId={busyApprovalId}
              onApproveCard={(card, note) =>
                void handleApprovalAction(
                  card,
                  note ? "edited" : "approved",
                  note
                )
              }
              onRejectCard={(card) =>
                void handleApprovalAction(card, "rejected")
              }
              onPickPrompt={(prompt) => {
                setDraft(prompt);
                inputRef.current?.focus();
              }}
            />
          )}

          {/* Composer */}
          <div className="border-t border-zinc-200/80 bg-zinc-50/50 p-3 sm:px-6 sm:py-3.5 dark:border-zinc-800/80 dark:bg-zinc-950">
            <div className="relative">
              <SlashCommandMenu
                query={draft}
                activeIndex={slashIndex}
                onHover={setSlashIndex}
                onSelect={handleSelectSlashCommand}
              />

              <div className="flex items-end gap-2 rounded-xl border border-zinc-300/90 bg-white p-2 transition-colors focus-within:border-zinc-950 dark:border-zinc-700 dark:bg-zinc-900 dark:focus-within:border-zinc-300">
                <button
                  type="button"
                  onClick={() => {
                    setDraft((prev) => (prev.startsWith("/") ? prev : `/${prev}`));
                    inputRef.current?.focus();
                  }}
                  title="Insert slash command"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-950 cursor-pointer dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
                >
                  <Slash className="h-3.5 w-3.5" />
                </button>

                <textarea
                  ref={inputRef}
                  rows={1}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder={`Message ${
                    selectedChannel === "all" ? "Web" : selectedChannel
                  }... or type / for commands`}
                  className="max-h-32 min-h-[34px] flex-1 resize-none bg-transparent py-1.5 text-sm text-zinc-950 placeholder:text-zinc-400 focus:outline-none dark:text-zinc-50 dark:placeholder:text-zinc-500"
                />

                <button
                  type="button"
                  disabled={!draft.trim() || sending}
                  onClick={() => void handleSend()}
                  aria-label="Send message"
                  className={cx(
                    "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors cursor-pointer",
                    draft.trim() && !sending
                      ? "bg-zinc-950 text-white hover:bg-zinc-800 dark:bg-zinc-50 dark:text-zinc-950 dark:hover:bg-zinc-200"
                      : "bg-zinc-200 text-zinc-400 cursor-not-allowed dark:bg-zinc-800 dark:text-zinc-600"
                  )}
                >
                  <ArrowUp className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 px-1 font-mono text-[10px] text-zinc-500 dark:text-zinc-400">
              <span>
                Chat is $0 · Commands:{" "}
                <button
                  type="button"
                  onClick={() => {
                    setDraft("/build ");
                    inputRef.current?.focus();
                  }}
                  className="hover:text-zinc-950 cursor-pointer dark:hover:text-zinc-200"
                >
                  /build
                </button>{" "}
                <button
                  type="button"
                  onClick={() => {
                    setDraft("/ads ");
                    inputRef.current?.focus();
                  }}
                  className="hover:text-zinc-950 cursor-pointer dark:hover:text-zinc-200"
                >
                  /ads
                </button>{" "}
                <button
                  type="button"
                  onClick={() => {
                    setDraft("/nightshift ");
                    inputRef.current?.focus();
                  }}
                  className="hover:text-zinc-950 cursor-pointer dark:hover:text-zinc-200"
                >
                  /nightshift
                </button>{" "}
                <button
                  type="button"
                  onClick={() => {
                    setDraft("/deploy ");
                    inputRef.current?.focus();
                  }}
                  className="hover:text-zinc-950 cursor-pointer dark:hover:text-zinc-200"
                >
                  /deploy
                </button>{" "}
                <button
                  type="button"
                  onClick={() => {
                    setDraft("/report ");
                    inputRef.current?.focus();
                  }}
                  className="hover:text-zinc-950 cursor-pointer dark:hover:text-zinc-200"
                >
                  /report
                </button>
              </span>
              <span>Enter to send · Shift+Enter for newline</span>
            </div>
          </div>
        </section>
      </div>

      {/* Floating feedback toast */}
      {toast && (
        <div className="fixed right-4 bottom-4 z-50 w-80 max-w-[calc(100vw-2rem)]">
          <ToastCard
            item={{
              id: "chat-toast",
              title: toast.title,
              description: toast.description,
              variant: toast.variant,
            }}
            onDismiss={() => setToast(null)}
          />
        </div>
      )}
    </AppShell>
  );
}
