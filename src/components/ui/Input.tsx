"use client";

import * as React from "react";
import { cx } from "./cx";

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: string;
  error?: string;
  leftIcon?: React.ReactNode;
  rightElement?: React.ReactNode;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  function Input(
    { className, label, hint, error, leftIcon, rightElement, id, ...props },
    ref
  ) {
    const generatedId = React.useId();
    const inputId = id ?? generatedId;

    return (
      <div className="flex w-full flex-col gap-1.5">
        {label && (
          <label
            htmlFor={inputId}
            className="text-xs font-medium text-[#0F0F0E]"
          >
            {label}
          </label>
        )}
        <div className="relative flex items-center">
          {leftIcon && (
            <span className="pointer-events-none absolute left-3 text-[#6F6C66]">
              {leftIcon}
            </span>
          )}
          <input
            ref={ref}
            id={inputId}
            className={cx(
              "h-9 w-full rounded-lg border bg-white px-3 text-sm text-[#0F0F0E] placeholder:text-slate-400 transition-colors",
              "focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400",
              "disabled:cursor-not-allowed disabled:opacity-50",
              error
                ? "border-[#F43F5E] focus:border-[#F43F5E] focus:ring-rose-500/15"
                : "border-[#E6E4E0]",
              leftIcon ? "pl-9" : "",
              rightElement ? "pr-10" : "",
              className
            )}
            aria-invalid={error ? true : undefined}
            {...props}
          />
          {rightElement && (
            <span className="absolute right-2 flex items-center">
              {rightElement}
            </span>
          )}
        </div>
        {error ? (
          <p className="text-xs text-[#F43F5E]">{error}</p>
        ) : hint ? (
          <p className="text-xs text-[#6F6C66]">{hint}</p>
        ) : null}
      </div>
    );
  }
);
