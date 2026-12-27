"use client";

// Home: the path to a first paying customer, with one thing to do next.
import * as React from "react";
import Link from "next/link";
import { Check, Lock } from "lucide-react";
import { useApp } from "@/components/app";
import { isDone, progress, QUESTS, type Quest } from "@/lib/quests";
import { agent } from "@/lib/team";

export default function Home() {
  const { state } = useApp();
  const stats = progress(state);

  return (
    <>
      <h1 className="text-4xl">Your path to a first customer</h1>
      <p className="mt-2 text-muted">{stats.done} of {QUESTS.length} steps done.</p>
      <ol className="mt-8">
        {QUESTS.map((quest, i) => {
          const done = isDone(state, quest);
          const current = stats.current?.id === quest.id;
          return (
            <li key={quest.id} className="rise relative flex gap-4 pb-4" style={{ animationDelay: `${i * 0.04}s` }}>
              {i < QUESTS.length - 1 && <span aria-hidden className={`absolute top-9 bottom-0 left-[17px] w-px ${done ? "bg-moss" : "bg-line"}`} />}
              <span className={`z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border text-sm ${done ? "border-moss bg-moss text-white" : current ? "border-ink bg-ink text-white" : "border-line bg-white text-muted"}`}>
                {done ? <Check className="pop h-4 w-4" /> : current ? i + 1 : <Lock className="h-3.5 w-3.5" />}
              </span>
              <div className={`min-w-0 flex-1 ${current ? "card p-5" : "pt-1.5"}`}>
                <div className="flex items-baseline justify-between gap-3">
                  <h2 className={current ? "text-2xl" : `text-lg ${done ? "" : "text-muted"}`}>{quest.title}</h2>
                  <span className={`shrink-0 text-xs ${done ? "text-moss" : "text-gold"}`}>{done ? "Done" : `+${quest.xp} XP`}</span>
                </div>
                {current && <Step quest={quest} />}
                {done && <Review quest={quest} />}
              </div>
            </li>
          );
        })}
      </ol>
      {!stats.current && <p className="card pop bg-moss-soft p-5">You finished the path. You have a paying customer. Now do it again.</p>}
    </>
  );
}

function Step({ quest }: { quest: Quest }) {
  const { state, act } = useApp();
  const [busy, setBusy] = React.useState(false);
  const task = state.tasks.find((t) => t.quest === quest.id);
  const run = async (action: Record<string, unknown>) => {
    setBusy(true);
    await act(action);
    setBusy(false);
  };

  return (
    <>
      <p className="mt-1.5 text-muted">{quest.why}</p>
      <div className="mt-4">
        {quest.kind === "publish" && <Link className="btn" href="/website">Finish your page</Link>}
        {quest.kind === "you" && <button className="btn" disabled={busy} onClick={() => run({ type: "tick", quest: quest.id })}>I did this</button>}
        {quest.kind === "task" &&
          (task?.status === "running" ? (
            <p className="busy text-sm">{agent(task.agent).name} is working on it. You can leave this page.</p>
          ) : (
            <>
              {task?.status === "failed" && <p className="bad mb-3">{task.error}</p>}
              <button className="btn" disabled={busy} onClick={() => run({ type: "startQuest", quest: quest.id })}>
                {task?.status === "failed" ? "Try again" : `Have ${agent(quest.agent!).name} do it`}
              </button>
            </>
          ))}
      </div>
    </>
  );
}

function Review({ quest }: { quest: Quest }) {
  const { state, act } = useApp();
  const task = state.tasks.find((t) => t.quest === quest.id && t.status === "done");
  if (quest.kind === "task" && task) return <Link className="text-sm text-muted underline" href={`/work#${task.id}`}>Read it</Link>;
  if (quest.kind === "publish" && state.page) return <a className="text-sm text-muted underline" href={`/s/${state.page.slug}`} target="_blank" rel="noreferrer">See your page</a>;
  if (quest.kind === "you") return <button className="cursor-pointer text-sm text-muted underline" onClick={() => act({ type: "tick", quest: quest.id })}>Undo</button>;
  return null;
}
