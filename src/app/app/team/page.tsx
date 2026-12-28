"use client";

import * as React from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { ArrowRight, ArrowUp, BookmarkPlus, Check, Copy, ExternalLink, Send, Square, Trash2 } from "lucide-react";
import { useApp } from "@/components/app";
import { ThinkingLoader } from "@/components/affect/thinking-loader";
import { enter, spring } from "@/components/fx";
import { Markdown } from "@/components/Markdown";
import { TaskCard } from "@/components/task-card";
import { tablistKeyDown } from "@/lib/a11y";
import { money } from "@/lib/money";
import type { AgentId, ChatArtifact, Prospect } from "@/lib/state";
import { agent, startersFor, TEAM } from "@/lib/team";

const VALID_AGENTS = new Set<AgentId>(["elena", "marcus", "sam", "maya"]);
const AGENT_IDS: readonly AgentId[] = TEAM.map((a) => a.id);

function safeHref(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  try {
    return new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`).href;
  } catch {
    return "";
  }
}

export default function Team() {
  const { state, act, reload } = useApp();
  const [who, setWho] = React.useState<AgentId>("elena");
  const [draft, setDraft] = React.useState("");
  const [clearing, setClearing] = React.useState(false);
  const [live, setLive] = React.useState<{
    agent: AgentId;
    you: string;
    reply: string;
    status: string;
    artifacts: ChatArtifact[];
  } | null>(null);
  const [error, setError] = React.useState("");
  const end = React.useRef<HTMLDivElement>(null);
  const inputRef = React.useRef<HTMLTextAreaElement>(null);
  const abortRef = React.useRef<AbortController | null>(null);
  const autoSentRef = React.useRef(false);
  const me = agent(who);
  const messages = state.messages.filter((m) => m.agent === who);
  const starters = startersFor(who, state.mode, Boolean(state.site));

  const stop = () => {
    abortRef.current?.abort();
    abortRef.current = null;
  };

  const clearThread = async () => {
    if (!messages.length || clearing || live) return;
    if (!confirm(`Clear your chat history with ${me.name}?`)) return;
    setClearing(true);
    await act({ type: "clearChat", agent: who });
    setClearing(false);
  };

  const send = React.useCallback(async (text: string, agentOverride?: AgentId) => {
    if (!text.trim() || live) return;
    const targetAgent = agentOverride ?? who;
    setDraft("");
    setError("");
    setLive({ agent: targetAgent, you: text, reply: "", status: "", artifacts: [] });
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ agent: targetAgent, text }),
        signal: controller.signal,
      });
      if (!res.ok || !res.body) throw new Error((await res.json().catch(() => null))?.error || "Could not send.");
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let finished = false;
      for (;;) {
        const { done, value } = await reader.read();
        buffer += decoder.decode(value ?? new Uint8Array(), { stream: !done });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines.filter(Boolean)) {
          const event = JSON.parse(line) as {
            delta?: string;
            status?: string;
            artifact?: ChatArtifact;
            done?: boolean;
            error?: string;
          };
          if (event.error) throw new Error(event.error);
          if (event.done) finished = true;
          if (event.status) setLive((l) => l && { ...l, status: event.status! });
          if (event.delta) setLive((l) => l && { ...l, reply: l.reply + event.delta });
          if (event.artifact) setLive((l) => l && { ...l, artifacts: [...l.artifacts, event.artifact!] });
        }
        if (done) break;
      }
      if (!finished) throw new Error("The reply was cut off. Please try again.");
      await reload();
    } catch (err) {
      if ((err as Error).name === "AbortError") {
        setError("Stopped.");
      } else {
        setError((err as Error).message);
        setDraft(text);
      }
    } finally {
      abortRef.current = null;
      setLive(null);
    }
  }, [live, who, reload]);

  // Read ?agent=&prompt=&auto=1 query params on mount to preselect agent, prefill, or auto-send once.
  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const a = params.get("agent") as AgentId | null;
    const p = params.get("prompt");
    const auto = params.get("auto") === "1";
    const resolvedAgent: AgentId = a && VALID_AGENTS.has(a) ? a : "elena";
    if (a && VALID_AGENTS.has(a)) setWho(a);
    if (p && auto && !autoSentRef.current) {
      autoSentRef.current = true;
      window.history.replaceState({}, "", "/app/team");
      void send(p, resolvedAgent);
      return;
    }
    if (p) {
      setDraft(p);
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Auto-grow textarea to match content up to 160px.
  React.useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [draft]);

  React.useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [who, messages.length, live?.reply, live?.status, live?.artifacts.length]);

  const showLive = live?.agent === who;
  const replyingElsewhere = Boolean(live && live.agent !== who);

  return (
    <div className="flex h-[calc(100dvh-15rem)] flex-col md:h-[calc(100dvh-6rem)]">
      <h1 className="sr-only">Team</h1>
      <div className="grid grid-cols-4 gap-2 md:gap-3" role="tablist" aria-label="Specialists">
        {TEAM.map((a, i) => (
          <motion.button
            key={a.id}
            id={`team-tab-${a.id}`}
            {...enter(i)}
            whileTap={{ scale: 0.98 }}
            role="tab"
            tabIndex={who === a.id ? 0 : -1}
            aria-selected={who === a.id}
            aria-controls={`team-panel-${a.id}`}
            onClick={() => setWho(a.id)}
            onKeyDown={(e) => tablistKeyDown(e, AGENT_IDS, who, setWho)}
            className="card cursor-pointer px-1 py-3 text-center"
          >
            {who === a.id && <motion.span layoutId="who" transition={spring} className="absolute inset-0 rounded-[inherit] border border-ink" />}
            <span className={`font-display relative block text-xl ${who === a.id ? "text-ink" : "text-muted"}`}>{a.name}</span>
            <span className="relative block text-xs text-muted">{a.role}</span>
          </motion.button>
        ))}
      </div>

      {messages.length > 0 && (
        <div className="mt-2 flex items-center justify-end">
          <button
            type="button"
            disabled={clearing || Boolean(live)}
            onClick={clearThread}
            className="inline-flex cursor-pointer items-center gap-1 text-xs text-muted hover:text-ink disabled:opacity-40"
          >
            <Trash2 className="h-3 w-3" /> {clearing ? "Clearing…" : "Clear thread"}
          </button>
        </div>
      )}

      <div
        id={`team-panel-${who}`}
        role="tabpanel"
        aria-labelledby={`team-tab-${who}`}
        className="mt-2 min-h-0 flex-1 overflow-y-auto"
      >
        {messages.length === 0 && !showLive && (
          <motion.div key={who} {...enter()} className="py-10 text-center">
            <p className="font-display text-4xl">Ask {me.name}</p>
            <p className="mt-2 text-muted">{me.does}</p>
            <div className="mt-6 flex flex-wrap justify-center gap-2">
              {starters.map((s, i) => (
                <motion.button key={s} {...enter(i + 2)} className="btn btn-quiet" disabled={Boolean(live)} onClick={() => send(s)}>
                  {s}
                </motion.button>
              ))}
            </div>
          </motion.div>
        )}
        <div className="flex flex-col gap-3 pb-2">
          {messages.map((m) => {
            const task = m.taskId ? state.tasks.find((t) => t.id === m.taskId) : undefined;
            return (
              <React.Fragment key={m.id}>
                <Bubble you={m.from === "you"} text={m.text} />
                {m.artifact && <ArtifactCard artifact={m.artifact} />}
                {task && <TaskCard task={task} />}
              </React.Fragment>
            );
          })}
          {showLive && (
            <>
              <Bubble you text={live.you} />
              {live.reply ? <Bubble text={live.reply} /> : (
                <div className="self-start space-y-1">
                  <ThinkingLoader phases={[`${me.name} is thinking`, "Writing a reply"]} />
                  {live.status && <p className="busy text-xs">{live.status}</p>}
                </div>
              )}
              {live.reply && live.status && <p className="busy self-start text-xs">{live.status}</p>}
              {live.artifacts.map((art, idx) => <ArtifactCard key={idx} artifact={art} />)}
            </>
          )}
          <div ref={end} />
        </div>
      </div>

      {replyingElsewhere && live && (
        <div className="mb-2 flex items-center justify-between rounded border border-line bg-surface px-3 py-2 text-xs" role="status">
          <span className="busy">{live.status || `${agent(live.agent).name} is replying…`}</span>
          <button type="button" className="cursor-pointer text-label underline underline-offset-4 hover:text-ink" onClick={() => setWho(live.agent)}>
            View {agent(live.agent).name}
          </button>
        </div>
      )}

      {error && <p className="bad mb-2" role="alert">{error}</p>}
      <form className="card flex items-end gap-2 p-1.5 pl-4 focus-within:!border-ink" onSubmit={(e) => { e.preventDefault(); void send(draft); }}>
        <textarea
          ref={inputRef}
          aria-label={`Message ${me.name}`}
          rows={1}
          value={draft}
          placeholder={`Message ${me.name}…`}
          className="max-h-40 flex-1 resize-none bg-transparent py-2.5 outline-none"
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void send(draft);
            }
          }}
        />
        {live ? (
          <button type="button" className="btn btn-quiet h-10 shrink-0 !px-3" aria-label="Stop" onClick={stop}>
            <Square className="h-3.5 w-3.5" /> Stop
          </button>
        ) : (
          <button className="btn h-10 w-10 !p-0" aria-label="Send" disabled={!draft.trim()}><ArrowUp className="h-5 w-5" /></button>
        )}
      </form>
    </div>
  );
}

function Bubble({ you = false, text }: { you?: boolean; text: string }) {
  return (
    <motion.div initial={{ opacity: 0, y: 14, scale: 0.94 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={spring} style={{ originX: you ? 1 : 0, originY: 1 }}
      className={`max-w-[85%] rounded-lg px-4 py-3 leading-relaxed ${you ? "self-end whitespace-pre-wrap bg-ink text-night" : "card self-start"}`}>
      {you ? text : <Markdown text={text} />}
    </motion.div>
  );
}

function ArtifactCard({ artifact }: { artifact: ChatArtifact }) {
  const { state, act } = useApp();
  const [busy, setBusy] = React.useState(false);
  const [done, setDone] = React.useState(false);
  const [savedDraft, setSavedDraft] = React.useState(false);
  const [copied, setCopied] = React.useState(false);
  const emailReady = state.emailReadiness?.ready ?? state.emailConfigured;

  if (artifact.type === "page_draft") {
    const d = artifact.draft;
    const apply = async () => {
      setBusy(true);
      const ok = await act({ type: "applyPageDraft", page: d });
      if (ok) setDone(true);
      setBusy(false);
    };
    return (
      <motion.div {...enter()} className="card w-full max-w-[92%] self-start p-5">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-xs text-accent">Website draft from Sam</p>
          {d.theme && <span className="rounded border border-line px-1.5 py-0.5 text-[10px] text-muted">{d.theme}</span>}
          {d.badge && <span className="truncate text-xs text-muted">· {d.badge}</span>}
        </div>
        <h3 className="mt-1 text-2xl leading-snug">{d.headline}</h3>
        {d.subheadline && <p className="mt-1 text-sm text-label">{d.subheadline}</p>}
        {d.points?.length > 0 && (
          <ul className="mt-3 space-y-1 text-sm text-label">
            {d.points.filter(Boolean).map((pt, i) => <li key={i}>• {pt}</li>)}
          </ul>
        )}
        {d.steps && d.steps.length > 0 && (
          <div className="mt-3 border-t border-line pt-2.5 text-xs text-muted">
            <span className="font-medium text-label">Steps:</span>{" "}
            {d.steps.map((s, i) => `${i + 1}. ${s.title}`).join(" → ")}
          </div>
        )}
        {d.packages && d.packages.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-2 text-xs">
            {d.packages.map((pkg, i) => (
              <span key={i} className="rounded border border-line bg-night/50 px-2 py-1 text-label">
                {pkg.name}: <span className="font-medium text-ink">{pkg.price}</span>
              </span>
            ))}
          </div>
        )}
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
          {d.price && <span>Price: <span className="text-ink">{d.price}</span></span>}
          {d.button && <span>CTA: <span className="text-ink">{d.button}</span></span>}
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <button className="btn btn-accent" disabled={busy || done} onClick={apply}>
            {done ? <><Check className="h-4 w-4" /> Applied to Website</> : busy ? "Applying…" : "Apply to Website"}
          </button>
          <Link className="btn btn-quiet" href="/app/website">Open Website <ArrowRight className="h-4 w-4" /></Link>
        </div>
      </motion.div>
    );
  }

  if (artifact.type === "quote_created") {
    return (
      <motion.div {...enter()} className="card w-full max-w-[90%] self-start p-5">
        <p className="text-xs text-accent">Draft quote created by Elena</p>
        <div className="mt-1 flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-2xl leading-snug">{artifact.title || "Untitled quote"}</h3>
          <span className="font-display text-2xl tabular-nums">{money(artifact.total, artifact.currency ?? state.currency)}</span>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link className="btn btn-accent" href={`/app/quotes/${artifact.quoteId}`}>
            Open draft quote <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </motion.div>
    );
  }

  if (artifact.type === "outreach_draft") {
    const channelLabel = { email: "Email", whatsapp: "WhatsApp", dm: "DM" }[artifact.channel] ?? artifact.channel;
    const customer = artifact.customerId
      ? state.customers.find((c) => c.id === artifact.customerId)
      : artifact.customerName
        ? state.customers.find((c) => c.name.toLowerCase() === artifact.customerName!.toLowerCase())
        : undefined;
    const canSendNow = Boolean(customer?.email && emailReady && artifact.channel === "email");

    const sendNow = async () => {
      if (!customer?.email || busy || done) return;
      setBusy(true);
      const ok = await act({
        type: "sendEmail",
        customerId: customer.id,
        to: customer.email,
        toName: customer.name,
        subject: artifact.subject?.trim() || `Note from ${state.business?.name || "us"}`,
        body: artifact.body,
      });
      if (ok) setDone(true);
      setBusy(false);
    };

    const saveDraftToCustomer = async () => {
      if (!customer || busy || savedDraft) return;
      setBusy(true);
      const ok = await act({
        type: "saveCustomer",
        id: customer.id,
        patch: {
          draftMessage: {
            channel: artifact.channel,
            subject: artifact.subject || "",
            body: artifact.body,
            createdAt: new Date().toISOString(),
          },
        },
      });
      if (ok) setSavedDraft(true);
      setBusy(false);
    };

    return (
      <motion.div {...enter()} className="card w-full max-w-[90%] self-start p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-accent">
            Outreach draft · {channelLabel}{customer ? ` · ${customer.name}` : artifact.customerName ? ` · ${artifact.customerName}` : ""}
          </p>
        </div>
        {artifact.subject && <p className="mt-2 text-sm font-medium">{artifact.subject}</p>}
        <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-label">{artifact.body}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {canSendNow && (
            <button className="btn btn-accent" disabled={busy || done} onClick={sendNow}>
              {done ? <><Check className="h-4 w-4" /> Sent</> : <><Send className="h-4 w-4" /> {busy ? "Sending…" : "Send email now"}</>}
            </button>
          )}
          {customer && (
            <button className="btn btn-quiet" disabled={busy || savedDraft} onClick={saveDraftToCustomer}>
              {savedDraft ? <><Check className="h-4 w-4" /> Saved to customer</> : <><BookmarkPlus className="h-4 w-4" /> Save draft to customer</>}
            </button>
          )}
          <button
            className={`btn ${canSendNow ? "btn-quiet" : ""}`}
            onClick={async () => {
              await navigator.clipboard.writeText(artifact.body);
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            }}
          >
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {copied ? "Copied" : "Copy"}
          </button>
          {customer && (
            <Link className="btn btn-quiet" href={`/app/customers/${customer.id}`}>
              Open customer <ArrowRight className="h-4 w-4" />
            </Link>
          )}
        </div>
      </motion.div>
    );
  }

  if (artifact.type === "prospects_found") {
    const savedLinks = new Set(state.customers.map((c) => c.link).filter(Boolean));
    const unsaved = artifact.prospects.filter((p) => !savedLinks.has(p.link));
    const toPerson = (p: Prospect) => ({
      name: p.name.slice(0, 120),
      email: p.email.slice(0, 200),
      phone: p.phone.slice(0, 40),
      link: safeHref(p.link),
      whatsapp: p.whatsapp ?? "",
      social: p.social ?? "",
      mxValid: p.mxValid,
      need: (p.opener ? `${p.why} — Opener: ${p.opener}` : p.why).slice(0, 400),
    });
    const saveAll = async () => {
      if (!unsaved.length) return;
      setBusy(true);
      const ok = await act({ type: "addCustomers", source: "search", people: unsaved.map(toPerson) });
      if (ok) setDone(true);
      setBusy(false);
    };
    return (
      <motion.div {...enter()} className="card w-full max-w-[95%] self-start p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-accent">Verified prospects from Marcus ({artifact.prospects.length})</p>
          {unsaved.length > 0 && !done ? (
            <button className="btn btn-accent !py-1.5 !text-xs" disabled={busy} onClick={saveAll}>
              {busy ? "Saving…" : `Save all to Customers (${unsaved.length})`}
            </button>
          ) : (
            <span className="inline-flex items-center gap-1 text-xs text-accent"><Check className="h-3.5 w-3.5" /> Saved to Customers</span>
          )}
        </div>
        <ul className="mt-3 border-t border-line">
          {artifact.prospects.map((p, i) => {
            const href = safeHref(p.link);
            return (
              <li key={p.link || `${p.name}-${i}`} className="border-b border-line py-3 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  {href ? (
                    <a href={href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 font-medium hover:underline">
                      {p.name} <ExternalLink className="h-3.5 w-3.5 text-muted" />
                    </a>
                  ) : (
                    <p className="font-medium">{p.name}</p>
                  )}
                  {p.mxValid && <span className="rounded border border-accent/40 px-1.5 py-0.5 text-[10px] text-accent">Verified MX</span>}
                </div>
                <p className="mt-0.5 text-label">{p.why}</p>
                {p.opener && <p className="mt-1 text-xs text-muted">Opener: {p.opener}</p>}
                <p className="mt-0.5 text-xs text-muted">{[p.email, p.phone].filter(Boolean).join(", ") || "Website verified"}</p>
              </li>
            );
          })}
        </ul>
        <div className="mt-3">
          <Link className="btn btn-quiet !py-1.5 !text-xs" href="/app/customers">Open Customers <ArrowRight className="h-3.5 w-3.5" /></Link>
        </div>
      </motion.div>
    );
  }

  return null;
}
