"use client";

// First run: pick something to build. Ideas are ready at once; more can be written for you.
import * as React from "react";
import { animate } from "animejs";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Shuffle } from "lucide-react";
import type { Idea } from "@/lib/ideas";
import { STARTERS, TOPICS, type Starter } from "@/lib/starter-ideas";
import type { View } from "@/lib/view";
import { TextReveal } from "./affect/text-reveal";
import { ThinkingLoader } from "./affect/thinking-loader";
import { request, useApp } from "./app";
import { enter } from "./fx";
import { ThemeToggle } from "./theme";

type Choice = { name: string; pitch: string; offer: string; price: string; points: string[] };

export function Setup() {
  const { setState } = useApp();
  const [topic, setTopic] = React.useState<string>("All");
  const [open, setOpen] = React.useState("");
  const [surprise, setSurprise] = React.useState<{ idea: Starter; settled: boolean } | null>(null);
  const [likes, setLikes] = React.useState("");
  const [written, setWritten] = React.useState<Idea[]>([]);
  const [writing, setWriting] = React.useState(false);
  const [own, setOwn] = React.useState(false);
  const [name, setName] = React.useState("");
  const [offer, setOffer] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState("");
  const spin = React.useRef<{ cancel(): void } | null>(null);
  const shown = topic === "All" ? STARTERS : STARTERS.filter((i) => i.topic === topic);

  const choose = async (i: Choice) => {
    setBusy(true);
    setError("");
    try {
      setState(await request<View>("/api/setup", { idea: { name: i.name, pitch: i.pitch, offer: i.offer, price: i.price, points: i.points } }));
      window.scrollTo(0, 0);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  // Anime.js runs through the list and slows to a stop on the pick.
  const surpriseMe = () => {
    const pool = shown.filter((i) => i.name !== surprise?.idea.name);
    const winner = pool[Math.floor(Math.random() * pool.length)];
    const reel = [...Array.from({ length: 16 }, (_, n) => pool[n % pool.length]), winner];
    const at = { n: 0 };
    spin.current?.cancel();
    spin.current = animate(at, {
      n: reel.length - 1,
      duration: matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : 1600,
      ease: "outQuart",
      onUpdate: () => setSurprise({ idea: reel[Math.round(at.n)], settled: false }),
      onComplete: () => setSurprise({ idea: winner, settled: true }),
    });
  };

  const writeMore = async (event: React.FormEvent) => {
    event.preventDefault();
    setWriting(true);
    setError("");
    try {
      const { ideas } = await request<{ ideas: Idea[] }>("/api/ideas", { likes });
      setWritten((old) => [...ideas, ...old]);
    } catch (err) {
      setError((err as Error).message);
    }
    setWriting(false);
  };

  return (
    <main className="mx-auto min-h-dvh max-w-6xl px-5 py-8 md:px-10">
      <header className="flex items-center justify-between">
        <p className="font-display text-3xl">Bullpen</p>
        <div className="flex gap-2">
          <ThemeToggle />
          <a className="btn btn-quiet" href="/app/account">Account</a>
        </div>
      </header>

      <div className="mt-12 flex flex-wrap items-end justify-between gap-6">
        <div>
          <h1 className="text-4xl md:text-6xl"><TextReveal as="span" text="Pick something to start" stagger={70} /></h1>
          <p className="mt-3 max-w-lg text-lg text-muted">All of these run from your chair. You can change your mind later.</p>
        </div>
        <button className="btn !px-6 !py-3.5 !text-base" onClick={surpriseMe}><Shuffle className="h-4 w-4" /> Surprise me</button>
      </div>
      {error && <p className="bad mt-6" role="alert">{error}</p>}

      {surprise && (
        <motion.div {...enter()} className={`card mt-8 p-7 text-center md:p-10 ${surprise.settled ? "" : "halo"}`} aria-live="polite">
          <h2 className="text-4xl md:text-5xl">{surprise.idea.name}</h2>
          <motion.div animate={{ opacity: surprise.settled ? 1 : 0.2 }}>
            <p className="mx-auto mt-3 max-w-md text-muted">{surprise.idea.pitch}</p>
            <p className="mt-3 text-sm">{surprise.idea.price}</p>
            <div className="mt-6 flex flex-wrap justify-center gap-2">
              <button className="btn" disabled={busy || !surprise.settled} onClick={() => choose(surprise.idea)}>Start this one <ArrowRight className="h-4 w-4" /></button>
              <button className="btn btn-quiet" disabled={!surprise.settled} onClick={surpriseMe}>Another</button>
            </div>
          </motion.div>
        </motion.div>
      )}

      <div className="mt-10 flex flex-wrap gap-2">
        {["All", ...TOPICS].map((t) => (
          <button key={t} aria-pressed={topic === t} className={`btn ${topic === t ? "" : "btn-quiet"}`} onClick={() => setTopic(t)}>{t}</button>
        ))}
      </div>
      <motion.ul layout className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <AnimatePresence mode="popLayout">
          {shown.map((idea, i) => (
            <motion.li layout key={idea.name} {...enter(Math.min(i, 8))} exit={{ opacity: 0, scale: 0.95 }} className="card flex flex-col p-5">
              <button className="cursor-pointer text-left" aria-expanded={open === idea.name} onClick={() => setOpen(open === idea.name ? "" : idea.name)}>
                <h3 className="text-2xl">{idea.name}</h3>
                <p className="mt-1 text-sm text-muted">{idea.pitch}</p>
                <p className="mt-3 text-sm">{idea.price}</p>
              </button>
              <AnimatePresence initial={false}>
                {open === idea.name && (
                  <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                    <p className="mt-3 border-t border-line pt-3 text-sm text-muted">They get: {idea.offer}. First week: {idea.firstWeek}</p>
                    <button className="btn mt-4 w-full" disabled={busy} onClick={() => choose(idea)}>Start this one</button>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.li>
          ))}
        </AnimatePresence>
      </motion.ul>

      <h2 className="mt-16 text-3xl">Want something else?</h2>
      <p className="mt-2 text-muted">Tell us what you like and get three new ones, as many times as your plan allows.</p>
      <form className="mt-4 flex max-w-xl flex-wrap gap-2" onSubmit={writeMore}>
        <input aria-label="Something you like" maxLength={400} className="field !w-auto min-w-0 flex-1" value={likes} onChange={(e) => setLikes(e.target.value)} placeholder="Football, cooking, I work in a dentist's office…" />
        <button className="btn" disabled={writing}>Write me ideas</button>
      </form>
      {writing && <div className="mt-4"><ThinkingLoader phases={["Thinking about you", "Writing three ideas"]} interval={5000} /></div>}
      <div className="mt-4 grid gap-3 lg:grid-cols-3">
        {written.map((idea, i) => (
          <motion.article key={`${idea.name}${i}`} {...enter(i % 3)} className="card flex flex-col p-5">
            <h3 className="text-2xl">{idea.name}</h3>
            <p className="mt-1 text-sm">{idea.pitch}</p>
            <p className="mt-3 flex-1 text-sm text-muted">{idea.why}</p>
            <p className="mt-3 text-sm">{idea.price}</p>
            <button className="btn mt-4" disabled={busy} onClick={() => choose(idea)}>Start this one</button>
          </motion.article>
        ))}
      </div>

      <div className="mt-14 pb-16">
        {own ? (
          <form {...{}} className="card max-w-lg space-y-4 p-6" onSubmit={(e) => { e.preventDefault(); void choose({ name, offer, pitch: offer, price: "", points: [] }); }}>
            <label className="label">Name<input className="field mt-1.5" required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} /></label>
            <label className="label">What will people get?<textarea className="field mt-1.5" required rows={3} maxLength={300} value={offer} onChange={(e) => setOffer(e.target.value)} /></label>
            <button className="btn" disabled={busy}>Start <ArrowRight className="h-4 w-4" /></button>
          </form>
        ) : (
          <button className="cursor-pointer text-muted underline underline-offset-4 hover:text-ink" onClick={() => setOwn(true)}>I already have my own idea</button>
        )}
      </div>
    </main>
  );
}
