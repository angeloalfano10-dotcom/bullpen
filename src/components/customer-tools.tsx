"use client";

// The two ways to fill the customer list: type or paste people you know, or have Marcus find new ones.
import * as React from "react";
import { motion } from "motion/react";
import { Check, ExternalLink, MessageCircle } from "lucide-react";
import { ThinkingOrb } from "thinking-orbs";
import { ThinkingLoader } from "./affect/thinking-loader";
import { request, useApp } from "./app";
import { enter } from "./fx";
import { useTheme } from "./theme";
import { normalizeHost } from "@/lib/money";
import type { Prospect } from "@/lib/state";

type FindFilter = "all" | "email" | "phone";

function safeHref(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  try {
    return new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`).href;
  } catch {
    return "";
  }
}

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
  const cacheKey = `bullpen-find-cache:${state.activeWorkspaceId || "default"}`;
  const defaultWho = state.business?.leadQuery?.who || state.business?.customers || state.business?.icp || "";
  const defaultWhere = state.business?.leadQuery?.where || state.business?.location || state.business?.country || "";

  const [who, setWho] = React.useState(defaultWho);
  const [where, setWhere] = React.useState(defaultWhere);
  const [filter, setFilter] = React.useState<FindFilter>("all");
  const [busy, setBusy] = React.useState(false);
  const [savingAll, setSavingAll] = React.useState(false);
  const [searched, setSearched] = React.useState(false);
  const [error, setError] = React.useState("");
  const [found, setFound] = React.useState<Prospect[]>([]);

  // Restore last search results per workspace so closing doesn't lose paid search results.
  React.useEffect(() => {
    try {
      const raw = sessionStorage.getItem(cacheKey);
      if (!raw) {
        setFound([]);
        setSearched(false);
        return;
      }
      const cached = JSON.parse(raw) as { who?: string; where?: string; found?: Prospect[] };
      if (cached.who) setWho(cached.who);
      if (cached.where !== undefined) setWhere(cached.where);
      if (Array.isArray(cached.found) && cached.found.length > 0) {
        setFound(cached.found);
        setSearched(true);
      }
    } catch {
      // Ignore malformed cache
    }
  }, [cacheKey]);

  const savedHosts = new Set(state.customers.map((c) => normalizeHost(c.link)).filter(Boolean));
  const savedEmails = new Set(state.customers.map((c) => c.email.trim().toLowerCase()).filter(Boolean));
  const isSaved = (p: Prospect) => {
    const h = normalizeHost(p.link);
    const e = p.email.trim().toLowerCase();
    return Boolean((h && savedHosts.has(h)) || (e && savedEmails.has(e)));
  };
  const filtered = found.filter((p) => {
    if (filter === "email") return Boolean(p.email);
    if (filter === "phone") return Boolean(p.phone || p.whatsapp);
    return true;
  });
  const unsaved = filtered.filter((p) => !isSaved(p));

  const search = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    setSearched(false);
    try {
      const res = await request<{ found: Prospect[] }>("/api/find", { who, where });
      const list = Array.isArray(res.found) ? res.found : [];
      setFound(list);
      setFilter("all");
      setSearched(true);
      try {
        sessionStorage.setItem(cacheKey, JSON.stringify({ who, where, found: list }));
      } catch {
        // Ignore storage quota issues
      }
    } catch (err) {
      setError((err as Error).message);
    }
    setBusy(false);
  };

  const toPerson = (p: Prospect) => ({
    name: p.name.slice(0, 120),
    email: p.email.slice(0, 200),
    phone: p.phone.slice(0, 40),
    link: safeHref(p.link),
    whatsapp: (p.whatsapp ?? "").slice(0, 60),
    social: safeHref(p.social ?? ""),
    ...(p.mxValid !== undefined ? { mxValid: p.mxValid } : {}),
    need: (p.opener ? `${p.why} — Opener: ${p.opener}` : p.why).slice(0, 400),
  });

  const keep = (p: Prospect) => act({ type: "addCustomers", source: "search", people: [toPerson(p)] });

  const keepAll = async () => {
    if (!unsaved.length) return;
    setSavingAll(true);
    await act({ type: "addCustomers", source: "search", people: unsaved.map(toPerson) });
    setSavingAll(false);
  };

  const emailCount = found.filter((p) => Boolean(p.email)).length;
  const phoneCount = found.filter((p) => Boolean(p.phone || p.whatsapp)).length;

  return (
    <motion.section {...enter()} className="card mt-6 p-6">
      <form onSubmit={search} className="grid items-end gap-3 md:grid-cols-[1.4fr_1fr_auto]">
        <label className="label">Who would you like to work for?
          <input autoFocus required minLength={3} maxLength={200} className="field mt-1.5" value={who} onChange={(e) => setWho(e.target.value)} placeholder="Boutique hotels" />
        </label>
        <label className="label">Where?
          <input maxLength={120} className="field mt-1.5" value={where} onChange={(e) => setWhere(e.target.value)} placeholder="Town, region or country" />
        </label>
        <button className="btn btn-accent !py-3" disabled={busy}>{busy ? "Searching…" : "Search"}</button>
      </form>

      {busy && (
        <div className="mt-6 flex items-center gap-3" role="status">
          <ThinkingOrb state="searching" size={32} theme={theme} />
          <ThinkingLoader phases={["Marcus is searching the web", "Opening each website", "Checking contacts & MX records"]} interval={3500} />
        </div>
      )}

      {error && <p className="bad mt-4" role="alert">{error}</p>}

      {!busy && searched && found.length === 0 && !error && (
        <div className="mt-6 border-t border-line pt-5">
          <p className="font-medium">No verified matches turned up.</p>
          <p className="mt-1 text-sm text-muted">Try a wider area, leave the location blank for online businesses, or describe the kind of customer more broadly.</p>
        </div>
      )}

      {!busy && found.length > 0 && (
        <>
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter prospects">
              {(
                [
                  { id: "all", label: `All (${found.length})` },
                  { id: "email", label: `Has email (${emailCount})` },
                  { id: "phone", label: `Has phone (${phoneCount})` },
                ] as { id: FindFilter; label: string }[]
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={filter === f.id}
                  onClick={() => setFilter(f.id)}
                  className={`btn !px-3 !py-1 !text-xs ${filter === f.id ? "" : "btn-quiet"}`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            {unsaved.length > 0 ? (
              <button className="btn btn-accent" disabled={savingAll} onClick={keepAll}>
                {savingAll ? "Saving…" : `Save all (${unsaved.length})`}
              </button>
            ) : filtered.length > 0 ? (
              <span className="inline-flex items-center gap-1.5 text-sm text-accent"><Check className="h-4 w-4" /> All saved</span>
            ) : null}
          </div>

          {filtered.length === 0 ? (
            <p className="mt-4 border-t border-line py-6 text-sm text-muted">No matches with that filter. Switch back to All to view every verified website.</p>
          ) : (
            <ul className="mt-3 border-t border-line">
              {filtered.map((p, i) => {
                const siteUrl = safeHref(p.link);
                const waUrl = p.whatsapp ? safeHref(p.whatsapp) : "";
                const socialUrl = p.social ? safeHref(p.social) : "";
                return (
                  <motion.li key={p.link || `${p.name}-${i}`} {...enter(i)} className="flex items-start gap-4 border-b border-line py-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {siteUrl ? (
                          <a href={siteUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 font-medium hover:underline">
                            {p.name} <ExternalLink className="h-3.5 w-3.5 text-muted" />
                          </a>
                        ) : (
                          <p className="font-medium">{p.name}</p>
                        )}
                        {p.mxValid && (
                          <span className="rounded border border-accent/40 px-1.5 py-0.5 text-[10px] font-medium text-accent">
                            Verified MX
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-sm text-label">{p.why}</p>
                      {p.opener && (
                        <p className="mt-1.5 text-sm"><span className="text-muted">Opener:</span> {p.opener}</p>
                      )}
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
                        <span className="break-words">{[p.email, p.phone].filter(Boolean).join(", ") || (!waUrl && !socialUrl ? "No contact details on their website" : "")}</span>
                        {waUrl && (
                          <a href={waUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-label hover:text-ink hover:underline">
                            <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
                          </a>
                        )}
                        {socialUrl && (
                          <a href={socialUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-label hover:text-ink hover:underline">
                            Social <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                    </div>
                    {isSaved(p) ? (
                      <span className="flex items-center gap-1.5 py-2 text-sm text-accent"><Check className="h-4 w-4" /> Saved</span>
                    ) : (
                      <button className="btn btn-quiet shrink-0" onClick={() => keep(p)}>Save</button>
                    )}
                  </motion.li>
                );
              })}
            </ul>
          )}
          <p className="mt-4 text-sm text-muted">Every website here opened just now, and contact details come from the site itself. Many countries limit unasked-for sales emails, so check your local rules and write to people one at a time.</p>
        </>
      )}
      <button className="mt-5 cursor-pointer text-sm text-label underline underline-offset-4" onClick={close}>Close</button>
    </motion.section>
  );
}
