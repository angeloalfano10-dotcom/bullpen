"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { useApp } from "@/components/app";
import { TaskCard } from "@/components/task-card";
import type { AgentId, Task } from "@/lib/state";
import { TEAM } from "@/lib/team";

type StatusFilter = "all" | "running" | "done" | "failed";

const STATUS_FILTERS: { id: StatusFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "running", label: "Running" },
  { id: "done", label: "Done" },
  { id: "failed", label: "Failed" },
];

export default function Work() {
  const { state, act } = useApp();
  const router = useRouter();
  const [target, setTarget] = React.useState("");
  const [agentFilter, setAgentFilter] = React.useState<"all" | AgentId>("all");
  const [statusFilter, setStatusFilter] = React.useState<StatusFilter>("all");
  const [query, setQuery] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    const hash = window.location.hash.slice(1);
    setTarget(hash);
    if (hash) setTimeout(() => document.getElementById(hash)?.scrollIntoView({ behavior: "smooth", block: "center" }), 120);
  }, []);

  const startAnother = async () => {
    setBusy(true);
    if (await act({ type: "newWorkspace" })) router.push("/app");
    setBusy(false);
  };

  const q = query.trim().toLowerCase();
  const matchesStatus = (t: Task) => {
    if (statusFilter === "all") return true;
    if (statusFilter === "running") return t.status === "running" || t.status === "queued";
    return t.status === statusFilter;
  };
  const filtered = state.tasks.filter((t) => {
    if (agentFilter !== "all" && t.agent !== agentFilter) return false;
    if (!matchesStatus(t)) return false;
    if (q && !`${t.title} ${t.brief} ${t.result ?? ""} ${t.meta?.outcome ?? ""}`.toLowerCase().includes(q)) return false;
    return true;
  });

  return (
    <>
      <h1 className="text-5xl">Files</h1>
      <p className="mt-2 text-muted">Everything your team has written for you.</p>

      {state.tasks.length > 0 && (
        <div className="mt-6 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by specialist">
              <button
                type="button"
                aria-pressed={agentFilter === "all"}
                onClick={() => setAgentFilter("all")}
                className={`btn !px-3 !py-1.5 !text-xs ${agentFilter === "all" ? "" : "btn-quiet"}`}
              >
                All ({state.tasks.length})
              </button>
              {TEAM.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  aria-pressed={agentFilter === m.id}
                  onClick={() => setAgentFilter(m.id)}
                  className={`btn !px-3 !py-1.5 !text-xs ${agentFilter === m.id ? "" : "btn-quiet"}`}
                >
                  {m.name}
                </button>
              ))}
            </div>
            <input
              className="field ml-auto !w-full sm:!w-56"
              aria-label="Search files"
              placeholder="Search deliverables…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by status">
            {STATUS_FILTERS.map((s) => (
              <button
                key={s.id}
                type="button"
                aria-pressed={statusFilter === s.id}
                onClick={() => setStatusFilter(s.id)}
                className={`btn !px-3 !py-1 !text-xs ${statusFilter === s.id ? "" : "btn-quiet"}`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="mt-6 space-y-3">
        {filtered.map((task, i) => (
          <TaskCard key={task.id} task={task} startOpen={task.id === target} index={Math.min(i, 8)} />
        ))}
        {state.tasks.length === 0 ? (
          <div className="card p-8 text-center">
            <p className="text-muted">Nothing yet. Open your plan and have the team make the first piece.</p>
            <Link className="btn mt-4" href="/app/plan">Go to your plan</Link>
          </div>
        ) : filtered.length === 0 ? (
          <div className="card p-6 text-center text-sm text-muted">
            No deliverables match those filters.{" "}
            <button
              type="button"
              className="cursor-pointer underline underline-offset-4 hover:text-ink"
              onClick={() => {
                setAgentFilter("all");
                setStatusFilter("all");
                setQuery("");
              }}
            >
              Reset filters
            </button>
          </div>
        ) : null}
      </div>

      <div className="mt-12 flex flex-wrap items-center gap-4 border-t border-line pt-6">
        <button className="btn btn-quiet" disabled={busy} onClick={startAnother}>
          <Plus className="h-4 w-4" /> {busy ? "Creating workspace…" : "Start another business"}
        </button>
        <span className="text-xs text-muted">Keeps all your current customers, quotes, and files intact.</span>
      </div>
    </>
  );
}
