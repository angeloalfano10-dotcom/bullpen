import * as React from "react";
import { cx } from "./cx";

export type BadgeVariant =
  | "default"
  | "neutral"
  | "live"
  | "success"
  | "verified"
  | "warning"
  | "needs_you"
  | "danger"
  | "refunded"
  | "info"
  | "outline";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  dot?: boolean;
  pulse?: boolean;
  size?: "sm" | "md";
}

const variantStyles: Record<BadgeVariant, string> = {
  default: "bg-[#0F0F0E] text-white border-[#0F0F0E]",
  neutral: "bg-slate-100 text-slate-700 border-[#E6E4E0]",
  live: "bg-amber-50 text-amber-800 border-amber-200/90",
  success: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
  verified: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
  warning: "bg-amber-50 text-amber-800 border-amber-200/80",
  needs_you: "bg-amber-50 text-amber-800 border-amber-200/80",
  danger: "bg-rose-50 text-rose-700 border-rose-200/80",
  refunded: "bg-rose-50 text-rose-700 border-rose-200/80",
  info: "bg-sky-50 text-sky-700 border-sky-200/80",
  outline: "bg-white text-slate-700 border-[#E6E4E0]",
};

const dotColors: Record<BadgeVariant, string> = {
  default: "bg-white",
  neutral: "bg-slate-400",
  live: "bg-[#8A6217]",
  success: "bg-[#2F6B4F]",
  verified: "bg-[#2F6B4F]",
  warning: "bg-[#8A6217]",
  needs_you: "bg-[#8A6217]",
  danger: "bg-[#F43F5E]",
  refunded: "bg-[#F43F5E]",
  info: "bg-sky-500",
  outline: "bg-slate-400",
};

export function Badge({
  className,
  variant = "neutral",
  dot = false,
  pulse = false,
  size = "sm",
  children,
  ...props
}: BadgeProps) {
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1.5 rounded-full border font-medium whitespace-nowrap tabular-nums",
        size === "sm" ? "px-2 py-0.5 text-[11px] leading-4" : "px-2.5 py-1 text-xs leading-4",
        variantStyles[variant],
        className
      )}
      {...props}
    >
      {dot && (
        <span
          className={cx(
            "h-1.5 w-1.5 shrink-0 rounded-full",
            dotColors[variant],
            (pulse || variant === "live") && "animate-pulse"
          )}
          aria-hidden="true"
        />
      )}
      {children}
    </span>
  );
}
