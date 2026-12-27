"use client";

import * as React from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { ArrowRight, ArrowUp, Check, Copy, ExternalLink } from "lucide-react";
import { useApp } from "@/components/app";
import { ThinkingLoader } from "@/components/affect/thinking-loader";
import { enter, spring } from "@/components/fx";
import { Markdown } from "@/components/Markdown";
import { TaskCard } from "@/components/task-card";
import { money } from "@/lib/money";
import type { AgentId, ChatArtifact, Mode, Prospect } from "@/lib/state";
import { agent, TEAM } from "@/lib/team";

const VALID_AGENTS = new Set<AgentId>(["elena", "marcus", "sam", "maya"]);

function startersFor(id: AgentId, mode: Mode, hasSite: boolean): string[] {
  if (mode === "start") {
    return {
      elena: [
        "Package my offer into a clear starter price",
        "Draft a quote for my first paying client",
        "What should I charge for my first 5 sales?",
      ],
      marcus: [
        "Find 8 real businesses I can pitch this week",
        "Who are my main competitors and what do they charge?",
        "Where do my ideal buyers hang out?",
      ],
      sam: [
        "Draft sharper copy for my launch page",
        "Make my headline clear in 5 seconds",
        "What proof should I show before I have testimonials?",
      ],
      maya: [
        "Write a short cold outreach message",
        "Write a friendly WhatsApp intro",
        "How do I handle 'you're new, why should I trust you?'",
      ],
    }[id];
  }
  return {
    elena: [
      "What should I fix first to grow faster?",
      "Is my pricing leaving money on the table?",
      "Draft a quote for a higher-value package",
    ],
    marcus: [
      "Find 8 new prospects I haven't contacted",
      "Research what competitors charge right now",
      "Where can I find higher-value customers?",
    ],
    sam: hasSite
      ? [
          "What's hurting conversions on my website?",
          "Draft a stronger headline & points for my page",
          "Rewrite my opening line to get more enquiries",
        ]
      : [
          "Draft a stronger headline & points for my page",
          "Rewrite my opening line to get more enquiries",
          "What should my page say first?",
        ],
    maya: [
      "Follow up on a quote that went quiet",
      "Win back an old customer",
      "Handle “it's too expensive”",
    ],
  }[id];
}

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
  const { state, reload } = useApp();
  const [who, setWho] = React.useState<AgentId>("elena");
  const [draft, setDraft] = React.useState("");
  const [live, setLive] = React.useState<{ agent: AgentId; you: string; reply: string; artifacts: ChatArtifact[] } | null>(null);
  const [error, setError] = React.useState("");
  const end = React.useRef<HTMLDivElement>(null);
  const inputRef = React.useRef<HTMLTextAreaElement>(null);
  const autoSentRef = React.useRef(false);
  const me = agent(who);
  const messages = state.messages.filter((m) => m.agent === who);
  const starters = startersFor(who, state.mode, Boolean(state.site));

  const send = React.useCallback(async (text: string, agentOverride?: AgentId) => {
    if (!text.trim() || live) return;
    const targetAgent = agentOverride ?? who;
    setDraft("");
    setError("");
    setLive({ agent: targetAgent, you: text, reply: "", artifacts: [] });
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ agent: targetAgent, text }),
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
          const event = JSON.parse(line) as { delta?: string; artifact?: ChatArtifact; done?: boolean; error?: string };
          if (event.error) throw new Error(event.error);
          if (event.done) finished = true;
          if (event.delta) setLive((l) => l && { ...l, reply: l.reply + event.delta });
          if (event.artifact) setLive((l) => l && { ...l, artifacts: [...l.artifacts, event.artifact!] });
        }
        if (done) break;
      }
      if (!finished) throw new Error("The reply was cut off. Please try again.");
      await reload();
    } catch (err) {
      setError((err as Error).message);
      setDraft(text);
    }
    setLive(null);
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
  }, [who, messages.length, live?.reply, live?.artifacts.length]);

  const showLive = live?.agent === who;
  const replyingElsewhere = Boolean(live && live.agent !== who);

  return (
    <div className="flex h-[calc(100dvh-15rem)] flex-col md:h-[calc(100dvh-6rem)]">
      <h1 className="sr-only">Team</h1>
      <div className="grid grid-cols-4 gap-2 md:gap-3" role="tablist">
        {TEAM.map((a, i) => (
          <motion.button key={a.id} {...enter(i)} whileTap={{ scale: 0.98 }} role="tab" aria-selected={who === a.id} onClick={() => setWho(a.id)} className="card cursor-pointer px-1 py-3 text-center">
            {who === a.id && <motion.span layoutId="who" transition={spring} className="absolute inset-0 rounded-[inherit] border border-ink" />}
            <span className={`font-display relative block text-xl ${who === a.id ? "text-ink" : "text-muted"}`}>{a.name}</span>
            <span className="relative block text-xs text-muted">{a.role}</span>
          </motion.button>
        ))}
      </div>

      <div className="mt-4 min-h-0 flex-1 overflow-y-auto">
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
                <ThinkingLoader className="self-start" phases={[`${me.name} is thinking`, "Writing a reply"]} />
              )}
              {live.artifacts.map((art, idx) => <ArtifactCard key={idx} artifact={art} />)}
            </>
          )}
          <div ref={end} />
        </div>
      </div>

      {replyingElsewhere && live && (
        <div className="mb-2 flex items-center justify-between rounded border border-line bg-surface px-3 py-2 text-xs" role="status">
          <span className="busy">{agent(live.agent).name} is replying…</span>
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
        <button className="btn h-10 w-10 !p-0" aria-label="Send" disabled={!draft.trim() || Boolean(live)}><ArrowUp className="h-5 w-5" /></button>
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
  const [copied, setCopied] = React.useState(false);

  if (artifact.type === "page_draft") {
    const d = artifact.draft;
    const apply = async () => {
      setBusy(true);
      const ok = await act({ type: "applyPageDraft", page: d });
      if (ok) setDone(true);
      setBusy(false);
    };
    return (
      <motion.div {...enter()} className="card w-full max-w-[90%] self-start p-5">
        <p className="text-xs text-accent">Page draft from Sam</p>
        <h3 className="mt-1 text-2xl leading-snug">{d.headline}</h3>
        {d.subheadline && <p className="mt-1 text-sm text-label">{d.subheadline}</p>}
        {d.points?.length > 0 && (
          <ul className="mt-3 space-y-1 text-sm text-label">
            {d.points.filter(Boolean).map((pt, i) => <li key={i}>• {pt}</li>)}
          </ul>
        )}
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
          {d.price && <span>Price: <span className="text-ink">{d.price}</span></span>}
          {d.button && <span>CTA: <span className="text-ink">{d.button}</span></span>}
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <button className="btn btn-accent" disabled={busy || done} onClick={apply}>
            {done ? <><Check className="h-4 w-4" /> Applied to Page</> : busy ? "Applying…" : "Apply to Page"}
          </button>
          <Link className="btn btn-quiet" href="/app/website">Open Page <ArrowRight className="h-4 w-4" /></Link>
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
    return (
      <motion.div {...enter()} className="card w-full max-w-[90%] self-start p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-accent">Outreach draft · {channelLabel}{artifact.customerName ? ` · ${artifact.customerName}` : ""}</p>
        </div>
        {artifact.subject && <p className="mt-2 text-sm font-medium">{artifact.subject}</p>}
        <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-label">{artifact.body}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            className="btn"
            onClick={async () => {
              await navigator.clipboard.writeText(artifact.body);
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            }}
          >
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {copied ? "Copied" : "Copy"}
          </button>
          {artifact.customerId && (
            <Link className="btn btn-quiet" href={`/app/customers/${artifact.customerId}`}>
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
                {href ? (
                  <a href={href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 font-medium hover:underline">
                    {p.name} <ExternalLink className="h-3.5 w-3.5 text-muted" />
                  </a>
                ) : (
                  <p className="font-medium">{p.name}</p>
                )}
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
