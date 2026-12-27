"use client";

import * as React from "react";
import { Clock, ShieldCheck, Save, RotateCcw } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui";
import { cx } from "@/components/ui/cx";
import type { AutonomyLevel, NightshiftCadence } from "@/types/polsia";
import {
  AUTONOMY_OPTIONS,
  CADENCE_OPTIONS,
  TIME_OPTIONS,
  TIMEZONE_OPTIONS,
  computeWindowHours,
} from "./nightshiftMeta";

export interface ScheduleDraft {
  cadence: NightshiftCadence;
  windowStart: string;
  windowEnd: string;
  timezone: string;
  autonomyLevel: AutonomyLevel;
}

export interface ScheduleConfiguratorProps {
  value: ScheduleDraft;
  enabledCount: number;
  totalCount: number;
  saving?: boolean;
  onSave: (draft: ScheduleDraft) => Promise<void> | void;
}

export function ScheduleConfigurator({
  value,
  enabledCount,
  totalCount,
  saving = false,
  onSave,
}: ScheduleConfiguratorProps) {
  const [draft, setDraft] = React.useState<ScheduleDraft>(value);

  React.useEffect(() => {
    setDraft(value);
  }, [
    value.cadence,
    value.windowStart,
    value.windowEnd,
    value.timezone,
    value.autonomyLevel,
  ]);

  const isDirty =
    draft.cadence !== value.cadence ||
    draft.windowStart !== value.windowStart ||
    draft.windowEnd !== value.windowEnd ||
    draft.timezone !== value.timezone ||
    draft.autonomyLevel !== value.autonomyLevel;

  const durationHours = computeWindowHours(draft.windowStart, draft.windowEnd);
  const startHour = Number.parseInt(draft.windowStart.split(":")[0] ?? "1", 10);
  const endHour = Number.parseInt(draft.windowEnd.split(":")[0] ?? "5", 10);

  const isHourInWindow = (hour: number) => {
    if (startHour === endHour) return true;
    if (startHour < endHour) return hour >= startHour && hour < endHour;
    return hour >= startHour || hour < endHour;
  };

  return (
    <Card>
      <CardHeader className="flex-row items-start justify-between gap-4 border-b border-zinc-100 pb-4 dark:border-zinc-800/80">
        <div>
          <div className="flex items-center gap-2">
            <CardTitle>Overnight Schedule</CardTitle>
            <Badge variant={enabledCount > 0 ? "success" : "neutral"} dot>
              {enabledCount}/{totalCount} armed
            </Badge>
          </div>
          <CardDescription className="mt-1">
            Configure when your agents run unattended maintenance loops and how
            much authority they have while you sleep.
          </CardDescription>
        </div>
        <div className="hidden items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 font-mono text-xs text-zinc-700 tabular-nums sm:flex dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
          <Clock className="h-3.5 w-3.5 text-orange-500" />
          <span>
            {draft.windowStart}–{draft.windowEnd}
          </span>
          <span className="text-zinc-400">({durationHours}h)</span>
        </div>
      </CardHeader>

      <CardContent className="space-y-5 pt-5">
        {/* Cadence selector */}
        <div>
          <label className="mb-2 block text-xs font-semibold tracking-wide text-zinc-500 uppercase dark:text-zinc-400">
            Cadence
          </label>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {CADENCE_OPTIONS.map((option) => {
              const selected = draft.cadence === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() =>
                    setDraft((prev) => ({ ...prev, cadence: option.value }))
                  }
                  className={cx(
                    "flex flex-col items-start rounded-lg border px-3 py-2.5 text-left transition-colors cursor-pointer",
                    selected
                      ? "border-zinc-950 bg-zinc-950 text-white dark:border-zinc-50 dark:bg-zinc-50 dark:text-zinc-950"
                      : "border-zinc-200 bg-white text-zinc-900 hover:border-zinc-300 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100 dark:hover:border-zinc-700"
                  )}
                >
                  <span className="text-xs font-semibold">{option.label}</span>
                  <span
                    className={cx(
                      "mt-0.5 text-[11px] leading-snug",
                      selected
                        ? "text-zinc-300 dark:text-zinc-600"
                        : "text-zinc-500 dark:text-zinc-400"
                    )}
                  >
                    {option.description}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Time window & timezone */}
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label
              htmlFor="ns-window-start"
              className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
            >
              Window start
            </label>
            <select
              id="ns-window-start"
              value={draft.windowStart}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, windowStart: e.target.value }))
              }
              className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 font-mono text-xs text-zinc-950 tabular-nums focus:border-zinc-900 focus:outline-none focus:ring-2 focus:ring-zinc-900/10 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
            >
              {TIME_OPTIONS.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="ns-window-end"
              className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
            >
              Window end
            </label>
            <select
              id="ns-window-end"
              value={draft.windowEnd}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, windowEnd: e.target.value }))
              }
              className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 font-mono text-xs text-zinc-950 tabular-nums focus:border-zinc-900 focus:outline-none focus:ring-2 focus:ring-zinc-900/10 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
            >
              {TIME_OPTIONS.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="ns-timezone"
              className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
            >
              Timezone
            </label>
            <select
              id="ns-timezone"
              value={draft.timezone}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, timezone: e.target.value }))
              }
              className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-xs text-zinc-950 focus:border-zinc-900 focus:outline-none focus:ring-2 focus:ring-zinc-900/10 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
            >
              {TIMEZONE_OPTIONS.map((tz) => (
                <option key={tz} value={tz}>
                  {tz}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* 24h visual timeline bar */}
        <div>
          <div className="mb-1.5 flex items-center justify-between text-[11px] text-zinc-500 dark:text-zinc-400">
            <span>24h execution window preview</span>
            <span className="font-mono tabular-nums">
              {durationHours}h window · {draft.timezone}
            </span>
          </div>
          <div
            className="grid grid-cols-24 gap-0.5 rounded-lg border border-zinc-200/80 bg-zinc-50 p-1.5 dark:border-zinc-800 dark:bg-zinc-900/70"
            aria-hidden="true"
          >
            {Array.from({ length: 24 }, (_, hour) => {
              const active = isHourInWindow(hour);
              return (
                <div
                  key={hour}
                  title={`${String(hour).padStart(2, "0")}:00`}
                  className={cx(
                    "h-5 rounded-[3px] transition-colors",
                    active
                      ? "bg-orange-500/85 dark:bg-orange-500"
                      : "bg-zinc-200/80 dark:bg-zinc-800"
                  )}
                />
              );
            })}
          </div>
          <div className="mt-1 flex justify-between font-mono text-[10px] text-zinc-400 tabular-nums">
            <span>00:00</span>
            <span>06:00</span>
            <span>12:00</span>
            <span>18:00</span>
            <span>23:00</span>
          </div>
        </div>

        {/* Autonomy level */}
        <div>
          <div className="mb-2 flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-zinc-500" />
            <span className="text-xs font-semibold tracking-wide text-zinc-500 uppercase dark:text-zinc-400">
              Autonomy level
            </span>
          </div>
          <div className="grid gap-2 sm:grid-cols-3">
            {AUTONOMY_OPTIONS.map((option) => {
              const selected = draft.autonomyLevel === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() =>
                    setDraft((prev) => ({
                      ...prev,
                      autonomyLevel: option.value,
                    }))
                  }
                  className={cx(
                    "flex flex-col items-start rounded-lg border px-3 py-2.5 text-left transition-colors cursor-pointer",
                    selected
                      ? "border-orange-500/70 bg-orange-50/70 text-zinc-950 dark:border-orange-500/60 dark:bg-orange-500/10 dark:text-zinc-50"
                      : "border-zinc-200 bg-white text-zinc-800 hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200 dark:hover:border-zinc-700"
                  )}
                >
                  <div className="flex w-full items-center justify-between">
                    <span className="text-xs font-semibold">{option.label}</span>
                    <span
                      className={cx(
                        "h-2 w-2 rounded-full",
                        selected
                          ? "bg-orange-500"
                          : "bg-zinc-200 dark:bg-zinc-700"
                      )}
                    />
                  </div>
                  <span className="mt-1 text-[11px] leading-snug text-zinc-500 dark:text-zinc-400">
                    {option.description}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </CardContent>

      <CardFooter className="bg-zinc-50/60 dark:bg-zinc-900/40">
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          {isDirty
            ? "Unsaved schedule changes will apply to all active loops."
            : "All recurring loops inherit this default window."}
        </p>
        <div className="flex items-center gap-2">
          {isDirty && (
            <Button
              variant="ghost"
              size="sm"
              leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
              onClick={() => setDraft(value)}
              disabled={saving}
            >
              Reset
            </Button>
          )}
          <Button
            variant="primary"
            size="sm"
            loading={saving}
            disabled={!isDirty || saving}
            leftIcon={<Save className="h-3.5 w-3.5" />}
            onClick={() => onSave(draft)}
          >
            Save schedule
          </Button>
        </div>
      </CardFooter>
    </Card>
  );
}
