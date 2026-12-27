"use client";

import * as React from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Check, ChevronDown, Copy, Trash2 } from "lucide-react";
import type { Task } from "@/lib/state";
import { agent } from "@/lib/team";
import { useApp } from "./app";
import { enter } from "./fx";
import { Loader } from "./lottie";
import { Markdown } from "./Markdown";

const HANDOFF: Record<Task["agent"], { href: string; label: string }> = {
  sam: { href: "/app/website", label: "Use on your page" },
  marcus: { href: "/app/customers?find=1", label: "Find these customers" },
  elena: { href: "/app/quotes/new", label: "Turn into a quote" },
  maya: { href: "/app/customers", label: "Use with a customer" },
};

export function TaskCard({ task, startOpen = false, index = 0 }: { task: Task; startOpen?: boolean; index?: number }) {
  const { act } = useApp();
  const [open, setOpen] = React.useState(startOpen);
  const [copied, setCopied] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const who = agent(task.agent).name;
  const handoff = HANDOFF[task.agent];
  const run = async (type: string) => {
    setBusy(true);
    await act({ type, id: task.id });
    setBusy(false);
  };

  return (
    <motion.article id={task.id} {...enter(index)} className={`card w-full p-5 ${task.status === "running" ? "halo" : ""}`}>
      <div className="flex items-start justify-between gap-3">
        {task.status === "running" && <Loader size={40} />}
        <div className="min-w-0 flex-1">
          <h3 className="text-xl leading-snug">{task.title}</h3>
          <p className={`mt-1 text-sm ${task.status === "running" ? "busy" : "text-muted"}`}>
            {{ proposed: `${who} can write this`, queued: `${who} is queued…`, running: `${who} is writing…`, done: `By ${who}`, failed: task.error }[task.status]}
          </p>
        </div>
        {task.status === "done" && (
          <button className="btn btn-quiet shrink-0" aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? "Close" : "Read"} <ChevronDown className={`h-4 w-4 transition-transform duration-300 ${open ? "rotate-180" : ""}`} />
          </button>
        )}
      </div>

      {(task.status === "proposed" || task.status === "failed") && (
        <div className="mt-4 flex gap-2">
          <button className="btn" disabled={busy} onClick={() => run("startTask")}>{task.status === "failed" ? "Try again" : "Start"}</button>
          <button className="btn btn-quiet" disabled={busy} onClick={() => run("deleteTask")}>Dismiss</button>
        </div>
      )}

      <AnimatePresence initial={false}>
        {open && task.result && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }} className="overflow-hidden">
            <div className="mt-4 border-t border-line pt-4 text-[0.95rem] leading-relaxed">
              <Markdown text={task.result} />
              <div className="mt-5 flex flex-wrap items-center gap-2">
                <button className="btn" onClick={async () => { await navigator.clipboard.writeText(task.result!); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>
                  {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {copied ? "Copied" : "Copy"}
                </button>
                <Link className="btn btn-quiet" href={handoff.href}>
                  {handoff.label} <ArrowRight className="h-4 w-4" />
                </Link>
                <button className="btn btn-quiet sm:ml-auto" disabled={busy} onClick={() => confirm("Delete this work?") && run("deleteTask")}>
                  <Trash2 className="h-4 w-4" /> Delete
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.article>
  );
}
