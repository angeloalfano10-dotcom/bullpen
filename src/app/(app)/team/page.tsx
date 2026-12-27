"use client";

import * as React from "react";
import { ArrowUp } from "lucide-react";
import { useApp } from "@/components/app";
import { Markdown } from "@/components/Markdown";
import { TaskCard } from "@/components/task-card";
import type { AgentId } from "@/lib/state";
import { agent, TEAM } from "@/lib/team";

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
    <div className="flex h-[calc(100dvh-14rem)] flex-col md:h-[calc(100dvh-5rem)]">
      <h1 className="sr-only">Team</h1>
      <div className="grid grid-cols-4 gap-2" role="tablist">
        {TEAM.map((a) => (
          <button key={a.id} role="tab" aria-selected={who === a.id} onClick={() => setWho(a.id)}
            className={`card cursor-pointer px-2 py-2.5 text-center transition-colors ${who === a.id ? "!border-ink !bg-ink text-white" : "hover:border-ink"}`}>
            <span className="font-display block text-lg">{a.name}</span>
            <span className="block text-xs opacity-70">{a.role}</span>
          </button>
        ))}
      </div>

      <div className="mt-4 min-h-0 flex-1 overflow-y-auto">
        {messages.length === 0 && !showLive && (
          <div className="rise py-10 text-center">
            <p className="font-display text-3xl">Ask {me.name}</p>
            <p className="mt-2 text-muted">{me.does}</p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              {me.starters.map((s) => <button key={s} className="btn btn-quiet" disabled={Boolean(live)} onClick={() => send(s)}>{s}</button>)}
            </div>
          </div>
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
              {live.reply ? <Bubble text={live.reply} /> : <p className="busy text-sm">{me.name} is typing…</p>}
            </>
          )}
          <div ref={end} />
        </div>
      </div>

      {error && <p className="bad mb-2" role="alert">{error}</p>}
      <form className="card flex items-end gap-2 p-2" onSubmit={(e) => { e.preventDefault(); void send(draft); }}>
        <textarea aria-label={`Message ${me.name}`} rows={1} value={draft} placeholder={`Message ${me.name}…`}
          className="max-h-32 flex-1 resize-none bg-transparent px-2 py-2 outline-none"
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(draft); } }} />
        <button className="btn !px-3" aria-label="Send" disabled={!draft.trim() || Boolean(live)}><ArrowUp className="h-4 w-4" /></button>
      </form>
    </div>
  );
}

function Bubble({ you = false, text }: { you?: boolean; text: string }) {
  return (
    <div className={`rise max-w-[85%] rounded-xl px-4 py-2.5 leading-relaxed ${you ? "self-end bg-ink whitespace-pre-wrap text-white" : "card self-start"}`}>
      {you ? text : <Markdown text={text} />}
    </div>
  );
}
