"use client";

// The plan: every step to a first customer, with the next one open.
import * as React from "react";
import Link from "next/link";
import { animate, stagger, svg } from "animejs";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Check, ChevronDown } from "lucide-react";
import { TextReveal } from "@/components/affect/text-reveal";
import { ThinkingLoader } from "@/components/affect/thinking-loader";
import { useApp } from "@/components/app";
import { enter } from "@/components/fx";
import { isDone, progress, QUESTS, type Quest } from "@/lib/quests";
import { agent } from "@/lib/team";

export default function Plan() {
  const { state } = useApp();
  const { done, current } = progress(state);
  const [picked, setPicked] = React.useState<string | null>(null);
  const open = picked ?? current?.id;
  const list = React.useRef<HTMLOListElement>(null);

  // Anime.js draws each finished step's tick.
  React.useEffect(() => {
    const ticks = list.current?.querySelectorAll<SVGPathElement>("[data-tick]");
    if (!ticks?.length) return;
    const animation = animate(svg.createDrawable(ticks), { draw: ["0 0", "0 1"], duration: 700, delay: stagger(140, { start: 250 }), ease: "inOutQuart" });
    return () => void animation.revert();
  }, [done]);

  return (
    <>
      <h1 className="text-4xl leading-tight md:text-6xl"><TextReveal as="span" text="Your first paying client" stagger={90} /></h1>
      <p className="mt-2 text-muted">{current ? `${done} of ${QUESTS.length} done. Next: ${current.title.toLowerCase()}.` : "Every step is done. Do it again."}</p>
      <div className="mt-6 h-px bg-line">
        <motion.div className="h-px bg-ink" initial={{ width: 0 }} animate={{ width: `${(done / QUESTS.length) * 100}%` }} transition={{ duration: 1.4, ease: [0.22, 1, 0.36, 1] }} />
      </div>

      <ol ref={list} className="mt-4">
        {QUESTS.map((quest, i) => {
          const finished = isDone(state, quest);
          const expanded = open === quest.id;
          return (
            <motion.li key={quest.id} {...enter(i)} className="border-b border-line">
              <button className="group flex w-full cursor-pointer items-center gap-4 py-4 text-left" aria-expanded={expanded} onClick={() => setPicked(expanded ? "" : quest.id)}>
                <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border text-sm transition-colors ${finished ? "border-ink/50" : current?.id === quest.id ? "border-ink bg-ink text-night" : "border-line text-muted group-hover:border-muted"}`}>
                  {finished ? (
                    <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.6" aria-label="Done"><path data-tick d="M2.5 8.5 6.2 12 13.5 4.5" /></svg>
                  ) : i + 1}
                </span>
                <span className={`font-display flex-1 text-2xl ${finished ? "text-muted" : ""}`}>{quest.title}</span>
                <ChevronDown className={`h-4 w-4 text-muted transition-transform duration-300 ${expanded ? "rotate-180" : ""}`} />
              </button>
              <AnimatePresence initial={false}>
                {expanded && (
                  <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }} className="overflow-hidden">
                    <div className="pb-6 md:pl-[3.25rem]">
                      <p className="text-muted">{quest.why}</p>
                      <div className="mt-4"><Step quest={quest} finished={finished} /></div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.li>
          );
        })}
      </ol>
    </>
  );
}

function Step({ quest, finished }: { quest: Quest; finished: boolean }) {
  const { state, act } = useApp();
  const [busy, setBusy] = React.useState(false);
  const task = state.tasks.find((t) => t.quest === quest.id);
  const run = async (action: Record<string, unknown>) => {
    setBusy(true);
    await act(action);
    setBusy(false);
  };
  const go = (href: string, label: string) => <Link className={`btn ${finished ? "btn-quiet" : ""}`} href={href}>{label} <ArrowRight className="h-4 w-4" /></Link>;

  if (quest.kind === "setup") return go("/app/team", "Talk it over with your team");
  if (quest.kind === "publish") return go("/app/website", finished ? "Edit your page" : "Finish your page");
  if (quest.kind === "flyer") return go("/app/flyer", finished ? "Open your graphic" : "Make your graphic");
  if (quest.kind === "signup") return go("/app/website", finished ? "See who signed up" : "Share your page");
  if (quest.kind === "you")
    return (
      <button className={`btn ${finished ? "btn-quiet" : ""}`} disabled={busy} onClick={() => run({ type: "tick", quest: quest.id })}>
        {finished ? "Not done yet" : <><Check className="h-4 w-4" /> I did this</>}
      </button>
    );
  if (finished && task) return go(`/app/work#${task.id}`, "Read it");
  if (task?.status === "running") return <ThinkingLoader phases={[`${agent(task.agent).name} is on it`, "Writing it up", "Nearly there"]} interval={5000} />;
  return (
    <>
      {task?.status === "failed" && <p className="bad mb-3">{task.error}</p>}
      <button className="btn" disabled={busy} onClick={() => run({ type: "startQuest", quest: quest.id })}>
        {task?.status === "failed" ? "Try again" : `Have ${agent(quest.agent!).name} do it`} <ArrowRight className="h-4 w-4" />
      </button>
    </>
  );
}
