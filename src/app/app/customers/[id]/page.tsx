"use client";

// One customer: write to them, quote them, and see everything that has happened.
import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, Check, Copy, ExternalLink, FileText, Mail, MessageCircle, Pencil, Send } from "lucide-react";
import { ThinkingLoader } from "@/components/affect/thinking-loader";
import { request, useApp } from "@/components/app";
import { day, money, niceDay, total, whatsappNumber } from "@/lib/money";
import { isOutreachLog, STAGES, type Customer } from "@/lib/state";

const STAGE = { new: "New", talking: "Talking", quoted: "Quoted", won: "Won", lost: "Lost" } as const;

type Channel = "email" | "whatsapp" | "dm";
type Intent = "cold" | "followup" | "quote_nudge" | "objection" | "referral";

const CHANNELS: { id: Channel; label: string }[] = [
  { id: "email", label: "Email" },
  { id: "whatsapp", label: "WhatsApp" },
  { id: "dm", label: "DM" },
];

const INTENTS: { id: Intent; label: string }[] = [
  { id: "cold", label: "Cold intro" },
  { id: "followup", label: "Follow up" },
  { id: "quote_nudge", label: "Quote nudge" },
  { id: "objection", label: "Handle price" },
  { id: "referral", label: "Ask for referral" },
];

function safeLink(raw: string): { href: string; host: string } | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
    return { href: parsed.href, host: parsed.hostname.replace(/^www\./, "") };
  } catch {
    return null;
  }
}

export default function CustomerPage() {
  const { state, act } = useApp();
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const c = state.customers.find((x) => x.id === decodeURIComponent(id));
  const [editing, setEditing] = React.useState(false);
  const [note, setNote] = React.useState("");
  const [worthText, setWorthText] = React.useState(() => (c?.value !== undefined ? String(c.value) : ""));
  const [savedNotice, setSavedNotice] = React.useState(false);

  React.useEffect(() => {
    setWorthText(c?.value !== undefined ? String(c.value) : "");
  }, [c?.id, c?.value]);

  if (!c) return <p>That customer is gone. <Link className="underline" href="/app/customers">Back to customers</Link></p>;

  const save = async (patch: Record<string, unknown>) => {
    const ok = await act({ type: "saveCustomer", id: c.id, patch });
    if (ok) {
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 1800);
    }
    return ok;
  };
  const commitWorth = () => {
    const trimmed = worthText.trim();
    if (trimmed === "") {
      if (c.value !== undefined) void save({ value: null });
      return;
    }
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed) || parsed < 0) {
      setWorthText(c.value !== undefined ? String(c.value) : "");
      return;
    }
    if (parsed !== c.value) void save({ value: parsed });
  };
  const quotes = state.quotes.filter((q) => q.customerId === c.id);
  const link = safeLink(c.link);
  const social = safeLink(c.social ?? "");
  const headerWa = whatsappNumber(c.whatsapp || c.phone);

  return (
    <>
      <Link href="/app/customers" className="inline-flex items-center gap-1.5 text-sm text-label hover:text-ink"><ArrowLeft className="h-4 w-4" /> Customers</Link>
      <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="break-words text-5xl md:text-6xl">{c.name}</h1>
          <p className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-label">
            {c.email && <a className="hover:underline" href={`mailto:${c.email}`}>{c.email}</a>}
            {c.phone && <a className="hover:underline" href={`tel:${c.phone.replace(/[^\d+]/g, "")}`}>{c.phone}</a>}
            {headerWa && (
              <a className="inline-flex items-center gap-1 hover:underline" href={`https://wa.me/${headerWa}`} target="_blank" rel="noreferrer">
                <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
              </a>
            )}
            {link && <a className="hover:underline" href={link.href} target="_blank" rel="noreferrer">{link.host}</a>}
            {social && (
              <a className="inline-flex items-center gap-1 hover:underline" href={social.href} target="_blank" rel="noreferrer">
                {social.host} <ExternalLink className="h-3 w-3" />
              </a>
            )}
            <button className="inline-flex cursor-pointer items-center gap-1.5 text-muted hover:text-ink" onClick={() => setEditing(!editing)}><Pencil className="h-3.5 w-3.5" /> Edit</button>
          </p>
        </div>
        <Link className="btn btn-quiet" href={`/app/quotes/new?for=${encodeURIComponent(c.id)}`}><FileText className="h-4 w-4" /> New quote</Link>
      </div>
      {editing && <Details c={c} close={() => setEditing(false)} remove={async () => { if (confirm(`Delete ${c.name} and their quotes? This cannot be undone.`) && (await act({ type: "deleteCustomer", id: c.id }))) router.push("/app/customers"); }} />}
      {c.need && !editing && <p className="mt-6 max-w-prose text-lg leading-relaxed">{c.need}</p>}

      <div className="mt-8 border-y border-line py-5">
        <div className="grid gap-4 sm:grid-cols-3">
          <label className="label">Where things stand
            <select className="field mt-1.5" value={c.stage} onChange={(e) => void save({ stage: e.target.value })}>{STAGES.map((s) => <option key={s} value={s}>{STAGE[s]}</option>)}</select>
          </label>
          <label className="label">Worth ({state.currency})
            <input
              type="text"
              inputMode="decimal"
              className="field mt-1.5"
              value={worthText}
              placeholder="0"
              onChange={(e) => setWorthText(e.target.value)}
              onBlur={commitWorth}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  commitWorth();
                }
              }}
            />
          </label>
          <label className="label">Get back to them on
            <input type="date" className="field mt-1.5" value={c.followUp ?? ""} onChange={(e) => void save({ followUp: e.target.value || null })} />
          </label>
        </div>
        {savedNotice && <p className="mt-2 inline-flex items-center gap-1 text-xs text-accent" role="status"><Check className="h-3.5 w-3.5" /> Saved</p>}
      </div>

      {c.sequence && (
        <div className="card mt-6 flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
          <div>
            <p className="font-medium">
              Outreach sequence · Step {c.sequence.step}/3{" "}
              <span className={c.sequence.paused ? "text-muted" : "text-accent"}>
                ({c.sequence.paused ? "Paused" : "Active"})
              </span>
            </p>
            {c.sequence.nextAt && !c.sequence.paused && (
              <p className="mt-0.5 text-xs text-muted">Next follow-up scheduled for {niceDay(c.sequence.nextAt)}</p>
            )}
          </div>
          <button
            className="btn btn-quiet !px-3 !py-1.5 !text-xs"
            onClick={() => void save({ sequence: { ...c.sequence!, paused: !c.sequence!.paused } })}
          >
            {c.sequence.paused ? "Resume sequence" : "Pause sequence"}
          </button>
        </div>
      )}

      <Composer key={c.id} c={c} />

      {quotes.length > 0 && (
        <section className="mt-12">
          <h2 className="text-2xl">Quotes</h2>
          <ul className="mt-2 border-t border-line">
            {quotes.map((q) => <li key={q.id} className="border-b border-line"><Link href={`/app/quotes/${q.id}`} className="flex justify-between gap-4 py-3.5"><span className="truncate">{q.title || "Untitled quote"}</span><span className="shrink-0 text-muted">{money(total(q), q.currency)}, {q.status}</span></Link></li>)}
          </ul>
        </section>
      )}

      <section className="mt-12">
        <h2 className="text-2xl">History</h2>
        <form className="mt-3 flex gap-2" onSubmit={async (e) => { e.preventDefault(); if (await act({ type: "note", id: c.id, text: note })) setNote(""); }}>
          <input className="field" aria-label="Add a note" maxLength={1000} placeholder="Add a note, like what they said on the phone" value={note} onChange={(e) => setNote(e.target.value)} />
          <button className="btn btn-quiet shrink-0" disabled={!note.trim()}>Add</button>
        </form>
        <ul className="mt-5 space-y-4">
          {[...c.log].reverse().map((l) => <li key={l.id} className="grid gap-1 text-sm md:grid-cols-[5rem_1fr]"><span className="text-muted">{niceDay(l.at)}</span><p className="whitespace-pre-wrap break-words leading-relaxed">{l.text}</p></li>)}
        </ul>
      </section>
    </>
  );
}

/** Maya drafts, you change it and send it from your own email or phone. Then it is kept in the history. */
function Composer({ c }: { c: Customer }) {
  const { state, act, reload } = useApp();
  const [channel, setChannel] = React.useState<Channel>(() => c.draftMessage?.channel ?? (!c.email && c.phone ? "whatsapp" : "email"));
  const [intent, setIntent] = React.useState<Intent | "">("");
  const [wish, setWish] = React.useState("");
  const [draft, setDraft] = React.useState<{ subject: string; body: string } | null>(() =>
    c.draftMessage ? { subject: c.draftMessage.subject ?? "", body: c.draftMessage.body } : null
  );
  const [autoDrafted, setAutoDrafted] = React.useState(() => Boolean(c.draftMessage));
  const [busy, setBusy] = React.useState(false);
  const [sendingEmail, setSendingEmail] = React.useState(false);
  const [sentNotice, setSentNotice] = React.useState(false);
  const [copied, setCopied] = React.useState(false);
  const [error, setError] = React.useState("");
  const first = c.log.every((l) => !isOutreachLog(l));
  const due = c.followUp && c.followUp <= day();
  const emailReady = state.emailReadiness?.ready ?? state.emailConfigured;

  // If Maya finishes drafting in the background while the page is open, load it automatically.
  React.useEffect(() => {
    if (!c.draftMessage || draft) return;
    setChannel(c.draftMessage.channel);
    setDraft({ subject: c.draftMessage.subject ?? "", body: c.draftMessage.body });
    setAutoDrafted(true);
  }, [c.draftMessage, draft]);

  const write = async (chosenIntent?: Intent) => {
    const activeIntent = chosenIntent ?? (intent || undefined);
    setBusy(true);
    setError("");
    try {
      const payload: Record<string, unknown> = { type: "message", customer: c.id, wish, channel };
      if (activeIntent) payload.intent = activeIntent;
      setDraft(await request<{ subject: string; body: string }>("/api/write", payload));
      setAutoDrafted(false);
      void reload();
    } catch (err) {
      setError((err as Error).message);
    }
    setBusy(false);
  };

  const markSent = async () => {
    if (!draft || busy || sendingEmail) return;
    setBusy(true);
    const ok = await act({ type: "contacted", id: c.id, text: draft.body.slice(0, 3000) });
    if (ok) {
      setDraft(null);
      setAutoDrafted(false);
      setWish("");
      setIntent("");
    }
    setBusy(false);
  };

  const sendDirect = async () => {
    if (!draft || !c.email || busy || sendingEmail) return;
    setSendingEmail(true);
    setError("");
    const ok = await act({
      type: "sendEmail",
      customerId: c.id,
      to: c.email,
      toName: c.name,
      subject: draft.subject.trim() || `Note from ${state.business?.name || "us"}`,
      body: draft.body,
    });
    setSendingEmail(false);
    if (ok) {
      setDraft(null);
      setAutoDrafted(false);
      setWish("");
      setIntent("");
      setSentNotice(true);
      setTimeout(() => setSentNotice(false), 3000);
    }
  };

  const whatsapp = whatsappNumber(c.whatsapp || c.phone);
  const blank = draft && /\[[^\]]+\]/.test(draft.body);

  return (
    <section className="card mt-8 p-6 md:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-3xl">{c.stage === "won" ? "Bring them back" : first ? `Write to ${c.name}` : due ? "Time to follow up" : "Write again"}</h2>
        <div className="flex gap-1.5" role="group" aria-label="Channel">
          {CHANNELS.map((ch) => (
            <button
              key={ch.id}
              type="button"
              aria-pressed={channel === ch.id}
              disabled={busy}
              onClick={() => setChannel(ch.id)}
              className={`btn !px-3 !py-1.5 !text-xs ${channel === ch.id ? "" : "btn-quiet"}`}
            >
              {ch.label}
            </button>
          ))}
        </div>
      </div>

      {!draft ? (
        <div className="mt-4">
          {sentNotice && (
            <p className="mb-3 inline-flex items-center gap-1.5 text-sm text-accent" role="status">
              <Check className="h-4 w-4" /> Sent from Bullpen and logged in history
            </p>
          )}
          <div className="flex flex-wrap gap-2" role="group" aria-label="Quick intents">
            {INTENTS.map((chip) => (
              <button
                key={chip.id}
                type="button"
                disabled={busy}
                onClick={() => {
                  setIntent(chip.id);
                  void write(chip.id);
                }}
                className={`btn !px-3 !py-1.5 !text-xs ${intent === chip.id ? "" : "btn-quiet"}`}
              >
                {chip.label}
              </button>
            ))}
          </div>
          <form onSubmit={(e) => { e.preventDefault(); void write(); }} className="mt-4">
            <div className="flex flex-col gap-2 sm:flex-row">
              <input className="field" maxLength={600} aria-label="What should it say?" placeholder="Anything it should say? You can leave this empty." value={wish} onChange={(e) => setWish(e.target.value)} />
              <button className="btn btn-accent shrink-0" disabled={busy}>Have Maya write it</button>
            </div>
            {busy && <div className="mt-4"><ThinkingLoader phases={["Reading their history", "Writing"]} interval={1800} /></div>}
          </form>
        </div>
      ) : (
        <AnimatePresence>
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mt-4">
            {autoDrafted && <p className="mb-3 text-sm text-accent">Drafted automatically by Maya — ready to send</p>}
            {(channel === "email" || draft.subject) && (
              <input className="field font-medium" aria-label="Subject" value={draft.subject} onChange={(e) => setDraft({ ...draft, subject: e.target.value })} />
            )}
            <textarea className="field mt-2 leading-relaxed" rows={Math.min(16, draft.body.split("\n").length + 4)} aria-label="Message" value={draft.body} onChange={(e) => setDraft({ ...draft, body: e.target.value })} />
            {blank && <p className="mt-2 text-sm text-accent">Fill in the parts in [brackets] before you send it.</p>}
            <div className="mt-4 flex flex-wrap gap-2">
              {channel === "email" && c.email && emailReady && (
                <button className="btn btn-accent" disabled={sendingEmail || busy} onClick={sendDirect}>
                  <Send className="h-4 w-4" /> {sendingEmail ? "Sending…" : "Send email from Bullpen"}
                </button>
              )}
              {c.email && <a className="btn btn-quiet" href={`mailto:${c.email}?subject=${encodeURIComponent(draft.subject)}&body=${encodeURIComponent(draft.body)}`}><Mail className="h-4 w-4" /> Open in email</a>}
              {(whatsapp || channel === "whatsapp") && <a className="btn btn-quiet" target="_blank" rel="noreferrer" href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(draft.body)}`}><MessageCircle className="h-4 w-4" /> WhatsApp</a>}
              <button className="btn btn-quiet" onClick={async () => { await navigator.clipboard.writeText(draft.body); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>{copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {copied ? "Copied" : "Copy"}</button>
              <button className={`btn sm:ml-auto ${channel === "email" && c.email && emailReady ? "btn-quiet" : "btn-accent"}`} disabled={busy || sendingEmail} onClick={markSent}><Check className="h-4 w-4" /> {busy ? "Saving…" : "I sent it"}</button>
            </div>
            <p className="mt-3 text-sm text-muted">
              {channel === "email" && c.email && !emailReady ? (
                <>Want 1-click direct sending? <Link href="/app/outbox" className="underline underline-offset-4 hover:text-ink">Set up Outbox</Link>. </>
              ) : null}
              Once sent, we&rsquo;ll bring them back up in three days. <button className="cursor-pointer underline underline-offset-4" onClick={() => { setDraft(null); setAutoDrafted(false); }}>Start over</button>
            </p>
          </motion.div>
        </AnimatePresence>
      )}
      {error && <p className="bad mt-4" role="alert">{error}</p>}
    </section>
  );
}

function Details({ c, close, remove }: { c: Customer; close: () => void; remove: () => void }) {
  const { act } = useApp();
  const [form, setForm] = React.useState({
    name: c.name,
    email: c.email,
    phone: c.phone,
    whatsapp: c.whatsapp ?? "",
    link: c.link,
    social: c.social ?? "",
    need: c.need,
  });
  const field = (key: "name" | "email" | "phone" | "whatsapp" | "link" | "social", label: string, placeholder = "") => (
    <label className="label">{label}<input className="field mt-1.5" value={form[key]} placeholder={placeholder} onChange={(e) => setForm({ ...form, [key]: e.target.value })} /></label>
  );
  const normUrl = (raw: string) => {
    const t = raw.trim();
    return t ? (/^https?:\/\//i.test(t) ? t : `https://${t}`) : "";
  };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      await act({
        type: "saveCustomer",
        id: c.id,
        patch: {
          ...form,
          link: normUrl(form.link),
          social: normUrl(form.social),
        },
      })
    ) {
      close();
    }
  };
  return (
    <form className="card mt-6 space-y-4 p-6" onSubmit={submit}>
      <div className="grid gap-4 sm:grid-cols-2">
        {field("name", "Name")}
        {field("email", "Email")}
        {field("phone", "Phone")}
        {field("whatsapp", "WhatsApp", "+15125550192 or https://wa.me/...")}
        {field("link", "Website / Link", "https://example.com")}
        {field("social", "Social profile", "https://instagram.com/...")}
      </div>
      <label className="label">What they want<textarea rows={3} className="field mt-1.5" value={form.need} onChange={(e) => setForm({ ...form, need: e.target.value })} /></label>
      <div className="flex gap-2"><button className="btn">Save</button><button type="button" className="btn btn-quiet" onClick={close}>Cancel</button><button type="button" className="ml-auto cursor-pointer text-sm text-muted underline underline-offset-4" onClick={remove}>Delete</button></div>
    </form>
  );
}
