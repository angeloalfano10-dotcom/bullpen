"use client";

import * as React from "react";
import { cx } from "./cx";

export interface ToggleProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  description?: string;
  disabled?: boolean;
  size?: "sm" | "md";
  className?: string;
}

export function Toggle({
  checked,
  onChange,
  label,
  description,
  disabled = false,
  size = "md",
  className,
}: ToggleProps) {
  const id = React.useId();

  return (
    <div className={cx("flex items-center justify-between gap-3", className)}>
      {(label || description) && (
        <label
          htmlFor={id}
          className={cx(
            "flex flex-col gap-0.5 select-none",
            disabled ? "opacity-50" : "cursor-pointer"
          )}
        >
          {label && (
            <span className="text-sm font-medium text-[#0F0F0E]">
              {label}
            </span>
          )}
          {description && (
            <span className="text-xs text-[#6F6C66]">
              {description}
            </span>
          )}
        </label>
      )}
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cx(
          "relative inline-flex shrink-0 items-center rounded-full border transition-colors duration-150 cursor-pointer",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/15 focus-visible:ring-offset-1",
          "disabled:cursor-not-allowed disabled:opacity-50",
          size === "sm" ? "h-5 w-9" : "h-6 w-11",
          checked
            ? "border-[#2F6B4F] bg-[#2F6B4F]"
            : "border-slate-300 bg-slate-200"
        )}
      >
        <span
          className={cx(
            "inline-block rounded-full bg-white shadow-xs transition-transform duration-150",
            size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4",
            checked
              ? size === "sm"
                ? "translate-x-[18px]"
                : "translate-x-[22px]"
              : "translate-x-0.5"
          )}
        />
      </button>
    </div>
  );
}
