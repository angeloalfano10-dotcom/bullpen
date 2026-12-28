"use client";

import * as React from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { Download, Search, Trash2, UserPlus } from "lucide-react";
import { useApp } from "@/components/app";
import { AddPeople, FindPeople } from "@/components/customer-tools";
import { enter, spring } from "@/components/fx";
import { tablistKeyDown } from "@/lib/a11y";
import { csvSafe, day, money, niceDay } from "@/lib/money";
import { STAGES, type Customer } from "@/lib/state";

const VIEWS = { open: "Open", won: "Won", lost: "Lost" } as const;
const VIEW_KEYS = Object.keys(VIEWS) as (keyof typeof VIEWS)[];
const viewOf = (c: Customer): keyof typeof VIEWS => (c.stage === "won" ? "won" : c.stage === "lost" ? "lost" : "open");
const STAGE = { new: "New", talking: "Talking", quoted: "Quoted", won: "Won", lost: "Lost" } as const;

export default function Customers() {
  const { state, act } = useApp();
  const [tool, setTool] = React.useState<"" | "add" | "find">("");
  const [show, setShow] = React.useState<keyof typeof VIEWS>("open");
  const [text, setText] = React.useState("");
  const [limit, setLimit] = React.useState(50);
  const [selected, setSelected] = React.useState<string[]>([]);
  const [bulkStage, setBulkStage] = React.useState<(typeof STAGES)[number]>("talking");
  const [bulkBusy, setBulkBusy] = React.useState(false);

  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.has("find")) setTool("find");
    else if (params.has("add")) setTool("add");
  }, []);

  const looking = text.trim().toLowerCase();
  const today = day();
  const list = state.customers
    .filter((c) => (looking ? `${c.name} ${c.email} ${c.phone} ${c.need}`.toLowerCase().includes(looking) : viewOf(c) === show))
    .sort((a, b) => (a.followUp ?? "9").localeCompare(b.followUp ?? "9") || Number(Boolean(b.draftMessage)) - Number(Boolean(a.draftMessage)));

  const visible = list.slice(0, limit);
  const visibleIdsKey = visible.map((c) => c.id).join(",");

  // Intersect selected IDs with visible rows whenever filter or search changes (#85).
  React.useEffect(() => {
    const visibleSet = new Set(visibleIdsKey ? visibleIdsKey.split(",") : []);
    setSelected((prev) => {
      const next = prev.filter((id) => visibleSet.has(id));
      return next.length === prev.length ? prev : next;
    });
  }, [visibleIdsKey]);

  const selectedSet = new Set(selected);
  const allVisibleSelected = visible.length > 0 && visible.every((c) => selectedSet.has(c.id));

  const toggleOne = (id: string) => {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleAll = () => {
    if (allVisibleSelected) {
      const visIds = new Set(visible.map((c) => c.id));
      setSelected((prev) => prev.filter((id) => !visIds.has(id)));
    } else {
      setSelected(Array.from(new Set([...selected, ...visible.map((c) => c.id)])));
    }
  };

  const runBulkStage = async () => {
    if (!selected.length || bulkBusy) return;
    setBulkBusy(true);
    if (await act({ type: "bulkCustomers", ids: selected, stage: bulkStage })) setSelected([]);
    setBulkBusy(false);
  };

  const runBulkDelete = async () => {
    if (!selected.length || bulkBusy) return;
    if (!confirm(`Delete ${selected.length} selected ${selected.length === 1 ? "customer" : "customers"} and their quotes? This cannot be undone.`)) return;
    setBulkBusy(true);
    if (await act({ type: "bulkCustomers", ids: selected, delete: true })) setSelected([]);
    setBulkBusy(false);
  };

  const exportCsv = () => {
    const header = ["Name", "Email", "Phone", "Stage", "Worth", "Source", "Follow-up", "Created", "Website", "Notes"];
    const rows = state.customers.map((c) =>
      [c.name, c.email, c.phone, STAGE[c.stage], c.value ?? "", c.source, c.followUp ?? "", c.createdAt.slice(0, 10), c.link, c.need]
        .map((v) => csvSafe(String(v ?? "").replace(/\r?\n/g, " ")))
        .join(",")
    );
    const blob = new Blob([[header.map(csvSafe).join(","), ...rows].join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "customers.csv";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-5xl md:text-6xl">Customers</h1>
        <div className="flex flex-wrap gap-2">
          {state.customers.length > 0 && (
            <button className="btn btn-quiet" onClick={exportCsv}><Download className="h-4 w-4" /> Export CSV</button>
          )}
          <button className="btn btn-quiet" onClick={() => setTool(tool === "add" ? "" : "add")}><UserPlus className="h-4 w-4" /> Add</button>
          <button className="btn btn-accent" onClick={() => setTool(tool === "find" ? "" : "find")}><Search className="h-4 w-4" /> Find new ones</button>
        </div>
      </div>
      {tool === "add" && <AddPeople close={() => setTool("")} />}
      {tool === "find" && <FindPeople close={() => setTool("")} />}

      {state.customers.length === 0 ? !tool && (
        <div className="mt-10 max-w-lg">
          <p className="text-xl leading-snug">Everyone who might buy, has bought, or should hear from you, in one place.</p>
          <p className="mt-3 text-muted">Add people you already know, or have Marcus find businesses you&rsquo;d like to work for. Anyone who fills in your page shows up here by itself.</p>
        </div>
      ) : (
        <>
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <div className="flex" role="tablist" aria-label="Customer stage filter">
              {VIEW_KEYS.map((v) => (
                <button
                  key={v}
                  role="tab"
                  tabIndex={!looking && show === v ? 0 : -1}
                  aria-selected={!looking && show === v}
                  onClick={() => { setShow(v); setText(""); setSelected([]); }}
                  onKeyDown={(e) => tablistKeyDown(e, VIEW_KEYS, show, (next) => { setShow(next); setText(""); setSelected([]); })}
                  className={`relative cursor-pointer px-4 py-2 text-sm ${!looking && show === v ? "text-ink" : "text-muted hover:text-ink"}`}
                >
                  {!looking && show === v && <motion.span layoutId="view" transition={spring} className="absolute inset-x-0 bottom-0 h-px bg-ink" />}
                  {VIEWS[v]} {state.customers.filter((c) => viewOf(c) === v).length}
                </button>
              ))}
            </div>
            {state.customers.length > 3 && <input className="field ml-auto !w-56" aria-label="Search customers" placeholder="Search" value={text} onChange={(e) => setText(e.target.value)} />}
          </div>

          {selected.length > 0 && (
            <div className="card mt-3 flex flex-wrap items-center gap-2 px-4 py-2.5 text-sm" role="region" aria-label="Bulk actions">
              <span className="font-medium tabular-nums">{selected.length} selected</span>
              <select
                aria-label="Move selected to stage"
                className="field !w-auto !py-1.5 !text-xs"
                value={bulkStage}
                onChange={(e) => setBulkStage(e.target.value as (typeof STAGES)[number])}
              >
                {STAGES.map((s) => <option key={s} value={s}>{STAGE[s]}</option>)}
              </select>
              <button className="btn btn-quiet !px-3 !py-1.5 !text-xs" disabled={bulkBusy} onClick={runBulkStage}>
                Move stage
              </button>
              <button className="btn btn-quiet !px-3 !py-1.5 !text-xs" disabled={bulkBusy} onClick={runBulkDelete}>
                <Trash2 className="h-3.5 w-3.5" /> Delete selected
              </button>
              <button className="ml-auto cursor-pointer text-xs text-muted underline underline-offset-4 hover:text-ink" onClick={() => setSelected([])}>
                Clear
              </button>
            </div>
          )}

          {visible.length > 0 && (
            <div className="mt-3 flex items-center gap-3 px-1 pb-2 text-xs text-muted">
              <label className="inline-flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-[var(--color-accent)]"
                  checked={allVisibleSelected}
                  onChange={toggleAll}
                />
                Select all ({visible.length})
              </label>
            </div>
          )}

          <ul className="border-t border-line">
            {visible.map((c, i) => (
              <motion.li key={c.id} {...enter(Math.min(i, 10))} className="flex items-center gap-3 border-b border-line">
                <input
                  type="checkbox"
                  aria-label={`Select ${c.name}`}
                  className="ml-1 h-4 w-4 shrink-0 cursor-pointer accent-[var(--color-accent)]"
                  checked={selectedSet.has(c.id)}
                  onChange={() => toggleOne(c.id)}
                />
                <Link href={`/app/customers/${c.id}`} className="grid min-w-0 flex-1 grid-cols-[1fr_auto] items-center gap-x-6 py-4 transition-[padding] duration-300 hover:pl-2 md:grid-cols-[1fr_7rem_7rem]">
                  <span className="min-w-0">
                    <span className="flex items-center gap-2">
                      <span className="truncate text-lg">{c.name}</span>
                      {c.draftMessage && (
                        <span className="shrink-0 rounded border border-accent/40 px-1.5 py-0.5 text-[11px] font-medium text-accent">
                          Pitch ready
                        </span>
                      )}
                    </span>
                    <span className="block truncate text-sm text-muted">{c.need || c.email || c.phone || "No details yet"}</span>
                  </span>
                  <span className="text-right text-sm md:text-left">
                    <span className={c.stage === "new" && c.source === "page" ? "text-accent" : ""}>{STAGE[c.stage]}</span>
                    {c.followUp && <span className={`block ${c.followUp <= today ? "text-accent" : "text-muted"}`}>{c.followUp <= today ? "Due now" : niceDay(c.followUp)}</span>}
                  </span>
                  <span className="hidden text-right tabular-nums md:block">{c.value ? money(c.value, state.currency) : ""}</span>
                </Link>
              </motion.li>
            ))}
          </ul>
          {!list.length && <p className="py-8 text-muted">{looking ? "No one matches that." : show === "won" ? "No sales marked yet." : show === "lost" ? "No one here. Good." : "No open customers right now."}</p>}
          {list.length > limit && <button className="btn btn-quiet mt-5" onClick={() => setLimit(limit + 100)}>Show more</button>}
        </>
      )}
    </>
  );
}
