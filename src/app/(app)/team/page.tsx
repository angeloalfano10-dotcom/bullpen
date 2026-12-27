"use client";

import * as React from "react";
import { motion } from "motion/react";
import { ArrowUp } from "lucide-react";
import { useApp } from "@/components/app";
import { enter, spring } from "@/components/fx";
import { Markdown } from "@/components/Markdown";
import { TaskCard } from "@/components/task-card";
import type { AgentId } from "@/lib/state";
import { agent, TEAM } from "@/lib/team";

const TINT: Record<AgentId, string> = { elena: "#e2b96f", marcus: "#8fb0ff", sam: "#c9a0ff", maya: "#6fe0a8" };

export default function Team() {
  const { state, reload } = useApp();
  const [who, setWho] = React.useState<AgentId>("elena");
  const [draft, setDraft] = React.useState("");
  const [live, setLive] = React.useState<{ agent: AgentId; you: string; reply: string } | null>(null);
  const [error, setError] = React.useState("");
  const end = React.useRef<HTMLDivElement>(null);
  const me = agent(who);
  const messages = state.messages.filter((m) => m.agent === who);

  React.useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [who, messages.length, live?.reply]);

  const send = async (text: string) => {
    if (!text.trim() || live) return;
    setDraft("");
    setError("");
    setLive({ agent: who, you: text, reply: "" });
    try {
      const res = await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ agent: who, text }) });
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
          const event = JSON.parse(line) as { delta?: string; done?: boolean; error?: string };
          if (event.error) throw new Error(event.error);
          if (event.done) finished = true;
          if (event.delta) setLive((l) => l && { ...l, reply: l.reply + event.delta });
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
  };

  const showLive = live?.agent === who;

  return (
    <div className="flex h-[calc(100dvh-15rem)] flex-col md:h-[calc(100dvh-6rem)]">
      <h1 className="sr-only">Team</h1>
      <div className="grid grid-cols-4 gap-2 md:gap-3" role="tablist">
        {TEAM.map((a, i) => (
          <motion.button key={a.id} {...enter(i)} whileHover={{ y: -4 }} whileTap={{ scale: 0.96 }} role="tab" aria-selected={who === a.id} onClick={() => setWho(a.id)} className="card cursor-pointer px-1 py-3 text-center">
            {who === a.id && <motion.span layoutId="who" transition={spring} className="absolute inset-0 rounded-[inherit] border" style={{ borderColor: TINT[a.id], boxShadow: `0 0 34px -10px ${TINT[a.id]}, inset 0 0 30px -18px ${TINT[a.id]}` }} />}
            <span className="relative mx-auto flex h-11 w-11 items-center justify-center">
              {who === a.id && <motion.span className="absolute inset-0 rounded-full" style={{ background: TINT[a.id] }} animate={{ scale: [1, 1.5], opacity: [0.45, 0] }} transition={{ duration: live ? 0.9 : 2.4, repeat: Infinity }} />}
              <span className="font-display relative flex h-11 w-11 items-center justify-center rounded-full text-xl text-[#0b0b0f]" style={{ background: `radial-gradient(circle at 30% 25%, #fff, ${TINT[a.id]} 55%, ${TINT[a.id]}88)` }}>{a.name[0]}</span>
            </span>
            <span className="font-display relative mt-1.5 block text-lg">{a.name}</span>
            <span className="relative block text-xs text-muted">{a.role}</span>
          </motion.button>
        ))}
      </div>

      <div className="mt-4 min-h-0 flex-1 overflow-y-auto">
        {messages.length === 0 && !showLive && (
          <motion.div key={who} {...enter()} className="py-10 text-center">
            <p className="font-display title text-4xl">Ask {me.name}</p>
            <p className="mt-2 text-muted">{me.does}</p>
            <div className="mt-6 flex flex-wrap justify-center gap-2">
              {me.starters.map((s, i) => <motion.button key={s} {...enter(i + 2)} className="btn btn-quiet" disabled={Boolean(live)} onClick={() => send(s)}>{s}</motion.button>)}
            </div>
          </motion.div>
        )}
        <div className="flex flex-col gap-3 pb-2">
          {messages.map((m) => {
            const task = m.taskId ? state.tasks.find((t) => t.id === m.taskId) : undefined;
            return (
              <React.Fragment key={m.id}>
                <Bubble you={m.from === "you"} text={m.text} />
                {task && <TaskCard task={task} />}
              </React.Fragment>
            );
          })}
          {showLive && (
            <>
              <Bubble you text={live.you} />
              {live.reply ? <Bubble text={live.reply} /> : (
                <div className="flex gap-1.5 self-start px-2 py-3" aria-label={`${me.name} is typing`}>
                  {[0, 1, 2].map((i) => <motion.span key={i} className="h-2 w-2 rounded-full" style={{ background: TINT[who] }} animate={{ y: [0, -7, 0], opacity: [0.4, 1, 0.4] }} transition={{ duration: 0.8, repeat: Infinity, delay: i * 0.12 }} />)}
                </div>
              )}
            </>
          )}
          <div ref={end} />
        </div>
      </div>

      {error && <p className="bad mb-2" role="alert">{error}</p>}
      <form className="card flex items-end gap-2 !rounded-full p-1.5 pl-4 focus-within:!border-gold" onSubmit={(e) => { e.preventDefault(); void send(draft); }}>
        <textarea aria-label={`Message ${me.name}`} rows={1} value={draft} placeholder={`Message ${me.name}…`} className="max-h-32 flex-1 resize-none bg-transparent py-2.5 outline-none"
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(draft); } }} />
        <button className="btn h-11 w-11 !p-0" aria-label="Send" disabled={!draft.trim() || Boolean(live)}><ArrowUp className="h-5 w-5" /></button>
      </form>
    </div>
  );
}

function Bubble({ you = false, text }: { you?: boolean; text: string }) {
  return (
    <motion.div initial={{ opacity: 0, y: 14, scale: 0.94 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={spring} style={{ originX: you ? 1 : 0, originY: 1 }}
      className={`max-w-[85%] rounded-3xl px-5 py-3 leading-relaxed ${you ? "self-end rounded-br-md bg-gradient-to-br from-[#f6dca6] to-[#cf9f55] whitespace-pre-wrap text-[#191105]" : "card self-start !rounded-bl-md"}`}>
      {you ? text : <Markdown text={text} />}
    </motion.div>
  );
}
