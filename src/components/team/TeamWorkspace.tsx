"use client";

import * as React from "react";
import { AlertCircle, ArrowUp, KeyRound } from "lucide-react";
import { AppShell, type ShellCompany } from "@/components/layout";
import { Button, Skeleton, Toggle, ToastProvider, useToast } from "@/components/ui";
import { Markdown } from "@/components/ui/Markdown";
import { Avatar } from "./Avatar";
import { cx } from "@/components/ui/cx";
import { AgentSettings } from "./AgentSettings";
import { getPlainRoleLabel } from "./agentColors";
import { ProposalCard, TaskResultCard } from "./WorkCards";
import type { Agent, ApprovalCard, ChatMessage, Company, Nightshift, Task } from "@/types/polsia";

type View = "chat" | "work" | "settings";

const STARTERS: Record<string, string[]> = {
  cofounder: ["What should I do today to get a paying customer?", "Poke holes in my current offer"],
  research: ["Who should I sell to first, and where do I find them?", "How do competitors price this?"],
  engineering: ["Write the copy for my landing page", "What is the simplest version I can ship this week?"],
  growth: ["Draft 3 short outreach messages", "Plan a week of posts"],
  support: ["Draft a follow-up for a quiet lead", "Write answers to the questions buyers will ask"],
  finance: ["Is my pricing enough to make money?", "What should I track each week?"],
};

async function api<T>(url: string, init?: { method: string; body: unknown }): Promise<T> {
  const res = await fetch(url, {
    cache: "no-store",
    ...(init
      ? { method: init.method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(init.body) }
      : {}),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new Error(json?.error || json?.message || `Request failed (${res.status})`);
  return (json && "data" in json ? json.data : json) as T;
}

interface TeamData {
  companies: Company[];
  agents: Agent[];
  messages: ChatMessage[];
  approvals: ApprovalCard[];
  tasks: Task[];
  shifts: Nightshift[];
  ai: { configured: boolean; model: string };
}

function TeamWorkspaceInner() {
  const { toast } = useToast();
  const [data, setData] = React.useState<TeamData | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [companyId, setCompanyId] = React.useState("");
  const [agentId, setAgentId] = React.useState("");
  const [view, setView] = React.useState<View>("chat");
  const [drafts, setDrafts] = React.useState<Record<string, string>>({});
  const [pending, setPending] = React.useState<{ agentId: string; text: string; reply: string } | null>(null);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const scrollRef = React.useRef<HTMLDivElement>(null);
  const request = React.useRef(0);

  const load = React.useCallback(async (wanted?: string) => {
    const ticket = ++request.current;
    try {
      const companies = await api<Company[]>("/api/companies");
      const id = companies.find((c) => c.id === wanted)?.id ?? companies[0]?.id ?? "";
      const qs = `?companyId=${encodeURIComponent(id)}`;
      const [agents, chat, approvals, tasks, shifts, ai] = await Promise.all([
        api<Agent[]>(`/api/agents${qs}`),
        api<{ messages: ChatMessage[] }>(`/api/chat${qs}`),
        api<ApprovalCard[]>(`/api/approvals${qs}`),
        api<Task[]>(`/api/tasks${qs}`),
        api<Nightshift[]>(`/api/nightshifts${qs}`),
        api<TeamData["ai"]>("/api/ai"),
      ]);
      if (ticket !== request.current) return;
      setData({ companies, agents, messages: chat.messages, approvals, tasks, shifts, ai });
      setCompanyId(id);
      setAgentId((prev) => (agents.some((a) => a.id === prev) ? prev : (agents[0]?.id ?? "")));
      setError(null);
    } catch (err) {
      if (ticket === request.current) setError(err instanceof Error ? err.message : "Could not load your team.");
    }
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  const running = data?.tasks.some((t) => t.status === "running") ?? false;
  const needsKey = data ? !data.ai.configured : false;

  // Poll while work is in progress, or while waiting for a key to be added.
  React.useEffect(() => {
    if (!running && !needsKey) return;
    const timer = window.setInterval(() => void load(companyId), 2500);
    return () => window.clearInterval(timer);
  }, [running, needsKey, companyId, load]);

  const company = data?.companies.find((c) => c.id === companyId);
  const agents = data?.agents ?? [];
  const agent = agents.find((a) => a.id === agentId);
  const messages = data?.messages.filter((m) => m.agentId === agentId) ?? [];
  const approvals = data?.approvals.filter((a) => a.agentId === agentId) ?? [];
  const waiting = approvals.filter((a) => a.status === "pending");
  const tasks = data?.tasks.filter((t) => t.agentId === agentId && t.aiRun) ?? [];
  const draft = drafts[agentId] ?? "";
  const liveReply = pending?.agentId === agentId ? pending : null;

  React.useEffect(() => {
    const el = scrollRef.current;
    if (el && view === "chat") el.scrollTop = el.scrollHeight;
  }, [agentId, view, messages.length, liveReply?.reply, liveReply?.text]);

  const isWorking = (id: string) =>
    pending?.agentId === id || Boolean(data?.tasks.some((t) => t.agentId === id && t.aiRun && t.status === "running"));

  const act = async (id: string, work: () => Promise<unknown>) => {
    setBusyId(id);
    try {
      await work();
    } catch (err) {
      toast({
        variant: "error",
        title: "That did not work",
        description: err instanceof Error ? err.message : "Please try again.",
      });
    } finally {
      setBusyId(null);
      await load(companyId);
    }
  };

  const decide = (card: ApprovalCard, action: "approve" | "skip") =>
    void act(card.id, async () => {
      await api("/api/approvals", { method: "PATCH", body: { id: card.id, action } });
    });

  const retry = (task: Task) =>
    void act(task.id, () => api("/api/tasks", { method: "PATCH", body: { id: task.id, action: "retry" } }));

  const send = async (text: string) => {
    if (!agent || !text.trim() || pending) return;
    const target = agent.id;
    const content = text.trim();
    setDrafts((d) => ({ ...d, [target]: "" }));
    setPending({ agentId: target, text: content, reply: "" });
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ companyId, agentId: target, content, stream: true }),
      });
      if (!res.ok || !res.body) {
        const json = await res.json().catch(() => null);
        throw new Error(json?.error || "Could not send.");
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let finished = false;
      while (!finished) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines.filter(Boolean)) {
          const event = JSON.parse(line) as { delta?: string; done?: boolean; error?: string };
          if (event.error) throw new Error(event.error);
          if (event.done) finished = true;
          const delta = event.delta;
          if (delta) setPending((p) => (p ? { ...p, reply: p.reply + delta } : p));
        }
      }
      if (!finished) throw new Error("The connection dropped before the reply finished.");
      await load(companyId);
    } catch (err) {
      // Give the message back so it is not lost.
      setDrafts((d) => ({ ...d, [target]: content }));
      toast({
        variant: "error",
        title: "Message not sent",
        description: err instanceof Error ? err.message : "Please try again.",
      });
    } finally {
      setPending(null);
    }
  };

  const shellCompanies: ShellCompany[] = (data?.companies ?? []).map((c) => ({
    id: c.id,
    name: c.name,
    domain: c.customDomain || c.domain,
    credits: c.creditBalance,
  }));

  const paused = agent ? agent.enabled === false || agent.status === "paused" : false;

  return (
    <AppShell
      companies={shellCompanies}
      activeCompanyId={companyId || undefined}
      onSelectCompany={(id) => void load(id)}
      credits={company?.creditBalance}
      pendingApprovals={company?.pendingApprovalsCount ?? 0}
      paused={company ? company.status === "paused" : undefined}
      onKillSwitchToggle={() => void load(companyId)}
    >
      <div className="flex flex-col gap-4">
      <h1 className="sr-only">Team</h1>

      {needsKey && (
        <div className="mb-3 flex gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <KeyRound className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            <strong>One step left.</strong> Paste your OpenRouter key after <code>OPENROUTER_API_KEY=</code> in{" "}
            <code>.env.local</code> (in the project folder) and save. This page picks it up on its own.
          </p>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mb-3 flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {error}
          </span>
          <Button variant="outline" size="xs" onClick={() => void load(companyId)}>
            Retry
          </Button>
        </div>
      )}

      {!data ? (
        <Skeleton rounded="lg" className="h-[70vh] w-full" />
      ) : (
        <div className="flex min-h-[520px] flex-col overflow-hidden rounded-2xl border border-[#E6E4E0] bg-white md:flex-row h-[calc(100dvh-11rem)] lg:h-[calc(100dvh-7.5rem)]">
          <nav
            aria-label="Teammates"
            className="flex shrink-0 overflow-x-auto border-b border-[#E6E4E0] md:w-64 md:flex-col md:overflow-x-hidden md:overflow-y-auto md:border-r md:border-b-0"
          >
            <p className="font-display hidden px-5 pt-5 pb-3 text-2xl text-slate-900 md:block">Your team</p>
            {agents.map((a) => {
              const count = data.approvals.filter((x) => x.agentId === a.id && x.status === "pending").length;
              const off = a.enabled === false || a.status === "paused";
              const busy = isWorking(a.id);
              return (
                <button
                  key={a.id}
                  type="button"
                  aria-current={a.id === agentId ? "page" : undefined}
                  onClick={() => {
                    setAgentId(a.id);
                    setView("chat");
                  }}
                  className={cx(
                    "nav-link flex shrink-0 cursor-pointer items-center gap-3 px-5 py-3 text-left md:border-t md:border-[#F0EEEA]",
                    a.id === agentId ? "bg-[#F7F6F4]" : "hover:bg-[#FAFAF9]",
                    off && "opacity-50"
                  )}
                >
                  <Avatar name={a.name} working={busy} active={a.id === agentId} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-slate-900">{a.name}</span>
                    <span className="hidden truncate text-xs text-slate-500 md:block">
                      {off ? "Paused" : busy ? "Working" : getPlainRoleLabel(a)}
                    </span>
                  </span>
                  {count > 0 && (
                    <span title={`${count} waiting for your approval`} className="text-xs text-amber-700 tabular-nums">
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
          {agent && (
            <section className="flex min-h-0 min-w-0 flex-1 flex-col">
              <header className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-[#E6E4E0] px-4 py-3">
                <div className="min-w-0 flex-1">
                  <h2 className="text-2xl leading-tight text-slate-900">{agent.name}</h2>
                  <p className="truncate text-xs text-slate-500">{getPlainRoleLabel(agent)}</p>
                </div>
                <div role="tablist" className="flex gap-1">
                  {(["chat", "work", "settings"] as const).map((v) => (
                    <button
                      key={v}
                      type="button"
                      role="tab"
                      aria-selected={view === v}
                      onClick={() => setView(v)}
                      className={cx(
                        "cursor-pointer border-b px-3 py-1.5 text-sm capitalize",
                        view === v ? "border-slate-900 text-slate-900" : "border-transparent text-slate-500 hover:text-slate-900"
                      )}
                    >
                      {v}
                      {v === "work" && waiting.length + tasks.length > 0 && ` (${waiting.length + tasks.length})`}
                    </button>
                  ))}
                </div>
                <label className="flex items-center gap-2 text-xs text-slate-500">
                  {paused ? "Paused" : "On"}
                  <Toggle
                    size="sm"
                    checked={!paused}
                    disabled={busyId === agent.id}
                    onChange={(on) =>
                      void act(agent.id, () =>
                        api("/api/agents", {
                          method: "PATCH",
                          body: { id: agent.id, enabled: on, status: on ? "active" : "paused" },
                        })
                      )
                    }
                  />
                </label>
              </header>

              <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
                {view === "chat" && (
                  <div className="mx-auto flex max-w-2xl flex-col gap-3">
                    {messages.length === 0 && !liveReply && (
                      <div key={agent.id} className="message-in py-14 text-center">
                        <p className="font-display text-3xl text-slate-900">How can {agent.name} help?</p>
                        <p className="mx-auto mt-3 max-w-md text-sm text-slate-500">{agent.description}</p>
                        <div className="mt-4 flex flex-wrap justify-center gap-2">
                          {(STARTERS[agent.role] ?? STARTERS.cofounder).map((s) => (
                            <button
                              key={s}
                              type="button"
                              disabled={needsKey || Boolean(pending)}
                              onClick={() => void send(s)}
                              className="cursor-pointer rounded-lg border border-[#E6E4E0] bg-white px-4 py-2.5 text-xs text-slate-700 hover:border-slate-900 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              {s}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {messages.map((m) => {
                      const card = m.proposalCardId ? approvals.find((a) => a.id === m.proposalCardId) : undefined;
                      const task = card?.taskId ? data.tasks.find((t) => t.id === card.taskId) : undefined;
                      return (
                        <React.Fragment key={m.id}>
                          <div
                            className={cx(
                              "max-w-[85%] rounded-lg px-4 py-2.5 text-sm leading-relaxed",
                              m.sender === "user"
                                ? "message-in self-end bg-[#F0EEEA] whitespace-pre-wrap text-slate-900"
                                : "message-in self-start text-slate-800"
                            )}
                          >
                            {m.sender === "user" ? m.content : <Markdown text={m.content} />}
                          </div>
                          {card?.status === "pending" && (
                            <ProposalCard card={card} busy={busyId === card.id} onDecide={decide} />
                          )}
                          {card?.status === "rejected" && <p className="text-xs text-slate-400">Skipped: {card.title}</p>}
                          {task && <TaskResultCard task={task} busy={busyId === task.id} onRetry={retry} />}
                        </React.Fragment>
                      );
                    })}

                    {liveReply && (
                      <>
                        <div className="message-in max-w-[85%] self-end rounded-lg bg-[#F0EEEA] px-4 py-2.5 text-sm whitespace-pre-wrap text-slate-900">
                          {liveReply.text}
                        </div>
                        <div
                          aria-live="polite"
                          className={cx("max-w-[85%] self-start px-4 py-2.5 text-sm leading-relaxed text-slate-800", liveReply.reply && "streaming")}
                        >
                          {liveReply.reply ? (
                            <Markdown text={liveReply.reply} />
                          ) : (
                            <span className="thinking">{agent.name} is thinking…</span>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                )}

                {view === "work" && (
                  <div className="mx-auto flex max-w-2xl flex-col gap-3">
                    {waiting.length + tasks.length === 0 && (
                      <p className="py-10 text-center text-sm text-slate-500">
                        Nothing yet. Ask {agent.name} for something in Chat, such as a draft, a list or a plan.
                      </p>
                    )}
                    {waiting.map((card) => (
                      <ProposalCard key={card.id} card={card} busy={busyId === card.id} onDecide={decide} />
                    ))}
                    {tasks.map((task) => (
                      <TaskResultCard key={task.id} task={task} busy={busyId === task.id} onRetry={retry} />
                    ))}
                  </div>
                )}

                {view === "settings" && (
                  <AgentSettings
                    key={agent.id}
                    agent={agent}
                    shifts={data.shifts.filter((s) => s.agentId === agent.id)}
                    busyId={busyId}
                    onSave={async (updates) => {
                      await act(agent.id, async () => {
                        await api("/api/agents", { method: "PATCH", body: { id: agent.id, ...updates } });
                        toast({ variant: "success", title: "Saved" });
                      });
                    }}
                    onToggleShift={(shift, enabled) =>
                      void act(shift.id, () =>
                        api("/api/nightshifts", { method: "PATCH", body: { id: shift.id, enabled } })
                      )
                    }
                    onRunShift={(shift) =>
                      void act(shift.id, async () => {
                        await api("/api/nightshifts", {
                          method: "POST",
                          body: { action: "run", id: shift.id, companyId },
                        });
                        setView("work");
                      })
                    }
                  />
                )}
              </div>

              {view === "chat" && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void send(draft);
                  }}
                  className="border-t border-[#E6E4E0] p-3"
                >
                  <div className="mx-auto flex max-w-2xl items-end gap-2 rounded-lg border border-[#D3D0CA] bg-white p-2 focus-within:border-slate-900">
                    <textarea
                      rows={Math.min(5, draft.split("\n").length)}
                      value={draft}
                      aria-label={`Message ${agent.name}`}
                      placeholder={needsKey ? "Add your OpenRouter key to start chatting" : `Message ${agent.name}…`}
                      onChange={(e) => setDrafts((d) => ({ ...d, [agent.id]: e.target.value }))}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                          e.preventDefault();
                          void send(draft);
                        }
                      }}
                      className="flex-1 resize-none bg-transparent px-2 py-1.5 text-sm focus:outline-none"
                    />
                    <button
                      type="submit"
                      aria-label="Send message"
                      disabled={!draft.trim() || Boolean(pending) || needsKey}
                      className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-md bg-slate-900 text-white disabled:cursor-not-allowed disabled:opacity-30"
                    >
                      <ArrowUp className="h-4 w-4" />
                    </button>
                  </div>
                </form>
              )}
            </section>
          )}
        </div>
      )}
      </div>
    </AppShell>
  );
}

export function TeamWorkspace() {
  return (
    <ToastProvider>
      <TeamWorkspaceInner />
    </ToastProvider>
  );
}
