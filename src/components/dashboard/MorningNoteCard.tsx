"use client";

import * as React from "react";
import { formatRelativeTime } from "@/lib/utils";
import { Avatar } from "@/components/team/Avatar";
import type { MorningNote } from "@/types/polsia";

export interface MorningNoteCardProps {
  note: MorningNote | null;
  companyName?: string;
}

export function MorningNoteCard({ note, companyName }: MorningNoteCardProps) {
  const authorName = note?.authorName || "Elena";
  const headline =
    note?.headline ||
    `Good morning — ${companyName || "your business"} is running smoothly.`;
  const body =
    note?.body ||
    "Your team checked your website, followed up on warm leads, and queued a few quick decisions for you below.";

  return (
    <section
      aria-label="Morning note from Elena"
      className="surface-card rounded-2xl p-5"
    >
      <div className="flex items-start gap-3.5">
        <Avatar name={authorName} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-900">
                {authorName}
              </span>
              <span className="text-xs text-slate-400">·</span>
              <span className="text-xs text-slate-500">Morning note</span>
            </div>
            {note?.updatedAt && (
              <span className="text-[11px] text-slate-400 tabular-nums">
                {formatRelativeTime(note.updatedAt)}
              </span>
            )}
          </div>
          <p className="mt-1.5 text-[15px] font-medium leading-snug text-slate-900">
            {headline}
          </p>
          <p className="mt-1 text-sm leading-relaxed text-slate-600">{body}</p>
        </div>
      </div>
    </section>
  );
}
