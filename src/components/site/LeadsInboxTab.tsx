"use client";

import * as React from "react";
import {
  CheckCircle2,
  Clock,
  Mail,
  PenSquare,
  Send,
  Sparkles,
  UserCheck,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  EmptyState,
  Skeleton,
  Textarea,
  Toggle,
  useToast,
  cx,
} from "@/components/ui";
import { ComposeModal, type ComposeEmailPayload } from "@/components/inbox/ComposeModal";
import { formatRelativeTime } from "@/lib/utils";
import type { EmailThread } from "@/types/polsia";

type PipelineStage = "new" | "contacted" | "qualified" | "won";

const PIPELINE_STAGES: Array<{
  id: PipelineStage;
  label: string;
  dotColor: string;
}> = [
  { id: "new", label: "New", dotColor: "bg-sky-500" },
  { id: "contacted", label: "Contacted", dotColor: "bg-amber-500" },
  { id: "qualified", label: "Qualified", dotColor: "bg-violet-500" },
  { id: "won", label: "Won", dotColor: "bg-emerald-500" },
];

function inferInitialStage(thread: EmailThread): PipelineStage {
  if (thread.labels.some((l) => /won|paid|customer/i.test(l))) return "won";
  if (thread.status === "needs_approval") return "qualified";
  if (thread.status === "sent" || thread.status === "auto_handled") return "contacted";
  return "new";
}

function getFollowUpStatus(thread: EmailThread): {
  label: string;
  variant: "success" | "warning" | "default";
} {
  if (thread.status === "needs_approval") {
    return { label: "Waiting for your approval", variant: "warning" };
  }
  if (!thread.autoReplyEnabled) {
    return { label: "48h follow-up paused", variant: "default" };
  }
  if (thread.status === "sent") {
    return { label: "Auto follow-up scheduled in 48h", variant: "success" };
  }
  return { label: "48h follow-up active", variant: "success" };
}

function extractList<T>(payload: unknown): T[] {
  if (Array.isArray(payload)) return payload as T[];
  if (payload && typeof payload === "object" && "data" in payload) {
    const inner = (payload as { data: unknown }).data;
    if (Array.isArray(inner)) return inner as T[];
  }
  return [];
}

function extractItem<T>(payload: unknown): T | null {
  if (!payload || typeof payload !== "object") return null;
  if ("data" in payload) {
    const inner = (payload as { data: unknown }).data;
    if (inner && typeof inner === "object" && !Array.isArray(inner)) {
      return inner as T;
    }
  }
  return payload as T;
}

export interface LeadsInboxTabProps {
  companyId?: string;
}

export function LeadsInboxTab({ companyId }: LeadsInboxTabProps) {
  const { toast } = useToast();
  const [threads, setThreads] = React.useState<EmailThread[]>([]);
  const [stageMap, setStageMap] = React.useState<Record<string, PipelineStage>>({});
  const [stageFilter, setStageFilter] = React.useState<PipelineStage | "all">("all");
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [draftText, setDraftText] = React.useState("");
  const [loading, setLoading] = React.useState(true);
  const [sending, setSending] = React.useState(false);
  const [composeOpen, setComposeOpen] = React.useState(false);
  const [composing, setComposing] = React.useState(false);

  const loadEmails = React.useCallback(async (cid?: string) => {
    setLoading(true);
    try {
      const qs = cid ? `?companyId=${encodeURIComponent(cid)}` : "";
      const res = await fetch(`/api/emails${qs}`, { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to load leads");
      const json = await res.json();
      const list = extractList<EmailThread>(json);
      setThreads(list);
      setStageMap((prev) => {
        const next = { ...prev };
        for (const t of list) {
          if (!next[t.id]) next[t.id] = inferInitialStage(t);
        }
        return next;
      });
      setSelectedId((prev) => {
        if (prev && list.some((t) => t.id === prev)) return prev;
        const needs = list.find((t) => t.status === "needs_approval");
        return needs?.id ?? list[0]?.id ?? null;
      });
    } catch (err) {
      toast({
        variant: "error",
        title: "Could not load leads",
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  React.useEffect(() => {
    void loadEmails(companyId);
  }, [companyId, loadEmails]);

  const selectedThread = React.useMemo(
    () => threads.find((t) => t.id === selectedId) ?? null,
    [threads, selectedId]
  );

  React.useEffect(() => {
    if (!selectedThread) {
      setDraftText("");
      return;
    }
    setDraftText(
      selectedThread.aiDraftReply ??
        `Hi ${selectedThread.customerName.split(" ")[0]},\n\nThanks for reaching out! Here is our simple package link so you can lock in a spot right away.\n\nBest,\nClara`
    );
  }, [selectedThread?.id, selectedThread?.aiDraftReply]);

  const stageCounts = React.useMemo(() => {
    const counts: Record<PipelineStage, number> = {
      new: 0,
      contacted: 0,
      qualified: 0,
      won: 0,
    };
    for (const t of threads) {
      const stage = stageMap[t.id] ?? inferInitialStage(t);
      counts[stage] += 1;
    }
    return counts;
  }, [threads, stageMap]);

  const visibleThreads = React.useMemo(() => {
    if (stageFilter === "all") return threads;
    return threads.filter((t) => (stageMap[t.id] ?? inferInitialStage(t)) === stageFilter);
  }, [threads, stageMap, stageFilter]);

  const handleMoveStage = (threadId: string, nextStage: PipelineStage) => {
    setStageMap((prev) => ({ ...prev, [threadId]: nextStage }));
    toast({
      variant: "info",
      title: `Moved to ${PIPELINE_STAGES.find((s) => s.id === nextStage)?.label}`,
    });
  };

  const handleApproveAndSend = async () => {
    if (!selectedThread || !draftText.trim()) return;
    setSending(true);
    try {
      const res = await fetch("/api/emails", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: selectedThread.id,
          action: "send_reply",
          replyBody: draftText.trim(),
        }),
      });
      if (!res.ok) throw new Error(`Send failed (${res.status})`);
      const json = await res.json();
      const updated = extractItem<EmailThread>(json);
      if (updated) {
        setThreads((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      }
      setStageMap((prev) => ({
        ...prev,
        [selectedThread.id]:
          prev[selectedThread.id] === "new" ? "contacted" : prev[selectedThread.id] ?? "contacted",
      }));
      toast({
        variant: "success",
        title: "Approved & sent by Clara",
        description: `Reply delivered to ${selectedThread.customerName}. Automatic 48-hour follow-up armed.`,
      });
    } catch (err) {
      toast({
        variant: "error",
        title: "Could not send reply",
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setSending(false);
    }
  };

  const handleToggleFollowUp = async (thread: EmailThread, enabled: boolean) => {
    setThreads((prev) =>
      prev.map((t) => (t.id === thread.id ? { ...t, autoReplyEnabled: enabled } : t))
    );
    try {
      await fetch("/api/emails", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: thread.id,
          autoReplyEnabled: enabled,
        }),
      });
      toast({
        variant: "info",
        title: enabled ? "48-hour auto follow-up enabled" : "48-hour follow-up paused",
      });
    } catch {
      // revert silently if needed
    }
  };

  const handleCompose = async (payload: ComposeEmailPayload) => {
    setComposing(true);
    try {
      const res = await fetch("/api/emails", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyId,
          toName: payload.customerName,
          toEmail: payload.customerEmail,
          subject: payload.subject,
          body: payload.body,
          labels: ["outbound"],
        }),
      });
      if (!res.ok) throw new Error("Failed to send message");
      const json = await res.json();
      const created = extractItem<EmailThread>(json);
      if (created) {
        setThreads((prev) => [created, ...prev]);
        setStageMap((prev) => ({ ...prev, [created.id]: "contacted" }));
        setSelectedId(created.id);
      }
      toast({
        variant: "success",
        title: "Message sent",
        description: `Delivered to ${payload.customerEmail}.`,
      });
    } finally {
      setComposing(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Pipeline Strip: New -> Contacted -> Qualified -> Won */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {PIPELINE_STAGES.map((stage) => {
          const active = stageFilter === stage.id;
          return (
            <button
              key={stage.id}
              type="button"
              onClick={() => setStageFilter(active ? "all" : stage.id)}
              className={cx(
                "flex items-center justify-between rounded-xl border bg-white px-4 py-3.5 text-left transition-all cursor-pointer",
                active
                  ? "border-[#0F0F0E] ring-1 ring-[#0F0F0E]"
                  : "border-[#E6E4E0] hover:border-slate-300"
              )}
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className={cx("h-2 w-2 rounded-full", stage.dotColor)} />
                  <span className="text-xs font-medium text-[#6F6C66]">
                    {stage.label}
                  </span>
                </div>
                <p className="mt-1 text-2xl font-semibold tracking-tight text-[#0F0F0E] tabular-nums">
                  {stageCounts[stage.id]}
                </p>
              </div>
              <UserCheck className="h-4 w-4 text-slate-300" />
            </button>
          );
        })}
      </div>

      {/* Clara header bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E6E4E0] bg-white px-4 py-3">
        <div className="flex items-center gap-2.5">
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
          <p className="text-xs text-[#475569]">
            <strong className="font-semibold text-[#0F0F0E]">Clara · Inbox &amp; Follow-Up</strong>{" "}
            writes every reply for you and automatically follows up after 48 hours if a lead goes quiet.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {stageFilter !== "all" && (
            <Button variant="ghost" size="xs" onClick={() => setStageFilter("all")}>
              Show all stages
            </Button>
          )}
          <Button
            variant="primary"
            size="sm"
            leftIcon={<PenSquare className="h-3.5 w-3.5" />}
            onClick={() => setComposeOpen(true)}
          >
            New Message
          </Button>
        </div>
      </div>

      {/* Split Leads & Clara Reply Workspace */}
      {loading ? (
        <div className="grid gap-4 lg:grid-cols-12">
          <Skeleton className="h-[460px] lg:col-span-5" rounded="lg" />
          <Skeleton className="h-[460px] lg:col-span-7" rounded="lg" />
        </div>
      ) : visibleThreads.length === 0 ? (
        <EmptyState
          icon={<Mail className="h-5 w-5" />}
          title="No leads in this stage yet"
          description="New inquiries from your website and outreach campaigns will show up here with Clara's ready-to-send replies."
          action={
            <Button size="sm" onClick={() => setStageFilter("all")}>
              View all leads
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-12">
          {/* Left: Lead list */}
          <Card className="overflow-hidden border-[#E6E4E0] bg-white lg:col-span-5">
            <div className="divide-y divide-[#E6E4E0]">
              {visibleThreads.map((thread) => {
                const selected = thread.id === selectedId;
                const stage = stageMap[thread.id] ?? inferInitialStage(thread);
                const stageMeta = PIPELINE_STAGES.find((s) => s.id === stage);
                const followUp = getFollowUpStatus(thread);

                return (
                  <button
                    key={thread.id}
                    type="button"
                    onClick={() => setSelectedId(thread.id)}
                    className={cx(
                      "w-full px-4 py-3.5 text-left transition-colors cursor-pointer",
                      selected ? "bg-[#F7F6F4]" : "bg-white hover:bg-[#FAFAF9]"
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className={cx(
                            "h-2 w-2 shrink-0 rounded-full",
                            stageMeta?.dotColor ?? "bg-slate-400"
                          )}
                        />
                        <span className="truncate text-sm font-semibold text-[#0F0F0E]">
                          {thread.customerName}
                        </span>
                      </div>
                      <span className="shrink-0 text-[11px] text-[#6F6C66]">
                        {formatRelativeTime(thread.lastMessageAt)}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-xs font-medium text-[#334155]">
                      {thread.subject}
                    </p>
                    <p className="mt-0.5 line-clamp-1 text-xs text-[#6F6C66]">
                      {thread.preview}
                    </p>
                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                      <Badge variant="default">{stageMeta?.label}</Badge>
                      <Badge variant={followUp.variant}>
                        <Clock className="mr-1 h-3 w-3" />
                        {followUp.label}
                      </Badge>
                    </div>
                  </button>
                );
              })}
            </div>
          </Card>

          {/* Right: Conversation + Clara's pre-written reply */}
          <Card className="border-[#E6E4E0] bg-white lg:col-span-7">
            {selectedThread ? (
              <CardContent className="flex h-full flex-col justify-between space-y-5 p-5">
                <div className="space-y-4">
                  {/* Lead Header + Stage switcher */}
                  <div className="flex flex-col gap-3 border-b border-[#E6E4E0] pb-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <h3 className="text-base font-semibold text-[#0F0F0E]">
                        {selectedThread.customerName}
                      </h3>
                      <p className="text-xs text-[#6F6C66]">
                        {selectedThread.customerEmail} · {selectedThread.subject}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1">
                      {PIPELINE_STAGES.map((st) => {
                        const current =
                          (stageMap[selectedThread.id] ?? inferInitialStage(selectedThread)) ===
                          st.id;
                        return (
                          <button
                            key={st.id}
                            type="button"
                            onClick={() => handleMoveStage(selectedThread.id, st.id)}
                            className={cx(
                              "rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer",
                              current
                                ? "bg-[#0F0F0E] text-white"
                                : "bg-[#FAFAF9] text-[#475569] hover:bg-slate-100"
                            )}
                          >
                            {st.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Messages */}
                  <div className="max-h-60 space-y-3 overflow-y-auto pr-1">
                    {selectedThread.messages.map((msg) => (
                      <div
                        key={msg.id}
                        className={cx(
                          "rounded-xl border p-3.5 text-xs leading-relaxed",
                          msg.direction === "inbound"
                            ? "border-[#E6E4E0] bg-[#FAFAF9] text-[#0F0F0E]"
                            : "border-emerald-200/70 bg-emerald-50/40 text-[#0F0F0E]"
                        )}
                      >
                        <div className="mb-1.5 flex items-center justify-between text-[11px] text-[#6F6C66]">
                          <span className="font-semibold text-[#0F0F0E]">
                            {msg.direction === "inbound" ? msg.fromName : `${msg.fromName} (Clara)`}
                          </span>
                          <span>{formatRelativeTime(msg.sentAt)}</span>
                        </div>
                        <p className="whitespace-pre-line">{msg.body}</p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Clara's Pre-Written Reply Box */}
                <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/30 p-4">
                  <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full bg-emerald-500" />
                      <span className="text-xs font-semibold text-[#0F0F0E]">
                        Clara&apos;s pre-written reply
                      </span>
                      <Badge variant="success">Ready to send · 1 credit</Badge>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-[#475569]">
                      <span>48h auto follow-up</span>
                      <Toggle
                        checked={selectedThread.autoReplyEnabled}
                        onChange={(checked) =>
                          void handleToggleFollowUp(selectedThread, checked)
                        }
                      />
                    </div>
                  </div>

                  <Textarea
                    rows={4}
                    value={draftText}
                    onChange={(e) => setDraftText(e.target.value)}
                    className="bg-white text-xs"
                  />

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] text-[#6F6C66]">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                      If no reply in 48h, Clara sends one polite bump automatically.
                    </span>
                    <Button
                      variant="primary"
                      size="sm"
                      loading={sending}
                      leftIcon={<Send className="h-3.5 w-3.5" />}
                      onClick={() => void handleApproveAndSend()}
                    >
                      Approve &amp; Send
                    </Button>
                  </div>
                </div>
              </CardContent>
            ) : (
              <CardContent className="p-8 text-center text-xs text-[#6F6C66]">
                Select a lead on the left to review Clara&apos;s reply.
              </CardContent>
            )}
          </Card>
        </div>
      )}

      <ComposeModal
        open={composeOpen}
        onClose={() => setComposeOpen(false)}
        onSubmit={handleCompose}
        submitting={composing}
      />
    </div>
  );
}
