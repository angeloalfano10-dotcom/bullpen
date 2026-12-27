"use client";

import * as React from "react";
import {
  Globe,
  Smartphone,
  MessageCircle,
  Send,
  Layers,
  Sparkles,
} from "lucide-react";
import { Toggle } from "@/components/ui";
import { cx } from "@/components/ui/cx";
import type { Agent, ChannelConnection, ChannelType } from "@/types/polsia";

export type ChannelFilter = "all" | "web" | "sms" | "whatsapp" | "telegram";

export interface ChannelMeta {
  id: Exclude<ChannelFilter, "all">;
  label: string;
  subtitle: string;
  defaultHandle: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const CHAT_CHANNELS: ChannelMeta[] = [
  {
    id: "web",
    label: "Web",
    subtitle: "Workspace thread",
    defaultHandle: "polsia.app/chat",
    icon: Globe,
  },
  {
    id: "sms",
    label: "SMS",
    subtitle: "Two-way text sync",
    defaultHandle: "+1 (415) 555-0192",
    icon: Smartphone,
  },
  {
    id: "whatsapp",
    label: "WhatsApp",
    subtitle: "Instant approvals",
    defaultHandle: "+1 (415) 555-0192",
    icon: MessageCircle,
  },
  {
    id: "telegram",
    label: "Telegram",
    subtitle: "Bot mirror & alerts",
    defaultHandle: "@polsia_cofounder_bot",
    icon: Send,
  },
];

export interface ChannelSidebarProps {
  selectedChannel: ChannelFilter;
  onSelectChannel: (channel: ChannelFilter) => void;
  connections: ChannelConnection[];
  onToggleSync: (channel: ChannelType, enabled: boolean) => void;
  messageCounts: Record<string, number>;
  cofounder?: Agent;
  pendingCardsCount: number;
}

export function ChannelSidebar({
  selectedChannel,
  onSelectChannel,
  connections,
  onToggleSync,
  messageCounts,
  cofounder,
  pendingCardsCount,
}: ChannelSidebarProps) {
  const getConnection = (id: ChannelType) =>
    connections.find((c) => c.channel === id);

  const totalMessages = Object.values(messageCounts).reduce((a, b) => a + b, 0);

  return (
    <aside className="flex w-full shrink-0 flex-col border-b border-zinc-200/90 bg-zinc-50/70 lg:w-72 lg:border-r lg:border-b-0 dark:border-zinc-800 dark:bg-zinc-950/60">
      <div className="border-b border-zinc-200/80 px-4 py-3.5 dark:border-zinc-800/80">
        <p className="font-mono text-[10px] font-semibold tracking-wider text-zinc-500 uppercase">
          Omnichannel Sync
        </p>
        <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
          Approve cards from any synced thread.
        </p>
      </div>

      {/* Unified stream option */}
      <div className="p-2.5">
        <button
          type="button"
          onClick={() => onSelectChannel("all")}
          className={cx(
            "flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors cursor-pointer",
            selectedChannel === "all"
              ? "bg-white text-zinc-950 shadow-xs ring-1 ring-zinc-200/90 dark:bg-zinc-900 dark:text-zinc-50 dark:ring-zinc-800"
              : "text-zinc-600 hover:bg-zinc-200/50 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-900/60"
          )}
        >
          <span className="flex items-center gap-2">
            <Layers className="h-3.5 w-3.5" />
            All channels
          </span>
          <span className="font-mono text-[10px] text-zinc-400 tabular-nums">
            {totalMessages}
          </span>
        </button>
      </div>

      {/* Individual channels with sync toggles */}
      <div className="flex-1 space-y-1.5 overflow-y-auto px-2.5 pb-3">
        {CHAT_CHANNELS.map((ch) => {
          const Icon = ch.icon;
          const conn = getConnection(ch.id);
          const enabled = conn ? conn.enabled : ch.id === "web";
          const active = selectedChannel === ch.id;
          const count = messageCounts[ch.id] ?? 0;

          return (
            <div
              key={ch.id}
              className={cx(
                "rounded-xl border p-3 transition-colors",
                active
                  ? "border-zinc-300 bg-white shadow-xs dark:border-zinc-700 dark:bg-zinc-900"
                  : "border-zinc-200/70 bg-white/60 hover:bg-white dark:border-zinc-800/80 dark:bg-zinc-950 dark:hover:bg-zinc-900/60"
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onSelectChannel(ch.id)}
                  className="flex min-w-0 flex-1 items-start gap-2.5 text-left cursor-pointer"
                >
                  <span
                    className={cx(
                      "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border",
                      active
                        ? "border-zinc-950 bg-zinc-950 text-white dark:border-zinc-50 dark:bg-zinc-50 dark:text-zinc-950"
                        : "border-zinc-200 bg-zinc-50 text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-xs font-semibold text-zinc-950 dark:text-zinc-50">
                        {ch.label}
                      </span>
                      <span
                        className={cx(
                          "h-1.5 w-1.5 shrink-0 rounded-full",
                          enabled
                            ? "bg-orange-500"
                            : "bg-zinc-300 dark:bg-zinc-700"
                        )}
                        title={enabled ? "Synced" : "Paused"}
                      />
                    </div>
                    <p className="truncate font-mono text-[10px] text-zinc-500 dark:text-zinc-400">
                      {conn?.handle || ch.defaultHandle}
                    </p>
                  </div>
                </button>

                <Toggle
                  size="sm"
                  checked={enabled}
                  onChange={(val) => onToggleSync(ch.id, val)}
                  disabled={ch.id === "web"}
                />
              </div>

              <div className="mt-2.5 flex items-center justify-between border-t border-zinc-100 pt-2 font-mono text-[10px] text-zinc-500 dark:border-zinc-800/80">
                <span>{enabled ? "Sync active" : "Sync paused"}</span>
                <span className="tabular-nums">
                  {count} {count === 1 ? "msg" : "msgs"}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Co-Founder status footer */}
      <div className="border-t border-zinc-200/80 p-3 dark:border-zinc-800/80">
        <div className="rounded-xl border border-zinc-200/90 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900/70">
          <div className="flex items-center gap-2.5">
            <div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-zinc-950 text-xs font-semibold text-white dark:bg-zinc-50 dark:text-zinc-950">
              {cofounder?.avatarInitials ?? <Sparkles className="h-3.5 w-3.5" />}
              <span className="absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-orange-500 dark:border-zinc-900" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-zinc-950 dark:text-zinc-50">
                {cofounder?.name ?? "Bullpen Co-Founder"}
              </p>
              <p className="truncate font-mono text-[10px] text-zinc-500 dark:text-zinc-400">
                {cofounder?.status === "working" ? "Executing task" : "Online · Ready"}
              </p>
            </div>
          </div>
          {pendingCardsCount > 0 && (
            <div className="mt-2.5 flex items-center justify-between rounded-lg border border-orange-200/80 bg-orange-50/70 px-2.5 py-1.5 font-mono text-[10px] text-orange-700 dark:border-orange-900/60 dark:bg-orange-950/30 dark:text-orange-300">
              <span>Inline approvals</span>
              <span className="font-semibold tabular-nums">
                {pendingCardsCount} pending
              </span>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
