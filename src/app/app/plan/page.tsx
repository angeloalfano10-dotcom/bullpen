"use client";

// The plan: one fix at a time, with the finished work a button away.
import * as React from "react";
import Link from "next/link";
import { animate, stagger, svg } from "animejs";
import { BorderBeam } from "border-beam";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Check, ChevronDown, Copy, MessagesSquare } from "lucide-react";
import { ThinkingOrb } from "thinking-orbs";
import { ThinkingLoader } from "@/components/affect/thinking-loader";
import { request, useApp } from "@/components/app";
import { enter } from "@/components/fx";
import { Markdown } from "@/components/Markdown";
import { ArtifactApplyBar } from "@/components/task-card";
import { useTheme } from "@/components/theme";
import { SCALE_GOALS, START_GOALS } from "@/lib/goals";
import { niceDay } from "@/lib/money";
import { isDone, progress } from "@/lib/progress";
import type { Fix } from "@/lib/state";
import { agent } from "@/lib/team";
import type { View } from "@/lib/view";

export default function Plan() {
  const { state, setState, redo } = useApp();
  const { done, current } = progress(state);
  const [picked, setPicked] = React.useState<string | null>(null);
  const [waveBusy, setWaveBusy] = React.useState(false);
  const [waveError, setWaveError] = React.useState("");
  const [showPast, setShowPast] = React.useState(false);
  const open = state.fixes.find((f) => f.id === picked) ?? current;
  const allLive = state.fixes.length > 0 && done >= state.fixes.length;
  const pastPlans = state.pastPlans ?? [];
  const list = React.useRef<HTMLUListElement>(null);

  // Anime.js draws each finished fix's tick.
  React.useEffect(() => {
    const ticks = list.current?.querySelectorAll<SVGPathElement>("[data-tick]");
    if (!ticks?.length) return;
    const animation = animate(svg.createDrawable(ticks), { draw: ["0 0", "0 1"], duration: 700, delay: stagger(140, { start: 250 }), ease: "inOutQuart" });
    return () => void animation.revert();
  }, [done]);

  const generateNextWave = async () => {
    setWaveBusy(true);
    setWaveError("");
    try {
      const goal = state.business?.goal || (state.mode === "start" ? START_GOALS[0] : SCALE_GOALS[0]);
      const next = await request<View>("/api/plan", { nextWave: true, goal });
      setState(next);
      setPicked(null);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setWaveError((err as Error).message);
    }
    setWaveBusy(false);
  };

  return (
    <>
      <p className="text-label">
        {state.mode === "start" ? `Launch focus for ${state.business?.name}` : `What’s holding ${state.business?.name} back`}
      </p>
      <h1 className="mt-3 text-3xl leading-[1.1] md:text-[2.75rem]">{state.business?.problem || state.business?.pitch}</h1>

      <section className="mt-12">
        <AnimatePresence mode="wait" initial={false}>
          {open ? (
            <Focus key={open.id} fix={open} next={open.id === current?.id} />
          ) : (
            <div className="card p-8 md:p-10">
              <h2 className="text-4xl">Everything is live</h2>
              <p className="mt-3 max-w-lg text-muted">All {state.fixes.length} moves are live. Generate your next 5 moves building on what you&rsquo;ve shipped, or ask your team for anything specific.</p>
              <div className="mt-6 flex flex-wrap items-center gap-3">
                <button className="btn btn-accent" disabled={waveBusy} onClick={generateNextWave}>
                  {waveBusy ? "Writing next 5 moves…" : "Generate next 5 moves"} {!waveBusy && <ArrowRight className="h-4 w-4" />}
                </button>
                <Link className="btn btn-quiet" href="/app/team">Ask your team <ArrowRight className="h-4 w-4" /></Link>
              </div>
              {waveBusy && <div className="mt-4"><ThinkingLoader phases={["Reviewing what you've shipped", "Picking the next 5 moves"]} interval={3000} /></div>}
              {waveError && <p className="bad mt-4" role="alert">{waveError}</p>}
            </div>
          )}
        </AnimatePresence>
      </section>

      <section className="mt-12">
        <h2 className="flex items-baseline justify-between text-2xl">
          {state.fixes.length === 5 ? "Five moves" : `${state.fixes.length} moves`}
          <span className="font-sans text-sm text-muted">{done} live</span>
        </h2>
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
        {allLive && open && (
          <div className="card mt-6 flex flex-wrap items-center justify-between gap-3 p-5">
            <div>
              <p className="font-medium">All {state.fixes.length} moves are live.</p>
              <p className="text-sm text-muted">Keep your history and generate the next wave of moves.</p>
            </div>
            <button className="btn btn-accent" disabled={waveBusy} onClick={generateNextWave}>
              {waveBusy ? "Writing…" : "Generate next 5 moves"} {!waveBusy && <ArrowRight className="h-4 w-4" />}
            </button>
            {waveError && <p className="bad w-full" role="alert">{waveError}</p>}
          </div>
        )}
        <p className="mt-5 text-sm text-muted">
          Doesn&rsquo;t sound like your business?{" "}
          <button className="cursor-pointer underline underline-offset-4 hover:text-ink" onClick={() => { redo(true); window.scrollTo(0, 0); }}>
            Make a new plan
          </button>
          . Your customers, chats, files and quotes stay.
        </p>

        {pastPlans.length > 0 && (
          <div className="mt-8 border-t border-line pt-6">
            <button
              type="button"
              aria-expanded={showPast}
              onClick={() => setShowPast((v) => !v)}
              className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-label hover:text-ink"
            >
              Past waves ({pastPlans.length})
              <ChevronDown className={`h-4 w-4 transition-transform duration-200 ${showPast ? "rotate-180" : ""}`} />
            </button>
            <AnimatePresence initial={false}>
              {showPast && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.3 }}
                  className="overflow-hidden"
                >
                  <div className="mt-4 space-y-3">
                    {pastPlans.map((wave, idx) => (
                      <div key={`${wave.createdAt}-${idx}`} className="card p-4">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <p className="font-medium text-sm">{wave.goal || "Previous plan"}</p>
                          <span className="text-xs text-muted">{niceDay(wave.createdAt)}</span>
                        </div>
                        <ul className="mt-2 space-y-1 text-sm text-muted">
                          {wave.fixes.map((f) => (
                            <li key={f.id} className="flex items-center justify-between gap-2">
                              <span className="truncate">• {f.title}</span>
                              <span className="shrink-0 text-xs">{agent(f.agent).name}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}
      </section>
    </>
  );
}

function Focus({ fix, next }: { fix: Fix; next: boolean }) {
  const { state, act } = useApp();
  const theme = useTheme();
  const [busy, setBusy] = React.useState(false);
  const [expanded, setExpanded] = React.useState(false);
  const [copied, setCopied] = React.useState(false);
  const finished = isDone(state, fix);
  const who = agent(fix.agent).name;
  const task = state.tasks.find((t) => t.fix === fix.id);
  const running = task?.status === "running";
  const refineHref = `/app/team?agent=${fix.agent}&prompt=${encodeURIComponent(`Refine "${fix.title}" for ${state.business?.name ?? "my business"}: `)}`;

  const run = async (action: Record<string, unknown>) => {
    setBusy(true);
    await act(action);
    setBusy(false);
  };
  const go = (href: string, label: string) => (
    <Link className="btn btn-accent !px-6 !py-3.5 !text-base" href={href}>
      {label} <ArrowRight className="h-4 w-4" />
    </Link>
  );

  return (
    <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.25 }}>
      <BorderBeam colorVariant="ocean" staticColors theme={theme} borderRadius={8} active={running} duration={2.4}>
        <article className="card p-6 md:p-10">
          <p className="text-sm text-label">{finished ? "Live" : next ? "Do this next" : "Another move"}</p>
          <h2 className="mt-2 text-4xl leading-[1.02] md:text-6xl">{fix.title}</h2>
          <div className="mt-8 grid gap-6 md:grid-cols-2 md:gap-10">
            <div><p className="text-sm text-label">What this is based on</p><p className="mt-1.5">{fix.seen}</p><p className="mt-2 text-muted">{fix.why}</p></div>
            <div><p className="text-sm text-label">What you&rsquo;ll get</p><p className="mt-1.5">{fix.get}</p></div>
          </div>
          <div className="mt-9 flex flex-wrap items-center gap-3">
            {fix.kind === "page" ? go("/app/website", finished ? "Open your page" : "See the page Sam drafted")
              : fix.kind === "graphic" ? go("/app/flyer", finished ? "Open your graphic" : "See your graphic")
              : running ? (
                <>
                  <ThinkingOrb state="composing" size={32} theme={theme} />
                  <ThinkingLoader phases={[`${who} is on it`, "Writing it up", "Nearly there"]} interval={5000} />
                </>
              ) : task?.status === "done" && task.result ? (
                <>
                  <button className="btn btn-accent !px-6 !py-3.5 !text-base" aria-expanded={expanded} onClick={() => setExpanded((v) => !v)}>
                    {expanded ? `Hide what ${who} made` : `Read what ${who} made`}
                    <ChevronDown className={`h-4 w-4 transition-transform duration-300 ${expanded ? "rotate-180" : ""}`} />
                  </button>
                  <button className="btn btn-quiet !px-5 !py-3.5 !text-base" disabled={busy} onClick={() => run({ type: "tick", id: fix.id, on: !finished })}>
                    {finished ? "Not live yet" : <><Check className="h-4 w-4" /> It&rsquo;s live</>}
                  </button>
                  <Link className="btn btn-quiet !px-5 !py-3.5 !text-base" href={refineHref}>
                    <MessagesSquare className="h-4 w-4" /> Ask {who} to refine
                  </Link>
                </>
              ) : (
                <button className="btn btn-accent !px-6 !py-3.5 !text-base" disabled={busy} onClick={() => run({ type: "startFix", id: fix.id })}>
                  {task?.status === "failed" ? "Try again" : `Have ${who} do it`} <ArrowRight className="h-4 w-4" />
                </button>
              )}
          </div>
          {task?.status === "failed" && <p className="bad mt-4">{task.error}</p>}
          {task?.status === "done" && task.artifact && <ArtifactApplyBar artifact={task.artifact} />}

          <AnimatePresence initial={false}>
            {expanded && task?.status === "done" && task.result && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                className="overflow-hidden"
              >
                <div className="mt-6 border-t border-line pt-6 text-[0.95rem] leading-relaxed">
                  <Markdown text={task.result} />
                  <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-line pt-4">
                    <button
                      className="btn"
                      onClick={async () => {
                        await navigator.clipboard.writeText(task.result!);
                        setCopied(true);
                        setTimeout(() => setCopied(false), 1500);
                      }}
                    >
                      {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {copied ? "Copied" : "Copy"}
                    </button>
                    <button className="btn btn-quiet" disabled={busy} onClick={() => run({ type: "tick", id: fix.id, on: !finished })}>
                      {finished ? "Not live yet" : <><Check className="h-4 w-4" /> It&rsquo;s live</>}
                    </button>
                    <Link className="btn btn-quiet" href={refineHref}>
                      <MessagesSquare className="h-4 w-4" /> Ask {who} to refine
                    </Link>
                    <Link className="ml-auto text-sm text-muted underline underline-offset-4 hover:text-ink" href={`/app/work#${task.id}`}>
                      Open in Files
                    </Link>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </article>
      </BorderBeam>
    </motion.div>
  );
}
