"use client";

// Home: the path to a first paying customer, with one thing to do next.
import * as React from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { ArrowRight, Check, Lock } from "lucide-react";
import { useApp } from "@/components/app";
import { CountUp, enter, Ring, spring } from "@/components/fx";
import { isDone, progress, QUESTS, type Quest } from "@/lib/quests";
import { agent } from "@/lib/team";

export default function Home() {
  const { state } = useApp();
  const stats = progress(state);
  const share = stats.done / QUESTS.length;

  return (
    <>
      <header className="flex items-center justify-between gap-6">
        <div>
          <h1 className="title text-4xl leading-tight md:text-6xl">Your first customer</h1>
          <p className="mt-2 text-muted">{stats.current ? `Next up: ${stats.current.title.toLowerCase()}.` : "Every step is done."}</p>
        </div>
        <Ring fill={share} size={112}>
          <span className="text-center">
            <span className="font-display block text-3xl"><CountUp value={Math.round(share * 100)} />%</span>
            <span className="block text-[11px] text-muted">{stats.done} of {QUESTS.length}</span>
          </span>
        </Ring>
      </header>

      <ol className="mt-10">
        {QUESTS.map((quest, i) => {
          const done = isDone(state, quest);
          const current = stats.current?.id === quest.id;
          return (
            <motion.li key={quest.id} {...enter(i)} className="relative flex gap-4 pb-4 md:gap-6">
              {i < QUESTS.length - 1 && (
                <span aria-hidden className="absolute top-11 bottom-0 left-[21px] w-px bg-line">
                  {done && <motion.span className="absolute inset-0 origin-top bg-gradient-to-b from-gold to-mint shadow-[0_0_10px_rgba(226,185,111,0.8)]" initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ delay: 0.3 + i * 0.12, duration: 0.5 }} />}
                </span>
              )}
              <motion.span whileHover={{ scale: 1.15, rotate: 8 }}
                className={`z-10 flex h-11 w-11 shrink-0 items-center justify-center rounded-full border text-sm font-semibold ${done ? "border-mint/50 bg-mint-soft text-mint shadow-[0_0_24px_-4px_rgba(111,224,168,0.6)]" : current ? "border-transparent bg-gradient-to-br from-[#f6dca6] to-[#c4924a] text-[#191105] shadow-[0_0_34px_-2px_rgba(226,185,111,0.8)]" : "border-line bg-night text-muted"}`}>
                {done ? <Check className="h-5 w-5" /> : current ? i + 1 : <Lock className="h-4 w-4" />}
              </motion.span>
              <motion.div layout transition={spring} className={`min-w-0 flex-1 ${current ? "card halo p-6" : "pt-2.5"}`}>
                <div className="flex items-baseline justify-between gap-3">
                  <h2 className={current ? "text-3xl" : `text-xl ${done ? "" : "text-muted"}`}>{quest.title}</h2>
                  <span className={`shrink-0 text-xs font-medium ${done ? "text-mint" : current ? "rounded-full bg-gold-soft px-2.5 py-1 text-gold" : "text-muted"}`}>{done ? "Done" : `+${quest.xp} XP`}</span>
                </div>
                {current && <Step quest={quest} />}
                {done && <Review quest={quest} />}
              </motion.div>
            </motion.li>
          );
        })}
      </ol>
      {!stats.current && <motion.p {...enter()} className="card halo font-display p-8 text-center text-3xl">You have a paying customer. Now do it again.</motion.p>}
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
      <p className="mt-2 text-muted">{quest.why}</p>
      <div className="mt-5">
        {quest.kind === "publish" && <Link className="btn" href="/website">Finish your page <ArrowRight className="h-4 w-4" /></Link>}
        {quest.kind === "you" && <button className="btn" disabled={busy} onClick={() => run({ type: "tick", quest: quest.id })}><Check className="h-4 w-4" /> I did this</button>}
        {quest.kind === "task" &&
          (task?.status === "running" ? (
            <div>
              <p className="busy text-sm">{agent(task.agent).name} is working on it. You can leave this page.</p>
              <div className="mt-3 h-1 overflow-hidden rounded-full bg-line">
                <motion.div className="h-full w-1/3 rounded-full bg-gradient-to-r from-transparent via-gold to-transparent" animate={{ x: ["-100%", "300%"] }} transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }} />
              </div>
            </div>
          ) : (
            <>
              {task?.status === "failed" && <p className="bad mb-3">{task.error}</p>}
              <button className="btn" disabled={busy} onClick={() => run({ type: "startQuest", quest: quest.id })}>
                {task?.status === "failed" ? "Try again" : `Have ${agent(quest.agent!).name} do it`} <ArrowRight className="h-4 w-4" />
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
  const link = "cursor-pointer text-sm text-muted underline-offset-4 transition-colors hover:text-gold hover:underline";
  if (quest.kind === "task" && task) return <Link className={link} href={`/work#${task.id}`}>Read it</Link>;
  if (quest.kind === "publish" && state.page) return <a className={link} href={`/s/${state.page.slug}`} target="_blank" rel="noreferrer">See your page</a>;
  if (quest.kind === "you") return <button className={link} onClick={() => act({ type: "tick", quest: quest.id })}>Undo</button>;
  return null;
}
