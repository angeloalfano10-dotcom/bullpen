"use client";

// The two ways to fill the customer list: type or paste people you know, or have Marcus find new ones.
import * as React from "react";
import { motion } from "motion/react";
import { Check, ExternalLink } from "lucide-react";
import { ThinkingOrb } from "thinking-orbs";
import { ThinkingLoader } from "./affect/thinking-loader";
import { request, useApp } from "./app";
import { enter } from "./fx";
import { useTheme } from "./theme";
import type { Prospect } from "@/lib/find";

/** Reads one person per line, in any order: "Ana Borg, ana@shop.com, +356 9912 3456". */
export function readPeople(text: string) {
  return text.split(/\r?\n/).flatMap((line) => {
    const email = line.match(/[^\s,;<>"]+@[^\s,;<>"]+\.[a-z]{2,}/i)?.[0] ?? "";
    const phone = line.replace(email, "").match(/\+?\d[\d\s().-]{5,}\d/)?.[0] ?? "";
    const name = line.replace(email, "").replace(phone, "").replace(/["<>]/g, "").split(/[,;\t]/).map((s) => s.trim()).filter(Boolean)[0] ?? email.split("@")[0];
    return name && !/^(name|full name|first name|email)$/i.test(name) ? [{ name: name.slice(0, 120), email: email.slice(0, 200), phone: phone.trim().slice(0, 40) }] : [];
  });
}

export function AddPeople({ close }: { close: () => void }) {
  const { act } = useApp();
  const [text, setText] = React.useState("");
  const [past, setPast] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const people = readPeople(text);
  const add = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    if (await act({ type: "addCustomers", source: "you", past, people: people.slice(0, 500) })) close();
    setBusy(false);
  };
  return (
    <motion.form {...enter()} onSubmit={add} className="card mt-6 p-6">
      <label className="label">One person per line. You can paste from a spreadsheet.
        <textarea autoFocus rows={5} className="field mt-2" value={text} onChange={(e) => setText(e.target.value)} placeholder={"Ana Borg, ana@example.com, +356 9912 3456\nHarbour Café, hello@example.com"} />
      </label>
      <label className="mt-4 flex cursor-pointer items-center gap-2.5 text-sm"><input type="checkbox" className="h-4 w-4 accent-[var(--color-accent)]" checked={past} onChange={(e) => setPast(e.target.checked)} /> They&rsquo;ve bought from me before</label>
      <div className="mt-5 flex gap-2">
        <button className="btn btn-accent" disabled={busy || !people.length}>{people.length > 1 ? `Add ${Math.min(500, people.length)} people` : "Add"}</button>
        <button type="button" className="btn btn-quiet" onClick={close}>Cancel</button>
      </div>
      {people.length > 500 && <p className="mt-3 text-sm text-muted">The first 500 will be added. Paste the rest after.</p>}
    </motion.form>
  );
}

export function FindPeople({ close }: { close: () => void }) {
  const { state, act } = useApp();
  const theme = useTheme();
  const [who, setWho] = React.useState("");
  const [where, setWhere] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState("");
  const [found, setFound] = React.useState<Prospect[]>([]);
  const saved = new Set(state.customers.map((c) => c.link));

  const search = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      setFound((await request<{ found: Prospect[] }>("/api/find", { who, where })).found);
    } catch (err) {
      setError((err as Error).message);
    }
    setBusy(false);
  };
  const keep = (p: Prospect) => act({ type: "addCustomers", source: "search", people: [{ name: p.name, email: p.email, phone: p.phone, link: p.link, need: p.why }] });

  return (
    <motion.section {...enter()} className="card mt-6 p-6">
      <form onSubmit={search} className="grid items-end gap-3 md:grid-cols-[1.4fr_1fr_auto]">
        <label className="label">Who would you like to work for?<input autoFocus required minLength={3} maxLength={200} className="field mt-1.5" value={who} onChange={(e) => setWho(e.target.value)} placeholder="Boutique hotels" /></label>
        <label className="label">Where?<input maxLength={120} className="field mt-1.5" value={where} onChange={(e) => setWhere(e.target.value)} placeholder="Town, region or country" /></label>
        <button className="btn btn-accent !py-3" disabled={busy}>Search</button>
      </form>
      {busy && <div className="mt-6 flex items-center gap-3" role="status"><ThinkingOrb state="searching" size={32} theme={theme} /><ThinkingLoader phases={["Marcus is searching the web", "Opening each website", "Looking for ways to reach them"]} interval={3500} /></div>}
      {error && <p className="bad mt-4" role="alert">{error}</p>}
      {!busy && found.length > 0 && (
        <>
          <ul className="mt-6 border-t border-line">
            {found.map((p, i) => (
              <motion.li key={p.link} {...enter(i)} className="flex items-start gap-4 border-b border-line py-4">
                <div className="min-w-0 flex-1">
                  <a href={p.link} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 font-medium hover:underline">{p.name} <ExternalLink className="h-3.5 w-3.5 text-muted" /></a>
                  <p className="mt-1 text-sm text-label">{p.why}</p>
                  <p className="mt-1 break-words text-sm text-muted">{[p.email, p.phone].filter(Boolean).join(", ") || "No contact details on their website"}</p>
                </div>
                {saved.has(p.link) ? <span className="flex items-center gap-1.5 py-2 text-sm text-accent"><Check className="h-4 w-4" /> Saved</span> : <button className="btn btn-quiet shrink-0" onClick={() => keep(p)}>Save</button>}
              </motion.li>
            ))}
          </ul>
          <p className="mt-4 text-sm text-muted">Every website here opened just now, and contact details come from the site itself. Many countries limit unasked-for sales emails, so check your local rules and write to people one at a time.</p>
        </>
      )}
      <button className="mt-5 cursor-pointer text-sm text-label underline underline-offset-4" onClick={close}>Close</button>
    </motion.section>
  );
}
