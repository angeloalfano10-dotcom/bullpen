"use client";

import * as React from "react";
import { Plus, X } from "lucide-react";
import { cx } from "@/components/ui/cx";
import { SUGGESTED_AUDIENCE_TAGS } from "./ads-helpers";

interface AudienceTagInputProps {
  tags: string[];
  onChange: (tags: string[]) => void;
  suggestions?: string[];
  label?: string;
}

export function AudienceTagInput({
  tags,
  onChange,
  suggestions = SUGGESTED_AUDIENCE_TAGS,
  label = "Audience targeting tags",
}: AudienceTagInputProps) {
  const [draft, setDraft] = React.useState("");

  const addTag = (raw: string) => {
    const cleaned = raw.trim().replace(/,+$/, "");
    if (!cleaned) return;
    const exists = tags.some((t) => t.toLowerCase() === cleaned.toLowerCase());
    if (!exists) {
      onChange([...tags, cleaned]);
    }
    setDraft("");
  };

  const removeTag = (tagToRemove: string) => {
    onChange(tags.filter((t) => t !== tagToRemove));
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      addTag(draft);
    } else if (e.key === "Backspace" && !draft && tags.length > 0) {
      removeTag(tags[tags.length - 1]);
    }
  };

  const availableSuggestions = suggestions.filter(
    (s) => !tags.some((t) => t.toLowerCase() === s.toLowerCase())
  );

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
          {label}
        </label>
        <span className="font-mono text-[11px] text-zinc-400 tabular-nums">
          {tags.length} selected
        </span>
      </div>

      <div className="flex min-h-[42px] flex-wrap items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 focus-within:border-zinc-400 focus-within:ring-2 focus-within:ring-zinc-900/15 dark:border-zinc-800 dark:bg-zinc-900 dark:focus-within:border-zinc-600 dark:focus-within:ring-zinc-100/20">
        {tags.map((tag) => (
          <span
            key={tag}
            className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-800 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
          >
            {tag}
            <button
              type="button"
              onClick={() => removeTag(tag)}
              className="rounded text-zinc-400 transition-colors hover:text-zinc-900 dark:hover:text-zinc-50 cursor-pointer"
              aria-label={`Remove ${tag}`}
            >
              <X className="h-3 w-3" />
            </button>
          </span>
        ))}
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={handleKeyDown}
          onBlur={() => {
            if (draft.trim()) addTag(draft);
          }}
          placeholder={tags.length === 0 ? "Add audience tag and press Enter..." : "Add tag..."}
          className="min-w-[140px] flex-1 bg-transparent py-0.5 text-xs text-zinc-950 placeholder:text-zinc-400 focus:outline-none dark:text-zinc-50 dark:placeholder:text-zinc-500"
        />
      </div>

      {availableSuggestions.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pt-0.5">
          {availableSuggestions.slice(0, 8).map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              onClick={() => addTag(suggestion)}
              className={cx(
                "inline-flex items-center gap-1 rounded-full border border-dashed border-zinc-300 bg-zinc-50 px-2 py-0.5 text-[11px] font-medium text-zinc-600 transition-colors hover:border-zinc-400 hover:bg-zinc-100 hover:text-zinc-950 cursor-pointer",
                "dark:border-zinc-700 dark:bg-zinc-900/60 dark:text-zinc-400 dark:hover:border-zinc-600 dark:hover:text-zinc-100"
              )}
            >
              <Plus className="h-2.5 w-2.5" />
              {suggestion}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
