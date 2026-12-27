"use client";

import * as React from "react";
import { cx } from "./cx";

export interface TabItem {
  value: string;
  label: string;
  count?: number;
  icon?: React.ReactNode;
  disabled?: boolean;
}

export interface TabsProps {
  items: TabItem[];
  value: string;
  onChange: (value: string) => void;
  variant?: "pill" | "underline";
  className?: string;
}

export function Tabs({
  items,
  value,
  onChange,
  variant = "pill",
  className,
}: TabsProps) {
  if (variant === "underline") {
    return (
      <div
        role="tablist"
        className={cx(
          "flex items-center gap-1 overflow-x-auto border-b border-[#E6E4E0]",
          className
        )}
      >
        {items.map((item) => {
          const active = item.value === value;
          return (
            <button
              key={item.value}
              type="button"
              role="tab"
              aria-selected={active}
              disabled={item.disabled}
              onClick={() => onChange(item.value)}
              className={cx(
                "relative inline-flex items-center gap-1.5 px-3 py-2.5 text-sm font-medium whitespace-nowrap transition-colors cursor-pointer",
                "disabled:pointer-events-none disabled:opacity-40",
                active
                  ? "text-[#0F0F0E]"
                  : "text-[#6F6C66] hover:text-[#0F0F0E]"
              )}
            >
              {item.icon && <span className="shrink-0">{item.icon}</span>}
              {item.label}
              {typeof item.count === "number" && (
                <span
                  className={cx(
                    "ml-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums",
                    active
                      ? "bg-[#0F0F0E] text-white"
                      : "bg-slate-100 text-[#6F6C66]"
                  )}
                >
                  {item.count}
                </span>
              )}
              {active && (
                <span className="absolute right-0 bottom-0 left-0 h-0.5 rounded-full bg-[#0F0F0E]" />
              )}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div
      role="tablist"
      className={cx(
        "inline-flex items-center gap-1 overflow-x-auto rounded-lg border border-[#E6E4E0] bg-slate-100/70 p-1",
        className
      )}
    >
      {items.map((item) => {
        const active = item.value === value;
        return (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={active}
            disabled={item.disabled}
            onClick={() => onChange(item.value)}
            className={cx(
              "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-all cursor-pointer",
              "disabled:pointer-events-none disabled:opacity-40",
              active
                ? "bg-white text-[#0F0F0E] shadow-xs"
                : "text-[#6F6C66] hover:text-[#0F0F0E]"
            )}
          >
            {item.icon && <span className="shrink-0">{item.icon}</span>}
            {item.label}
            {typeof item.count === "number" && (
              <span
                className={cx(
                  "rounded-full px-1.5 py-0 text-[10px] font-semibold tabular-nums",
                  active
                    ? "bg-slate-100 text-[#0F0F0E]"
                    : "bg-slate-200/70 text-[#6F6C66]"
                )}
              >
                {item.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
