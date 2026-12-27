"use client";

import * as React from "react";
import { Check, ChevronDown, Copy, Trash2 } from "lucide-react";
import type { Task } from "@/lib/state";
import { agent } from "@/lib/team";
import { useApp } from "./app";
import { Markdown } from "./Markdown";

export function TaskCard({ task, startOpen = false }: { task: Task; startOpen?: boolean }) {
  const { act } = useApp();
  const [open, setOpen] = React.useState(startOpen);
  const [copied, setCopied] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const who = agent(task.agent).name;
  const run = async (type: string) => {
    setBusy(true);
    await act({ type, id: task.id });
    setBusy(false);
  };

  return (
    <article id={task.id} className="card rise w-full p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-lg leading-snug">{task.title}</h3>
          <p className={`mt-0.5 text-sm ${task.status === "running" ? "busy" : "text-muted"}`}>
            {{ proposed: `${who} can write this`, running: `${who} is writing…`, done: `By ${who}`, failed: task.error }[task.status]}
          </p>
        </div>
        {task.status === "done" && (
          <button className="btn btn-quiet shrink-0" aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? "Close" : "Read"} <ChevronDown className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} />
          </button>
        )}
      </div>

      {(task.status === "proposed" || task.status === "failed") && (
        <div className="mt-3 flex gap-2">
          <button className="btn" disabled={busy} onClick={() => run("startTask")}>{task.status === "failed" ? "Try again" : "Start"}</button>
          <button className="btn btn-quiet" disabled={busy} onClick={() => run("deleteTask")}>Dismiss</button>
        </div>
      )}

      {open && task.result && (
        <div className="rise mt-4 border-t border-line pt-4 text-[0.95rem] leading-relaxed">
          <Markdown text={task.result} />
          <div className="mt-4 flex gap-2">
            <button className="btn btn-quiet" onClick={async () => { await navigator.clipboard.writeText(task.result!); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {copied ? "Copied" : "Copy"}
            </button>
            <button className="btn btn-quiet" disabled={busy} onClick={() => confirm("Delete this work?") && run("deleteTask")}>
              <Trash2 className="h-4 w-4" /> Delete
            </button>
          </div>
        </div>
      )}
    </article>
  );
}
