"use client";

import * as React from "react";
import {
  Archive,
  ArrowLeft,
  Bot,
  Check,
  Clock,
  Inbox,
  Mail,
  RotateCcw,
  Send,
  Sparkles,
  User,
} from "lucide-react";
import { Badge, Button, EmptyState, Textarea, Toggle } from "@/components/ui";
import { cx } from "@/components/ui/cx";
import { formatDateTime } from "@/lib/utils";
import type { EmailThread, EmailThreadStatus } from "@/types/polsia";

export interface ThreadReaderProps {
  thread: EmailThread | null;
  onBack?: () => void;
  onSendReply: (threadId: string, body: string, approvedDraft: boolean) => Promise<void>;
  onToggleAutoReply: (threadId: string, enabled: boolean) => Promise<void>;
  onArchive: (threadId: string, archive: boolean) => Promise<void>;
  sending: boolean;
  togglingAutoReply: boolean;
}

const STATUS_META: Record<
  EmailThreadStatus,
  { label: string; variant: "live" | "success" | "neutral" | "warning" }
> = {
  needs_approval: { label: "Needs Approval", variant: "live" },
  auto_handled: { label: "Auto-Handled", variant: "success" },
  sent: { label: "Sent", variant: "neutral" },
  archived: { label: "Archived", variant: "neutral" },
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function ThreadReader({
  thread,
  onBack,
  onSendReply,
  onToggleAutoReply,
  onArchive,
  sending,
  togglingAutoReply,
}: ThreadReaderProps) {
  const [draft, setDraft] = React.useState("");
  const [edited, setEdited] = React.useState(false);

  React.useEffect(() => {
    if (!thread) {
      setDraft("");
      setEdited(false);
      return;
    }
    setDraft(thread.aiDraftReply ?? "");
    setEdited(false);
  }, [thread?.id, thread?.aiDraftReply]);

  if (!thread) {
    return (
      <div className="flex h-full items-center justify-center rounded-xl border border-zinc-200 bg-white p-8 dark:border-zinc-800 dark:bg-zinc-950">
        <EmptyState
          icon={<Inbox className="h-5 w-5" />}
          title="Select a conversation"
          description="Choose an email thread on the left to review customer history, adjust the AI-generated draft, or tap Just say yes & Send."
          className="border-none bg-transparent"
        />
      </div>
    );
  }

  const statusMeta = STATUS_META[thread.status] ?? STATUS_META.sent;
  const hasAiDraft = Boolean(thread.aiDraftReply);
  const inboundCount = thread.messages.filter((m) => m.direction === "inbound").length;
  const outboundCount = thread.messages.filter((m) => m.direction === "outbound").length;
  const agentCount = thread.messages.filter((m) => m.sentByAgent).length;

  const applyTone = (tone: "concise" | "friendly" | "formal") => {
    const base = draft.trim() || thread.aiDraftReply || `Hi ${thread.customerName.split(" ")[0]},`;
    if (tone === "concise") {
      const lines = base.split(/\n+/).filter(Boolean);
      const shortened = lines.length > 2 ? [lines[0], lines[1], lines[lines.length - 1]].join("\n\n") : base;
      setDraft(shortened);
    } else if (tone === "friendly") {
      const cleaned = base.replace(/^Hello\b/i, "Hi").replace(/Best regards,?/i, "Cheers,");
      setDraft(cleaned.includes("!") ? cleaned : `${cleaned}\n\nLet me know if you need anything else.`);
    } else {
      const cleaned = base
        .replace(/^Hi\b/i, "Hello")
        .replace(/^Hey\b/i, "Hello")
        .replace(/Cheers,?/i, "Best regards,");
      setDraft(cleaned);
    }
    setEdited(true);
  };

  const handleSend = async (approvedDraft: boolean) => {
    const body = draft.trim();
    if (!body) return;
    await onSendReply(thread.id, body, approvedDraft);
    setDraft("");
    setEdited(false);
  };

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
      {/* Header */}
      <div className="border-b border-zinc-200/80 px-5 py-4 dark:border-zinc-800/80">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-2.5">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="mt-0.5 rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-950 lg:hidden dark:hover:bg-zinc-800 cursor-pointer"
                aria-label="Back to thread list"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="truncate text-base font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
                  {thread.subject}
                </h2>
                <Badge
                  variant={statusMeta.variant}
                  dot={thread.status === "needs_approval"}
                  pulse={thread.status === "needs_approval"}
                >
                  {statusMeta.label}
                </Badge>
                {thread.priority === "high" && <Badge variant="danger">High priority</Badge>}
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-500 dark:text-zinc-400">
                <span className="font-medium text-zinc-800 dark:text-zinc-200">
                  {thread.customerName}
                </span>
                <span className="font-mono text-[11px]">{thread.customerEmail}</span>
                {thread.labels.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1">
                    {thread.labels.map((label) => (
                      <span
                        key={label}
                        className="rounded border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 text-[10px] font-medium text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400"
                      >
                        {label}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Button
              variant="outline"
              size="xs"
              leftIcon={
                thread.status === "archived" ? (
                  <RotateCcw className="h-3 w-3" />
                ) : (
                  <Archive className="h-3 w-3" />
                )
              }
              onClick={() => onArchive(thread.id, thread.status !== "archived")}
            >
              {thread.status === "archived" ? "Reopen" : "Archive"}
            </Button>
          </div>
        </div>

        {/* Customer history & Auto-reply control strip */}
        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-zinc-200/80 bg-zinc-50/70 px-3.5 py-2.5 dark:border-zinc-800 dark:bg-zinc-900/50">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-zinc-600 dark:text-zinc-400">
            <span className="inline-flex items-center gap-1.5">
              <Mail className="h-3 w-3 text-zinc-400" />
              <strong className="font-mono font-semibold text-zinc-900 tabular-nums dark:text-zinc-100">
                {inboundCount}
              </strong>{" "}
              inbound ·{" "}
              <strong className="font-mono font-semibold text-zinc-900 tabular-nums dark:text-zinc-100">
                {outboundCount}
              </strong>{" "}
              sent
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Bot className="h-3 w-3 text-[#F97316]" />
              <strong className="font-mono font-semibold text-zinc-900 tabular-nums dark:text-zinc-100">
                {agentCount}
              </strong>{" "}
              AI-handled
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3 w-3 text-zinc-400" />
              Started{" "}
              <span className="font-mono tabular-nums">
                {formatDateTime(thread.createdAt)}
              </span>
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="text-[11px] font-medium text-zinc-700 dark:text-zinc-300">
              Auto-reply
            </span>
            <Toggle
              checked={thread.autoReplyEnabled}
              onChange={(checked) => onToggleAutoReply(thread.id, checked)}
              disabled={togglingAutoReply}
              size="sm"
            />
          </div>
        </div>
      </div>

      {/* Customer message history */}
      <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5">
        {thread.messages.map((msg) => {
          const isInbound = msg.direction === "inbound";
          return (
            <div
              key={msg.id}
              className={cx("flex gap-3", !isInbound && "flex-row-reverse")}
            >
              <div
                className={cx(
                  "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border text-[11px] font-semibold",
                  isInbound
                    ? "border-zinc-200 bg-zinc-100 text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                    : msg.sentByAgent
                    ? "border-orange-200 bg-orange-50 text-[#E65100] dark:border-orange-500/30 dark:bg-orange-500/10 dark:text-[#F97316]"
                    : "border-zinc-900 bg-zinc-950 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-950"
                )}
                aria-hidden="true"
              >
                {msg.sentByAgent ? (
                  <Sparkles className="h-3.5 w-3.5" />
                ) : isInbound ? (
                  getInitials(msg.fromName)
                ) : (
                  <User className="h-3.5 w-3.5" />
                )}
              </div>

              <div
                className={cx(
                  "min-w-0 max-w-[82%] rounded-xl border px-4 py-3",
                  isInbound
                    ? "border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900"
                    : "border-zinc-200/90 bg-zinc-50 dark:border-zinc-700/80 dark:bg-zinc-900/70"
                )}
              >
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-zinc-950 dark:text-zinc-50">
                      {msg.fromName}
                    </span>
                    {msg.sentByAgent && (
                      <Badge variant="live" size="sm">
                        Bullpen AI
                      </Badge>
                    )}
                    <span className="hidden font-mono text-[10px] text-zinc-400 sm:inline">
                      {isInbound ? "from" : "to"} {isInbound ? msg.fromEmail : msg.toEmail}
                    </span>
                  </div>
                  <span className="font-mono text-[10px] text-zinc-400 tabular-nums">
                    {formatDateTime(msg.sentAt)}
                  </span>
                </div>
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
                  {msg.body}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      {/* AI Draft Reply Editor */}
      <div className="border-t border-zinc-200 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-900/40">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-[#F97316]/15 text-[#E65100] dark:text-[#F97316]">
              <Sparkles className="h-3 w-3" />
            </span>
            <span className="text-xs font-semibold text-zinc-950 dark:text-zinc-50">
              {hasAiDraft ? "AI-generated draft reply" : "Reply to customer"}
            </span>
            {hasAiDraft && thread.confidenceScore !== undefined && (
              <Badge variant={thread.confidenceScore >= 85 ? "success" : "warning"}>
                {thread.confidenceScore}% confidence
              </Badge>
            )}
            {edited && hasAiDraft && (
              <span className="text-[11px] font-medium text-zinc-500">Edited</span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => applyTone("concise")}
              className="rounded-md border border-zinc-200 bg-white px-2 py-0.5 text-[11px] font-medium text-zinc-600 transition-colors hover:border-zinc-300 hover:text-zinc-950 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 cursor-pointer"
            >
              Concise
            </button>
            <button
              type="button"
              onClick={() => applyTone("friendly")}
              className="rounded-md border border-zinc-200 bg-white px-2 py-0.5 text-[11px] font-medium text-zinc-600 transition-colors hover:border-zinc-300 hover:text-zinc-950 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 cursor-pointer"
            >
              Friendly
            </button>
            <button
              type="button"
              onClick={() => applyTone("formal")}
              className="rounded-md border border-zinc-200 bg-white px-2 py-0.5 text-[11px] font-medium text-zinc-600 transition-colors hover:border-zinc-300 hover:text-zinc-950 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 cursor-pointer"
            >
              Formal
            </button>
            {hasAiDraft && edited && (
              <button
                type="button"
                onClick={() => {
                  setDraft(thread.aiDraftReply ?? "");
                  setEdited(false);
                }}
                className="ml-1 inline-flex items-center gap-1 text-[11px] font-medium text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" />
                Reset
              </button>
            )}
          </div>
        </div>

        <Textarea
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
            setEdited(true);
          }}
          rows={4}
          placeholder={`Write a reply to ${thread.customerName}...`}
          aria-label="Draft email reply"
          className="bg-white font-sans text-sm leading-relaxed dark:bg-zinc-950"
        />

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5">
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
            {thread.autoReplyEnabled
              ? "Auto-reply is enabled for this thread — Bullpen handles follow-ups automatically."
              : "Approval required — outbound replies wait for your yes."}
          </p>

          <div className="flex items-center gap-2">
            {hasAiDraft ? (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={!draft.trim() || sending}
                  leftIcon={<Send className="h-3.5 w-3.5" />}
                  onClick={() => handleSend(false)}
                >
                  Send as edited
                </Button>
                <Button
                  variant="live"
                  size="sm"
                  loading={sending}
                  disabled={!draft.trim() || sending}
                  leftIcon={<Check className="h-3.5 w-3.5" />}
                  onClick={() => handleSend(true)}
                >
                  Just say yes &amp; Send
                </Button>
              </>
            ) : (
              <Button
                variant="primary"
                size="sm"
                loading={sending}
                disabled={!draft.trim() || sending}
                leftIcon={<Send className="h-3.5 w-3.5" />}
                onClick={() => handleSend(false)}
              >
                Send reply
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
