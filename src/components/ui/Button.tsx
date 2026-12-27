"use client";

import * as React from "react";
import { Loader2 } from "lucide-react";
import { cx } from "./cx";

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "ghost"
  | "danger"
  | "success"
  | "live"
  | "outline";

export type ButtonSize = "xs" | "sm" | "md" | "lg" | "icon";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

const variantStyles: Record<ButtonVariant, string> = {
  primary:
    "bg-[#0F0F0E] text-white hover:bg-slate-800 active:bg-slate-900 border border-[#0F0F0E] shadow-[0_1px_2px_rgba(15,23,42,0.14),inset_0_1px_0_rgba(255,255,255,0.14)]",
  secondary:
    "bg-slate-100/90 text-[#0F0F0E] hover:bg-slate-200/80 border border-[#E6E4E0]",
  outline:
    "bg-white text-[#0F0F0E] hover:bg-[#F7F6F4] border border-[#E6E4E0] hover:border-slate-300 shadow-[0_1px_2px_rgba(15,23,42,0.03)]",
  ghost:
    "bg-transparent text-[#6F6C66] hover:text-[#0F0F0E] hover:bg-slate-100/80 border border-transparent",
  danger:
    "bg-[#F43F5E] text-white hover:bg-rose-600 border border-[#F43F5E] shadow-[0_1px_2px_rgba(244,63,94,0.2)]",
  success:
    "bg-[#2F6B4F] text-white hover:bg-emerald-600 border border-[#2F6B4F] shadow-[0_1px_2px_rgba(16,185,129,0.2)]",
  live:
    "bg-[#8A6217] text-white hover:bg-amber-600 border border-[#8A6217] shadow-[0_1px_2px_rgba(245,158,11,0.2)]",
};

const sizeStyles: Record<ButtonSize, string> = {
  xs: "h-7 px-2.5 text-xs gap-1.5 rounded-md",
  sm: "h-8 px-3 text-xs gap-1.5 rounded-lg",
  md: "h-9 px-3.5 text-sm gap-2 rounded-lg",
  lg: "h-11 px-5 text-sm gap-2 rounded-xl",
  icon: "h-9 w-9 rounded-lg justify-center",
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  function Button(
    {
      className,
      variant = "primary",
      size = "md",
      loading = false,
      disabled,
      leftIcon,
      rightIcon,
      children,
      type = "button",
      ...props
    },
    ref
  ) {
    const isDisabled = disabled || loading;
    return (
      <button
        ref={ref}
        type={type}
        disabled={isDisabled}
        className={cx(
          "inline-flex items-center justify-center font-medium whitespace-nowrap transition-all duration-150 select-none cursor-pointer active:scale-[0.99]",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/15 focus-visible:ring-offset-1",
          "disabled:pointer-events-none disabled:opacity-50",
          variantStyles[variant],
          sizeStyles[size],
          className
        )}
        {...props}
      >
        {loading ? (
          <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" aria-hidden="true" />
        ) : (
          leftIcon && <span className="shrink-0">{leftIcon}</span>
        )}
        {children}
        {!loading && rightIcon && <span className="shrink-0">{rightIcon}</span>}
      </button>
    );
  }
);
