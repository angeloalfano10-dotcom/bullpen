"use client";

import * as React from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { Download, Search, UserPlus } from "lucide-react";
import { useApp } from "@/components/app";
import { AddPeople, FindPeople } from "@/components/customer-tools";
import { enter, spring } from "@/components/fx";
import { day, money, niceDay } from "@/lib/money";
import type { Customer } from "@/lib/state";

const VIEWS = { open: "Open", won: "Won", lost: "Lost" } as const;
const viewOf = (c: Customer): keyof typeof VIEWS => (c.stage === "won" ? "won" : c.stage === "lost" ? "lost" : "open");
const STAGE = { new: "New", talking: "Talking", quoted: "Quoted", won: "Won", lost: "Lost" } as const;

export default function Customers() {
  const { state } = useApp();
  const [tool, setTool] = React.useState<"" | "add" | "find">("");
  const [show, setShow] = React.useState<keyof typeof VIEWS>("open");
  const [text, setText] = React.useState("");
  const [limit, setLimit] = React.useState(50);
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

  const exportCsv = () => {
    const cell = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""').replace(/\r?\n/g, " ")}"`;
    const header = ["Name", "Email", "Phone", "Stage", "Worth", "Website", "Notes"];
    const rows = state.customers.map((c) => [c.name, c.email, c.phone, STAGE[c.stage], c.value ?? "", c.link, c.need].map(cell).join(","));
    const blob = new Blob([[header.join(","), ...rows].join("\n")], { type: "text/csv;charset=utf-8" });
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
            <div className="flex" role="tablist">
              {(Object.keys(VIEWS) as (keyof typeof VIEWS)[]).map((v) => (
                <button key={v} role="tab" aria-selected={!looking && show === v} onClick={() => { setShow(v); setText(""); }} className={`relative cursor-pointer px-4 py-2 text-sm ${!looking && show === v ? "text-ink" : "text-muted hover:text-ink"}`}>
                  {!looking && show === v && <motion.span layoutId="view" transition={spring} className="absolute inset-x-0 bottom-0 h-px bg-ink" />}
                  {VIEWS[v]} {state.customers.filter((c) => viewOf(c) === v).length}
                </button>
              ))}
            </div>
            {state.customers.length > 3 && <input className="field ml-auto !w-56" aria-label="Search customers" placeholder="Search" value={text} onChange={(e) => setText(e.target.value)} />}
          </div>
          <ul className="border-t border-line">
            {list.slice(0, limit).map((c, i) => (
              <motion.li key={c.id} {...enter(Math.min(i, 10))} className="border-b border-line">
                <Link href={`/app/customers/${c.id}`} className="grid grid-cols-[1fr_auto] items-center gap-x-6 py-4 transition-[padding] duration-300 hover:pl-2 md:grid-cols-[1fr_7rem_7rem]">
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
                  <span className="text-right text-sm md:text-left"><span className={c.stage === "new" && c.source === "page" ? "text-accent" : ""}>{STAGE[c.stage]}</span>{c.followUp && <span className={`block ${c.followUp <= today ? "text-accent" : "text-muted"}`}>{c.followUp <= today ? "Due now" : niceDay(c.followUp)}</span>}</span>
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
