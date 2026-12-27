"use client";

// The plan: one fix at a time, with the finished work a button away.
import * as React from "react";
import Link from "next/link";
import { animate, stagger, svg } from "animejs";
import { BorderBeam } from "border-beam";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Check, RotateCw } from "lucide-react";
import { ThinkingOrb } from "thinking-orbs";
import { ThinkingLoader } from "@/components/affect/thinking-loader";
import { useApp } from "@/components/app";
import { enter } from "@/components/fx";
import { SlidingNumber } from "@/components/kit/sliding-number";
import { useTheme } from "@/components/theme";
import { isDone, progress } from "@/lib/progress";
import type { Fix } from "@/lib/state";
import { agent } from "@/lib/team";

export default function Plan() {
  const { state } = useApp();
  const { done, current } = progress(state);
  const [picked, setPicked] = React.useState<string | null>(null);
  const open = state.fixes.find((f) => f.id === picked) ?? current;
  const list = React.useRef<HTMLUListElement>(null);

  // Anime.js draws each finished fix's tick.
  React.useEffect(() => {
    const ticks = list.current?.querySelectorAll<SVGPathElement>("[data-tick]");
    if (!ticks?.length) return;
    const animation = animate(svg.createDrawable(ticks), { draw: ["0 0", "0 1"], duration: 700, delay: stagger(140, { start: 250 }), ease: "inOutQuart" });
    return () => void animation.revert();
  }, [done]);

  return (
    <>
      <div className={state.site ? "grid gap-8 md:grid-cols-[1fr_auto] md:gap-14" : ""}>
        <div>
          <p className="text-label">What&rsquo;s holding {state.business?.name} back</p>
          <h1 className="mt-3 text-3xl leading-[1.1] md:text-[2.75rem]">{state.business?.problem}</h1>
        </div>
        {state.site && <Score />}
      </div>

      <section className="mt-12">
        <AnimatePresence mode="wait" initial={false}>
          {open ? <Focus key={open.id} fix={open} next={open.id === current?.id} /> : (
            <div className="card p-8 md:p-10">
              <h2 className="text-4xl">Everything is live</h2>
              <p className="mt-3 max-w-lg text-muted">Give it a couple of weeks and see what changed. Ask your team for the next thing whenever you&rsquo;re ready.</p>
              <Link className="btn mt-6" href="/app/team">Ask your team <ArrowRight className="h-4 w-4" /></Link>
            </div>
          )}
        </AnimatePresence>
      </section>

      <section className="mt-12">
        <h2 className="flex items-baseline justify-between text-2xl">Your fixes <span className="font-sans text-sm text-muted">{done} live</span></h2>
        <ul ref={list} className="mt-3 border-t border-line">
          {state.fixes.map((fix, i) => {
            const finished = isDone(state, fix);
            const on = open?.id === fix.id;
            return (
              <motion.li key={fix.id} {...enter(i)} className="border-b border-line">
                <button className="group flex w-full cursor-pointer items-center gap-4 py-4 text-left" aria-current={on || undefined} onClick={() => { setPicked(fix.id); window.scrollTo({ top: 0, behavior: "smooth" }); }}>
                  <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border ${finished ? "border-accent text-accent" : on ? "border-ink" : "border-line group-hover:border-strong"}`}>
                    {finished ? <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-label="Live"><path data-tick d="M2.5 8.5 6.2 12 13.5 4.5" /></svg> : on && <span className="h-2 w-2 rounded-full bg-ink" />}
                  </span>
                  <span className={`flex-1 ${finished ? "text-muted" : on ? "font-medium" : "text-label"}`}>{fix.title}</span>
                  <span className="hidden text-sm text-muted sm:block">{agent(fix.agent).name}</span>
                </button>
              </motion.li>
            );
          })}
        </ul>
      </section>
    </>
  );
}

function Score() {
  const { state, act } = useApp();
  const site = state.site!;
  const first = site.history[0]?.score ?? site.score;
  const [busy, setBusy] = React.useState(false);
  const change = site.score - first;
  return (
    <div className="md:w-52 md:border-l md:border-line md:pl-8">
      <p className="text-sm text-label">{site.host}</p>
      <p className="font-display mt-1 text-8xl leading-none"><SlidingNumber value={site.score} /></p>
      <p className="mt-1 text-sm text-muted">{change ? <>{change > 0 ? "Up" : "Down"} from {first} at the start</> : "out of 100 on our check"}</p>
      <button className="mt-3 inline-flex cursor-pointer items-center gap-2 text-sm underline underline-offset-4 disabled:opacity-50" disabled={busy} onClick={async () => { setBusy(true); await act({ type: "recheck" }); setBusy(false); }}>
        <RotateCw className={`h-3.5 w-3.5 ${busy ? "animate-spin" : ""}`} /> {busy ? "Checking" : "Check it again"}
      </button>
    </div>
  );
}

function Focus({ fix, next }: { fix: Fix; next: boolean }) {
  const { state, act } = useApp();
  const theme = useTheme();
  const [busy, setBusy] = React.useState(false);
  const finished = isDone(state, fix);
  const who = agent(fix.agent).name;
  const task = state.tasks.find((t) => t.fix === fix.id);
  const running = task?.status === "running";
  const run = async (action: Record<string, unknown>) => {
    setBusy(true);
    await act(action);
    setBusy(false);
  };
  const go = (href: string, label: string) => <Link className="btn btn-accent !px-6 !py-3.5 !text-base" href={href}>{label} <ArrowRight className="h-4 w-4" /></Link>;

  return (
    <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.25 }}>
      <BorderBeam colorVariant="ocean" staticColors theme={theme} borderRadius={8} active={running} duration={2.4}>
        <article className="card p-6 md:p-10">
          <p className="text-sm text-label">{finished ? "Live" : next ? "Do this next" : "Another fix"}</p>
          <h2 className="mt-2 text-4xl leading-[1.02] md:text-6xl">{fix.title}</h2>
          <div className="mt-8 grid gap-6 md:grid-cols-2 md:gap-10">
            <div><p className="text-sm text-label">What we noticed</p><p className="mt-1.5">{fix.seen}</p><p className="mt-2 text-muted">{fix.why}</p></div>
            <div><p className="text-sm text-label">What you&rsquo;ll get</p><p className="mt-1.5">{fix.get}</p></div>
          </div>
          <div className="mt-9 flex flex-wrap items-center gap-4">
            {fix.kind === "page" ? go("/app/website", finished ? "Open your page" : "See the page Sam drafted")
              : fix.kind === "graphic" ? go("/app/flyer", finished ? "Open your graphic" : "See your graphic")
              : running ? <><ThinkingOrb state="composing" size={32} theme={theme} /><ThinkingLoader phases={[`${who} is on it`, "Writing it up", "Nearly there"]} interval={5000} /></>
              : task?.status === "done" ? (
                <>
                  {go(`/app/work#${task.id}`, `Read what ${who} made`)}
                  <button className="btn btn-quiet !px-6 !py-3.5 !text-base" disabled={busy} onClick={() => run({ type: "tick", id: fix.id, on: !finished })}>{finished ? "Not live yet" : <><Check className="h-4 w-4" /> It&rsquo;s live</>}</button>
                </>
              ) : (
                <button className="btn btn-accent !px-6 !py-3.5 !text-base" disabled={busy} onClick={() => run({ type: "startFix", id: fix.id })}>{task?.status === "failed" ? "Try again" : `Have ${who} do it`} <ArrowRight className="h-4 w-4" /></button>
              )}
          </div>
          {task?.status === "failed" && <p className="bad mt-4">{task.error}</p>}
        </article>
      </BorderBeam>
    </motion.div>
  );
}
