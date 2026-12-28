"use client";

// Make a quote, get its private link, and follow what the client does with it.
import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Check, Copy, Eye, Files, Mail, MessageCircle, Plus, Send, X } from "lucide-react";
import { ThinkingLoader } from "@/components/affect/thinking-loader";
import { request, useApp } from "@/components/app";
import { QuoteView } from "@/components/quote-view";
import { CURRENCIES, money, niceDay, total, whatsappNumber } from "@/lib/money";
import type { Quote } from "@/lib/state";
import type { View } from "@/lib/view";

type Draft = Pick<Quote, "id" | "customerId" | "title" | "intro" | "lines" | "note" | "currency" | "paymentLink" | "validUntil">;
const line = (text = "", qty = 1, price = 0) => ({ id: crypto.randomUUID(), text, qty, price });

export default function QuotePage() {
  const { state } = useApp();
  const { id } = useParams<{ id: string }>();
  const saved = state.quotes.find((q) => q.id === id);
  if (id !== "new" && !saved) return <p>That quote is gone. <Link className="underline" href="/app/quotes">Back to quotes</Link></p>;
  return (
    <>
      <Link href="/app/quotes" className="inline-flex items-center gap-1.5 text-sm text-label hover:text-ink"><ArrowLeft className="h-4 w-4" /> Quotes</Link>
      {!saved ? <Start /> : saved.status === "draft" ? <Editor key={saved.id} saved={saved} /> : <Sent quote={saved} />}
    </>
  );
}

function Start() {
  const { state, act } = useApp();
  const router = useRouter();
  const [customer, setCustomer] = React.useState("");
  const [name, setName] = React.useState("");
  const [job, setJob] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState("");
  const open = state.customers.filter((c) => c.stage !== "lost");
  React.useEffect(() => setCustomer(new URLSearchParams(window.location.search).get("for") ?? ""), []);

  const start = async (withElena: boolean) => {
    setBusy(true);
    setError("");
    try {
      let who = customer;
      if (!who) {
        who = crypto.randomUUID();
        if (!(await act({ type: "addCustomers", source: "you", people: [{ id: who, name }] }))) return setBusy(false);
        setCustomer(who);
      }
      const made = withElena ? await request<{ title: string; intro: string; note: string; lines: { text: string; qty: number; price: number }[] }>("/api/write", { type: "quote", customer: who, job }) : { title: "", intro: "", note: "", lines: [] };
      const quote: Draft = {
        ...made,
        id: crypto.randomUUID(),
        customerId: who,
        currency: state.currency,
        paymentLink: state.business?.paymentLink || "",
        lines: made.lines.length ? made.lines.map((l) => line(l.text, Math.max(1, Math.round(l.qty)), l.price)) : [line()],
      };
      if (await act({ type: "saveQuote", quote })) return router.replace(`/app/quotes/${quote.id}`);
    } catch (err) {
      setError((err as Error).message);
    }
    setBusy(false);
  };

  return (
    <form className="mt-4 max-w-2xl" onSubmit={(e) => { e.preventDefault(); void start(true); }}>
      <h1 className="text-5xl leading-[0.98] md:text-6xl">What&rsquo;s the job?</h1>
      <label className="label mt-8">Who is it for?
        <select className="field mt-1.5" value={customer} onChange={(e) => setCustomer(e.target.value)}>
          <option value="">Someone new</option>
          {open.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </label>
      {!customer && <label className="label mt-4">Their name<input required maxLength={120} className="field mt-1.5" value={name} onChange={(e) => setName(e.target.value)} /></label>}
      <label className="label mt-4">Describe it the way you&rsquo;d tell a friend, with your prices
        <textarea required minLength={3} maxLength={2000} rows={5} className="field mt-1.5" value={job} onChange={(e) => setJob(e.target.value)} placeholder="Half a day filming their terrace, one 30 second video for 450 and three short clips at 60 each" />
      </label>
      <div className="mt-6 flex flex-wrap items-center gap-5">
        <button className="btn btn-accent !px-6 !py-3.5 !text-base" disabled={busy}>Have Elena write it</button>
        <button type="button" className="cursor-pointer text-sm text-label underline underline-offset-4" disabled={busy || (!customer && !name.trim())} onClick={() => start(false)}>I&rsquo;ll write it myself</button>
      </div>
      {busy && <div className="mt-5"><ThinkingLoader phases={["Elena is reading the job", "Splitting it into clear lines"]} interval={1800} /></div>}
      {error && <p className="bad mt-5" role="alert">{error}</p>}
    </form>
  );
}

function Editor({ saved }: { saved: Quote }) {
  const { state, act } = useApp();
  const router = useRouter();
  const [q, setQ] = React.useState<Draft>(() => ({
    id: saved.id,
    customerId: saved.customerId,
    title: saved.title,
    intro: saved.intro,
    lines: saved.lines.length ? saved.lines : [line()],
    note: saved.note,
    currency: saved.currency,
    paymentLink: saved.paymentLink ?? state.business?.paymentLink ?? "",
    validUntil: saved.validUntil ?? "",
  }));
  const [busy, setBusy] = React.useState(false);
  const [saveState, setSaveState] = React.useState<"idle" | "saving" | "saved">("idle");
  const [newName, setNewName] = React.useState("");
  const [addingCustomer, setAddingCustomer] = React.useState(false);
  const open = state.customers.filter((c) => c.stage !== "lost");
  const assigned = state.customers.find((c) => c.id === q.customerId);
  const set = (patch: Partial<Draft>) => setQ((old) => ({ ...old, ...patch }));
  const change = (id: string, patch: Partial<Quote["lines"][number]>) => set({ lines: q.lines.map((l) => (l.id === id ? { ...l, ...patch } : l)) });

  const addQuickCustomer = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!newName.trim() || addingCustomer) return;
    setAddingCustomer(true);
    const id = crypto.randomUUID();
    if (await act({ type: "addCustomers", source: "you", people: [{ id, name: newName.trim() }] })) {
      set({ customerId: id });
      setNewName("");
    }
    setAddingCustomer(false);
  };

  const latestRef = React.useRef(q);
  latestRef.current = q;
  const dirtyRef = React.useRef(false);

  const store = async (draft: Draft = latestRef.current) => {
    setSaveState("saving");
    const ok = await act({ type: "saveQuote", quote: draft });
    if (ok) dirtyRef.current = false;
    setSaveState(ok ? "saved" : "idle");
    return ok;
  };

  // Keeps the draft as you type, and flushes pending edits cleanly on unmount (#78).
  const first = React.useRef(true);
  React.useEffect(() => {
    if (first.current) return void (first.current = false);
    dirtyRef.current = true;
    setSaveState("saving");
    const timer = setTimeout(() => void store(latestRef.current), 900);
    return () => clearTimeout(timer);
  }, [q]); // eslint-disable-line react-hooks/exhaustive-deps

  React.useEffect(() => {
    return () => {
      if (dirtyRef.current) {
        void fetch("/api/action", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ type: "saveQuote", quote: latestRef.current }),
          keepalive: true,
        }).catch(() => {});
      }
    };
  }, []);

  React.useEffect(() => {
    if (saveState !== "saving") return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [saveState]);

  const missing = q.lines.some((l) => l.text.trim() && !l.price);
  const canSend = Boolean(q.customerId && q.title.trim()) && total(q) > 0;

  return (
    <div className="mt-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-label">{assigned ? `Quote for ${assigned.name}` : "Starter quote — pick a customer before sending"}</p>
        {saveState !== "idle" && (
          <span className={`text-xs ${saveState === "saved" ? "text-accent" : "text-muted"}`} role="status">
            {saveState === "saving" ? "Saving…" : "Saved"}
          </span>
        )}
      </div>
      {!assigned && (
        <div className="card mt-3 flex flex-wrap items-end gap-3 p-4">
          {open.length > 0 && (
            <label className="label min-w-[12rem] flex-1">Assign to a customer
              <select className="field mt-1.5" value={q.customerId} onChange={(e) => set({ customerId: e.target.value })}>
                <option value="">Choose a customer…</option>
                {open.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </label>
          )}
          <form onSubmit={addQuickCustomer} className="flex min-w-[14rem] flex-1 items-end gap-2">
            <label className="label flex-1">{open.length > 0 ? "Or add a new customer" : "Customer name"}
              <input maxLength={120} className="field mt-1.5" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="e.g. Alex Rivera" />
            </label>
            <button className="btn btn-quiet shrink-0" disabled={!newName.trim() || addingCustomer}>{addingCustomer ? "Adding…" : "Add"}</button>
          </form>
        </div>
      )}
      <input aria-label="Title" maxLength={120} className="font-display mt-1 w-full border-b border-transparent bg-transparent text-4xl tracking-[-0.022em] outline-none placeholder:text-muted hover:border-line focus:border-accent md:text-6xl" value={q.title} onChange={(e) => set({ title: e.target.value })} placeholder="Name this quote" />
      <label className="label mt-8">What you understood<textarea rows={3} maxLength={1500} className="field mt-1.5" value={q.intro} onChange={(e) => set({ intro: e.target.value })} /></label>

      <div className="mt-8">
        <div className="hidden grid-cols-[1fr_4.5rem_8rem_2rem] gap-2 text-sm text-label sm:grid"><span>What they get</span><span>How many</span><span>Price each</span></div>
        <ul className="mt-2 space-y-3 sm:space-y-2">
          {q.lines.map((l) => (
            <li key={l.id} className="grid grid-cols-[4.5rem_1fr_2rem] items-center gap-2 sm:grid-cols-[1fr_4.5rem_8rem_2rem]">
              <input aria-label="What they get" maxLength={300} className="field col-span-3 sm:col-span-1" value={l.text} onChange={(e) => change(l.id, { text: e.target.value })} />
              <input aria-label="How many" type="number" min={1} max={9999} className="field" value={l.qty} onChange={(e) => change(l.id, { qty: Math.min(9999, Math.max(1, Math.round(Number(e.target.value)) || 1)) })} />
              <input aria-label="Price each" type="number" min={0} max={1e8} step="any" className={`field ${l.text.trim() && !l.price ? "!border-accent" : ""}`} value={l.price || ""} placeholder="0" onChange={(e) => change(l.id, { price: Math.min(1e8, Math.max(0, Number(e.target.value) || 0)) })} />
              <button
                type="button"
                className="cursor-pointer p-1 text-muted hover:text-ink"
                aria-label={q.lines.length <= 1 ? "Clear this line" : "Remove this line"}
                onClick={() =>
                  set({
                    lines: q.lines.length <= 1 ? [line()] : q.lines.filter((x) => x.id !== l.id),
                  })
                }
              >
                <X className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
        <div className="mt-3 flex items-center justify-between gap-4">
          <button className="btn btn-quiet" disabled={q.lines.length >= 40} onClick={() => set({ lines: [...q.lines, line()] })}><Plus className="h-4 w-4" /> Add a line</button>
          <p className="flex items-baseline gap-3"><select aria-label="Currency" className="cursor-pointer bg-night text-sm text-label" value={q.currency} onChange={(e) => set({ currency: e.target.value })}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select><span className="font-display text-4xl">{money(total(q), q.currency)}</span></p>
        </div>
        {missing && <p className="mt-3 text-sm text-accent">Some lines have no price. Leave them at 0 if they&rsquo;re included.</p>}
      </div>

      <label className="label mt-8">What happens next, and any terms<textarea rows={3} maxLength={1500} className="field mt-1.5" value={q.note} onChange={(e) => set({ note: e.target.value })} placeholder="50% to book the date, the rest on delivery. This price holds for 30 days." /></label>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <label className="label">Payment / deposit link <span className="font-normal text-muted">(optional)</span>
          <input type="url" maxLength={300} className="field mt-1.5" value={q.paymentLink ?? ""} onChange={(e) => set({ paymentLink: e.target.value })} placeholder="https://buy.stripe.com/..." />
        </label>
        <label className="label">Valid until <span className="font-normal text-muted">(optional expiry date)</span>
          <input type="date" className="field mt-1.5" value={q.validUntil ?? ""} onChange={(e) => set({ validUntil: e.target.value })} />
        </label>
      </div>
      <div className="mt-8 flex flex-wrap items-center gap-5">
        <button className="btn btn-accent !px-6 !py-3.5 !text-base" disabled={busy || !canSend} onClick={async () => { setBusy(true); if (await store()) await act({ type: "sendQuote", id: q.id }); setBusy(false); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Get the link to send</button>
        <button className="cursor-pointer text-sm text-muted underline underline-offset-4" onClick={async () => { if (confirm("Delete this quote?") && (await act({ type: "deleteQuote", id: q.id }))) router.replace("/app/quotes"); }}>Delete</button>
      </div>
      {!canSend && (
        <p className="mt-3 text-sm text-muted">
          {!q.customerId ? "Pick a customer, add a title, and add at least one priced line" : "Add a title and at least one priced line"}
        </p>
      )}
    </div>
  );
}

function Sent({ quote: q }: { quote: Quote }) {
  const { state, setState, act, reload } = useApp();
  const router = useRouter();
  const [copied, setCopied] = React.useState(false);
  const [duplicating, setDuplicating] = React.useState(false);
  const [emailing, setEmailing] = React.useState(false);
  const [emailed, setEmailed] = React.useState(false);
  const [markingPaid, setMarkingPaid] = React.useState(false);
  const [dupError, setDupError] = React.useState("");
  const c = state.customers.find((x) => x.id === q.customerId);
  const url = `${window.location.origin}/q/${q.id}`;
  const message = `Hi ${c?.name ?? ""},\n\nHere's your quote for ${q.title}:\n${url}\n\nYou can accept it right there, or reply with any questions.\n\n${state.business?.name ?? ""}`;
  const emailReady = state.emailReadiness?.ready ?? state.emailConfigured;
  const whatsapp = whatsappNumber(c?.whatsapp || c?.phone);

  React.useEffect(() => void reload(), [reload]);

  const duplicate = async () => {
    setDuplicating(true);
    setDupError("");
    try {
      const res = await request<(View & { id?: string; quoteId?: string }) | { ok?: boolean; id?: string; quoteId?: string }>("/api/action", { type: "duplicateQuote", id: q.id });
      const newId = res.id ?? res.quoteId;
      if ("fixes" in res && Array.isArray(res.fixes)) setState(res as View);
      else await reload();
      if (newId) router.push(`/app/quotes/${newId}`);
    } catch (err) {
      setDupError((err as Error).message);
    }
    setDuplicating(false);
  };

  const emailQuote = async () => {
    setEmailing(true);
    setDupError("");
    const ok = await act({ type: "sendQuoteEmail", id: q.id });
    if (ok) {
      setEmailed(true);
      setTimeout(() => setEmailed(false), 3000);
    }
    setEmailing(false);
  };

  const markPaid = async () => {
    setMarkingPaid(true);
    await act({ type: "markQuotePaid", id: q.id });
    setMarkingPaid(false);
  };

  return (
    <div className="mt-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-4xl leading-[1.02] md:text-6xl">
          {q.paidAt ? `Paid by ${q.signedBy || c?.name || "client"}` : q.status === "accepted" ? `${q.signedBy} said yes` : q.status === "declined" ? `${c?.name} said no this time` : q.openedAt ? "They've opened it" : "Ready to send"}
        </h1>
        {q.paidAt && (
          <span className="rounded border border-accent/40 px-2.5 py-1 text-xs font-medium text-accent">
            Paid {niceDay(q.paidAt)}
          </span>
        )}
      </div>
      <p className="mt-3 text-lg text-label">
        {q.paidAt ? `Marked paid ${niceDay(q.paidAt)} (${money(total(q), q.currency)}). Logged in revenue won.`
          : q.status === "accepted" ? `Accepted ${niceDay(q.answeredAt!)} at ${money(total(q), q.currency)}. Get in touch to arrange the start.`
          : q.status === "declined" ? "Ask what would have made it work, then change the quote if it's worth another go."
          : q.openedAt ? `Opened ${niceDay(q.openedAt)}. We'll remind you if they go quiet.` : "Send this link to your client. This page tells you when they open it and what they decide."}
      </p>
      {q.status === "sent" && (
        <div className="mt-6 flex flex-wrap gap-2">
          {c?.email && emailReady && (
            <button className="btn btn-accent" disabled={emailing} onClick={emailQuote}>
              {emailed ? <><Check className="h-4 w-4" /> Emailed</> : <><Send className="h-4 w-4" /> {emailing ? "Sending…" : "Email quote to client"}</>}
            </button>
          )}
          <button className={`btn ${c?.email && emailReady ? "btn-quiet" : "btn-accent"}`} onClick={async () => { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>{copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {copied ? "Copied" : "Copy the link"}</button>
          {c?.email && <a className="btn btn-quiet" href={`mailto:${c.email}?subject=${encodeURIComponent(q.title)}&body=${encodeURIComponent(message)}`}><Mail className="h-4 w-4" /> Email app</a>}
          <a className="btn btn-quiet" target="_blank" rel="noreferrer" href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(message)}`}><MessageCircle className="h-4 w-4" /> WhatsApp</a>
          <a className="btn btn-quiet" href={`/q/${q.id}?preview`} target="_blank" rel="noreferrer"><Eye className="h-4 w-4" /> See what they see</a>
          <button className="btn btn-quiet" onClick={() => act({ type: "reviseQuote", id: q.id })}>Change it</button>
          <button className="btn btn-quiet" disabled={duplicating} onClick={duplicate}><Files className="h-4 w-4" /> {duplicating ? "Duplicating…" : "Duplicate quote"}</button>
        </div>
      )}
      {q.status !== "sent" && (
        <div className="mt-6 flex flex-wrap gap-2">
          {q.status === "accepted" && !q.paidAt && (
            <button className="btn btn-accent" disabled={markingPaid} onClick={markPaid}>
              <Check className="h-4 w-4" /> {markingPaid ? "Saving…" : "Mark as paid"}
            </button>
          )}
          <Link className={`btn ${q.status === "accepted" && !q.paidAt ? "btn-quiet" : "btn-accent"}`} href={`/app/customers/${q.customerId}`}>Write to {c?.name}</Link>
          {q.status === "declined" && <button className="btn btn-quiet" onClick={() => act({ type: "reviseQuote", id: q.id })}>Change it</button>}
          <button className="btn btn-quiet" disabled={duplicating} onClick={duplicate}><Files className="h-4 w-4" /> {duplicating ? "Duplicating…" : "Duplicate quote"}</button>
        </div>
      )}
      {dupError && <p className="bad mt-4" role="alert">{dupError}</p>}
      {q.questions && q.questions.length > 0 && (
        <section className="card mt-6 p-5" aria-label="Client questions">
          <h2 className="text-xl">Client questions ({q.questions.length})</h2>
          <ul className="mt-3 space-y-3 border-t border-line pt-3">
            {q.questions.map((item, idx) => (
              <li key={idx} className="text-sm">
                <p className="whitespace-pre-wrap text-label">{item.text}</p>
                <p className="mt-1 text-xs text-muted">{niceDay(item.at)}</p>
              </li>
            ))}
          </ul>
          {c && (
            <Link href={`/app/customers/${c.id}`} className="btn btn-quiet mt-4 !px-3 !py-1.5 !text-xs">
              Reply to {c.name}
            </Link>
          )}
        </section>
      )}
      <div className="card mt-10 p-6 md:p-10"><QuoteView quote={q} from={state.business?.name ?? ""} to={c?.name ?? ""} /></div>
      <button className="mt-6 cursor-pointer text-sm text-muted underline underline-offset-4" onClick={async () => { if (confirm("Delete this quote? The link will stop working.") && (await act({ type: "deleteQuote", id: q.id }))) router.replace("/app/quotes"); }}>Delete this quote</button>
    </div>
  );
}
