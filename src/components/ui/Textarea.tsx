"use client";

import * as React from "react";
import { cx } from "./cx";

export interface TextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  hint?: string;
  error?: string;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  function Textarea({ className, label, hint, error, id, rows = 3, ...props }, ref) {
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
        <textarea
          ref={ref}
          id={inputId}
          rows={rows}
          className={cx(
            "w-full rounded-lg border bg-white px-3 py-2 text-sm text-[#0F0F0E] placeholder:text-slate-400 transition-colors resize-y",
            "focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400",
            "disabled:cursor-not-allowed disabled:opacity-50",
            error
              ? "border-[#F43F5E] focus:border-[#F43F5E] focus:ring-rose-500/15"
              : "border-[#E6E4E0]",
            className
          )}
          aria-invalid={error ? true : undefined}
          {...props}
        />
        {error ? (
          <p className="text-xs text-[#F43F5E]">{error}</p>
        ) : hint ? (
          <p className="text-xs text-[#6F6C66]">{hint}</p>
        ) : null}
      </div>
    );
  }
);
