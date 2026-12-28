"use client";

import * as React from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Check, ChevronDown, Copy, Trash2 } from "lucide-react";
import { money } from "@/lib/money";
import type { ChatArtifact, Prospect, Task } from "@/lib/state";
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

function safeHref(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  try {
    return new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`).href;
  } catch {
    return "";
  }
}

export function ArtifactApplyBar({ artifact }: { artifact: ChatArtifact }) {
  const { state, act } = useApp();
  const [busy, setBusy] = React.useState(false);
  const [done, setDone] = React.useState(false);
  const [copied, setCopied] = React.useState(false);

  if (artifact.type === "page_draft") {
    return (
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded border border-line bg-night/50 px-4 py-3">
        <div className="min-w-0 flex-1">
          <p className="text-xs text-accent">Ready to apply to your website</p>
          <p className="truncate text-sm font-medium">{artifact.draft.headline}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            className="btn btn-accent !px-3.5 !py-1.5 !text-xs"
            disabled={busy || done}
            onClick={async () => {
              setBusy(true);
              if (await act({ type: "applyPageDraft", page: artifact.draft })) setDone(true);
              setBusy(false);
            }}
          >
            {done ? <><Check className="h-3.5 w-3.5" /> Applied to Website</> : busy ? "Applying…" : "Apply to Website"}
          </button>
          <Link className="btn btn-quiet !px-3 !py-1.5 !text-xs" href="/app/website">
            Open Website <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    );
  }

  if (artifact.type === "quote_created") {
    return (
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded border border-line bg-night/50 px-4 py-3">
        <div className="min-w-0 flex-1">
          <p className="text-xs text-accent">Draft quote ready</p>
          <p className="truncate text-sm font-medium">
            {artifact.title || "Untitled quote"} · {money(artifact.total, artifact.currency ?? state.currency)}
          </p>
        </div>
        <Link className="btn btn-accent !px-3.5 !py-1.5 !text-xs" href={`/app/quotes/${artifact.quoteId}`}>
          Open Quote <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    );
  }

  if (artifact.type === "outreach_draft") {
    return (
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded border border-line bg-night/50 px-4 py-3">
        <div className="min-w-0 flex-1">
          <p className="text-xs text-accent">Ready-to-send pitch ({artifact.channel})</p>
          <p className="truncate text-sm text-label">{artifact.subject || artifact.body.slice(0, 120)}</p>
        </div>
        <button
          className="btn btn-accent !px-3.5 !py-1.5 !text-xs"
          onClick={async () => {
            await navigator.clipboard.writeText(artifact.body);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
        >
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />} {copied ? "Copied" : "Copy Pitch"}
        </button>
      </div>
    );
  }

  if (artifact.type === "prospects_found" && artifact.prospects.length > 0) {
    const savedLinks = new Set(state.customers.map((c) => c.link).filter(Boolean));
    const unsaved = artifact.prospects.filter((p) => !savedLinks.has(p.link));
    const toPerson = (p: Prospect) => ({
      name: p.name.slice(0, 120),
      email: p.email.slice(0, 200),
      phone: p.phone.slice(0, 40),
      link: safeHref(p.link),
      need: (p.opener ? `${p.why} — Opener: ${p.opener}` : p.why).slice(0, 400),
    });
    return (
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded border border-line bg-night/50 px-4 py-3">
        <div className="min-w-0 flex-1">
          <p className="text-xs text-accent">{artifact.prospects.length} verified buyers found</p>
          <p className="truncate text-sm text-label">{artifact.prospects.slice(0, 3).map((p) => p.name).join(", ")}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {unsaved.length > 0 && !done ? (
            <button
              className="btn btn-accent !px-3.5 !py-1.5 !text-xs"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                if (await act({ type: "addCustomers", source: "search", people: unsaved.map(toPerson) })) setDone(true);
                setBusy(false);
              }}
            >
              {busy ? "Saving…" : `Save buyers to Customers (${unsaved.length})`}
            </button>
          ) : (
            <span className="inline-flex items-center gap-1 text-xs text-accent"><Check className="h-3.5 w-3.5" /> Saved to Customers</span>
          )}
        </div>
      </div>
    );
  }

  return null;
}

export function TaskCard({ task, startOpen = false, index = 0 }: { task: Task; startOpen?: boolean; index?: number }) {
  const { act } = useApp();
  const [open, setOpen] = React.useState(startOpen);
  const [copied, setCopied] = React.useState(false);
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    if (startOpen) setOpen(true);
  }, [startOpen]);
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

      {task.status === "done" && task.artifact && <ArtifactApplyBar artifact={task.artifact} />}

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
