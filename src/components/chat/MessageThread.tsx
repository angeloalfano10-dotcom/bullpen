"use client";

import * as React from "react";
import { Sparkles, Terminal } from "lucide-react";
import { Badge } from "@/components/ui";
import { cx } from "@/components/ui/cx";
import { formatRelativeTime } from "@/lib/utils";
import type { Agent, ApprovalCard, ChatMessage } from "@/types/polsia";
import { InlineApprovalCard } from "./InlineApprovalCard";

export interface MessageThreadProps {
  messages: ChatMessage[];
  agents: Agent[];
  sending: boolean;
  busyApprovalId: string | null;
  onApproveCard: (card: ApprovalCard, note?: string) => void | Promise<void>;
  onRejectCard: (card: ApprovalCard, note?: string) => void | Promise<void>;
  onPickPrompt: (prompt: string) => void;
}

const STARTER_PROMPTS = [
  { label: "/report", text: "/report Give me today's revenue and credit summary" },
  { label: "/build", text: "/build Draft a conversion-focused pricing FAQ section" },
  { label: "/ads", text: "/ads Propose a $40/day Meta retargeting campaign" },
  { label: "/nightshift", text: "/nightshift Queue SEO check and bug sweep for 02:00 UTC" },
];

export function MessageThread({
  messages,
  agents,
  sending,
  busyApprovalId,
  onApproveCard,
  onRejectCard,
  onPickPrompt,
}: MessageThreadProps) {
  const bottomRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, sending]);

  const getAgent = (agentId?: string) =>
    agents.find((a) => a.id === agentId) ??
    agents.find((a) => a.role === "cofounder") ??
    agents[0];

  if (messages.length === 0 && !sending) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center px-6 py-12 text-center">
        <div className="relative flex h-12 w-12 items-center justify-center rounded-xl bg-zinc-950 text-white dark:bg-zinc-50 dark:text-zinc-950">
          <Sparkles className="h-5 w-5" />
          <span className="absolute -right-1 -bottom-1 h-3 w-3 rounded-full border-2 border-white bg-orange-500 dark:border-zinc-950" />
        </div>
        <h3 className="mt-4 text-base font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
          Hello. I am Bullpen.
        </h3>
        <p className="mt-1 max-w-md text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
          Ask anything for free. Use a slash command to propose deploys, ads, or
          overnight Nightshifts as actionable approval cards.
        </p>
        <div className="mt-6 grid w-full max-w-xl grid-cols-1 gap-2 sm:grid-cols-2">
          {STARTER_PROMPTS.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => onPickPrompt(item.text)}
              className="group rounded-xl border border-zinc-200 bg-zinc-50/70 px-3.5 py-2.5 text-left transition-colors hover:border-zinc-400 hover:bg-white cursor-pointer dark:border-zinc-800 dark:bg-zinc-900/50 dark:hover:border-zinc-600 dark:hover:bg-zinc-900"
            >
              <code className="font-mono text-[11px] font-semibold text-orange-600 dark:text-orange-400">
                {item.label}
              </code>
              <p className="mt-0.5 text-xs text-zinc-700 dark:text-zinc-300">
                {item.text.replace(`${item.label} `, "")}
              </p>
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 space-y-5 overflow-y-auto px-4 py-5 sm:px-6">
      {messages.map((msg) => {
        if (msg.sender === "system") {
          return (
            <div key={msg.id} className="flex justify-center">
              <div className="inline-flex items-center gap-2 rounded-full border border-zinc-200/80 bg-zinc-50 px-3 py-1 font-mono text-[10px] text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
                <Terminal className="h-3 w-3" />
                <span>{msg.content}</span>
                <span className="text-zinc-400">·</span>
                <span>{formatRelativeTime(msg.createdAt)}</span>
              </div>
            </div>
          );
        }

        const isUser = msg.sender === "user";
        const agent = !isUser ? getAgent(msg.agentId) : undefined;

        return (
          <div
            key={msg.id}
            className={cx(
              "flex gap-3",
              isUser ? "justify-end" : "justify-start"
            )}
          >
            {!isUser && (
              <div className="relative mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-zinc-950 text-[11px] font-semibold text-white dark:bg-zinc-100 dark:text-zinc-950">
                {agent?.avatarInitials ?? "PO"}
                <span className="absolute -right-0.5 -bottom-0.5 h-2 w-2 rounded-full border-[1.5px] border-white bg-orange-500 dark:border-zinc-950" />
              </div>
            )}

            <div
              className={cx(
                "min-w-0 max-w-[85%] sm:max-w-[75%]",
                isUser ? "items-end" : "items-start"
              )}
            >
              {/* Meta row */}
              <div
                className={cx(
                  "mb-1 flex flex-wrap items-center gap-1.5 text-[11px]",
                  isUser ? "justify-end" : "justify-start"
                )}
              >
                <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                  {isUser ? "You" : agent?.name ?? "Bullpen Co-Founder"}
                </span>
                {!isUser && agent?.title && (
                  <span className="text-zinc-400">{agent.title}</span>
                )}
                <Badge
                  variant="outline"
                  className="px-1.5 py-0 font-mono text-[9px] uppercase"
                >
                  {msg.channel}
                </Badge>
                {msg.command && (
                  <code className="rounded bg-orange-500/10 px-1.5 py-0 font-mono text-[10px] font-semibold text-orange-700 dark:text-orange-300">
                    {msg.command}
                  </code>
                )}
                <span className="font-mono text-[10px] text-zinc-400 tabular-nums">
                  {formatRelativeTime(msg.createdAt)}
                </span>
              </div>

              {/* Message bubble */}
              <div
                className={cx(
                  "rounded-2xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap",
                  isUser
                    ? "rounded-tr-sm bg-zinc-950 text-white dark:bg-zinc-100 dark:text-zinc-950"
                    : "rounded-tl-sm border border-zinc-200/90 bg-zinc-50/70 text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900/70 dark:text-zinc-100"
                )}
              >
                {msg.content}
              </div>

              {/* Inline proposal / approval card */}
              {msg.proposalCard && (
                <InlineApprovalCard
                  card={msg.proposalCard}
                  busy={busyApprovalId === msg.proposalCard.id}
                  onApprove={onApproveCard}
                  onReject={onRejectCard}
                />
              )}
            </div>
          </div>
        );
      })}

      {sending && (
        <div className="flex items-start gap-3">
          <div className="relative mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-zinc-950 text-[11px] font-semibold text-white dark:bg-zinc-100 dark:text-zinc-950">
            PO
            <span className="absolute -right-0.5 -bottom-0.5 h-2 w-2 animate-pulse rounded-full border-[1.5px] border-white bg-orange-500 dark:border-zinc-950" />
          </div>
          <div className="rounded-2xl rounded-tl-sm border border-zinc-200 bg-zinc-50 px-4 py-3 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-orange-500 [animation-delay:-0.2s]" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-orange-500 [animation-delay:-0.1s]" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-orange-500" />
              <span className="ml-2 font-mono text-[11px] text-zinc-500">
                Drafting response...
              </span>
            </div>
          </div>
        </div>
      )}

      <div ref={bottomRef} />
    </div>
  );
}
