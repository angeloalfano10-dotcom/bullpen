"use client";

import * as React from "react";
import { ArrowUp, Loader2 } from "lucide-react";

export interface CommandBarProps {
  inputRef?: React.RefObject<HTMLInputElement | null>;
  submitting?: boolean;
  onSubmit: (message: string) => Promise<void> | void;
}

const QUICK_SUGGESTIONS = [
  "Find 10 new local leads this week",
  "Update my homepage headline",
  "Draft a follow-up to warm inquiries",
];

export function CommandBar({
  inputRef,
  submitting = false,
  onSubmit,
}: CommandBarProps) {
  const [value, setValue] = React.useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = value.trim();
    if (!text || submitting) return;
    await onSubmit(text);
    setValue("");
  };

  return (
    <section
      aria-label="Ask your team"
      className="surface-card rounded-2xl p-3.5 transition-shadow focus-within:border-slate-300 focus-within:ring-2 focus-within:ring-slate-900/5"
    >
      <form onSubmit={handleSubmit} className="flex items-center gap-2">
        <input
          ref={inputRef}
          type="text"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          disabled={submitting}
          placeholder="Ask your team anything..."
          className="h-10 flex-1 bg-transparent px-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
        />
        <button
          type="submit"
          disabled={!value.trim() || submitting}
          aria-label="Send to your team"
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 text-xs font-medium text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
        >
          {submitting ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <ArrowUp className="h-3.5 w-3.5" />
          )}
          <span>Ask</span>
        </button>
      </form>

      <div className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-[#F0EEEA] pt-2">
        <span className="px-1 text-[11px] text-slate-400">Try:</span>
        {QUICK_SUGGESTIONS.map((suggestion) => (
          <button
            key={suggestion}
            type="button"
            disabled={submitting}
            onClick={() => {
              setValue(suggestion);
              inputRef?.current?.focus();
            }}
            className="rounded-full border border-[#E6E4E0] bg-[#FAFAF9] px-2.5 py-1 text-[11px] text-slate-600 transition-colors hover:border-slate-300 hover:text-slate-900 cursor-pointer"
          >
            {suggestion}
          </button>
        ))}
      </div>
    </section>
  );
}
