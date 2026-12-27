"use client";

import * as React from "react";
import {
  Code2,
  Megaphone,
  Moon,
  Rocket,
  BarChart3,
  CornerDownLeft,
} from "lucide-react";
import { cx } from "@/components/ui/cx";

export interface SlashCommand {
  command: "/build" | "/ads" | "/nightshift" | "/deploy" | "/report";
  label: string;
  description: string;
  example: string;
  creditHint: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const SLASH_COMMANDS: SlashCommand[] = [
  {
    command: "/build",
    label: "Build feature or page",
    description: "Drafts a landing page, UI update, or code PR for approval.",
    example: "/build Add a pricing comparison section to the homepage",
    creditHint: "2–4 credits",
    icon: Code2,
  },
  {
    command: "/ads",
    label: "Launch or tune ads",
    description: "Creates a Meta Ads proposal with 20% managed fee breakdown.",
    example: "/ads Launch a $50/day retargeting campaign on Meta",
    creditHint: "1 credit + ad spend",
    icon: Megaphone,
  },
  {
    command: "/nightshift",
    label: "Queue Nightshift loop",
    description: "Schedules or immediately triggers an overnight autonomous sweep.",
    example: "/nightshift Run SEO audit and bug sweep tonight",
    creditHint: "1–3 credits",
    icon: Moon,
  },
  {
    command: "/deploy",
    label: "Deploy to production",
    description: "Ships approved site and worker changes after a final yes.",
    example: "/deploy Ship v1.4 pricing page to production",
    creditHint: "1 credit",
    icon: Rocket,
  },
  {
    command: "/report",
    label: "Generate executive report",
    description: "Summarizes revenue, task spend, credits, and open approvals.",
    example: "/report Give me a 7-day revenue and task cost brief",
    creditHint: "Free in chat",
    icon: BarChart3,
  },
];

export interface SlashCommandMenuProps {
  query: string;
  activeIndex: number;
  onSelect: (cmd: SlashCommand) => void;
  onHover: (index: number) => void;
}

export function filterSlashCommands(input: string): SlashCommand[] {
  const trimmed = input.trimStart();
  if (!trimmed.startsWith("/")) return [];
  const token = trimmed.split(/\s+/)[0].toLowerCase();
  if (trimmed.includes(" ")) return [];
  return SLASH_COMMANDS.filter(
    (item) =>
      item.command.toLowerCase().startsWith(token) ||
      item.label.toLowerCase().includes(token.slice(1))
  );
}

export function SlashCommandMenu({
  query,
  activeIndex,
  onSelect,
  onHover,
}: SlashCommandMenuProps) {
  const matches = React.useMemo(() => filterSlashCommands(query), [query]);

  if (matches.length === 0) return null;

  return (
    <div
      role="listbox"
      aria-label="Slash commands"
      className="absolute right-0 bottom-full left-0 z-20 mb-2 overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-xl dark:border-zinc-800 dark:bg-zinc-950"
    >
      <div className="flex items-center justify-between border-b border-zinc-100 px-3 py-2 dark:border-zinc-800/80">
        <span className="font-mono text-[10px] font-semibold tracking-wider text-zinc-500 uppercase">
          Slash Commands
        </span>
        <span className="flex items-center gap-1 font-mono text-[10px] text-zinc-400">
          <CornerDownLeft className="h-3 w-3" /> to insert
        </span>
      </div>
      <ul className="max-h-64 divide-y divide-zinc-100 overflow-y-auto p-1 dark:divide-zinc-900">
        {matches.map((item, idx) => {
          const Icon = item.icon;
          const active = idx === activeIndex;
          return (
            <li key={item.command} role="option" aria-selected={active}>
              <button
                type="button"
                onMouseEnter={() => onHover(idx)}
                onClick={() => onSelect(item)}
                className={cx(
                  "flex w-full items-start gap-3 rounded-lg px-2.5 py-2 text-left transition-colors cursor-pointer",
                  active
                    ? "bg-zinc-100 text-zinc-950 dark:bg-zinc-900 dark:text-zinc-50"
                    : "text-zinc-700 hover:bg-zinc-50 dark:text-zinc-300 dark:hover:bg-zinc-900/60"
                )}
              >
                <span
                  className={cx(
                    "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md border",
                    active
                      ? "border-orange-500/40 bg-orange-500/10 text-orange-600 dark:text-orange-400"
                      : "border-zinc-200 bg-zinc-50 text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400"
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2">
                      <code className="font-mono text-xs font-semibold text-zinc-950 dark:text-zinc-50">
                        {item.command}
                      </code>
                      <span className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                        {item.label}
                      </span>
                    </span>
                    <span className="shrink-0 font-mono text-[10px] text-zinc-400 tabular-nums">
                      {item.creditHint}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                    {item.description}
                  </p>
                </div>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
