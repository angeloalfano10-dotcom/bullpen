"use client";

// First run: say where you are, pick an idea, start. Nothing is pretended.
import * as React from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight } from "lucide-react";
import type { Idea } from "@/lib/ideas";
import type { State } from "@/lib/state";
import { request, useApp } from "./app";
import { enter, spring } from "./fx";

const WAIT = ["Searching what people need near you…", "Comparing prices…", "Writing up three ideas…"];
const HEADLINE = ["Let’s", "get", "your", "first", "customer"];

export function Setup() {
  const { setState } = useApp();
  const [mode, setMode] = React.useState<"find" | "own">("find");
  const [city, setCity] = React.useState("");
  const [country, setCountry] = React.useState("United States");
  const [skills, setSkills] = React.useState("");
  const [name, setName] = React.useState("");
  const [offer, setOffer] = React.useState("");
  const [ideas, setIdeas] = React.useState<Idea[] | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState("");
  const [wait, setWait] = React.useState(0);

  React.useEffect(() => {
    if (!busy) return setWait(0);
    const timer = setInterval(() => setWait((n) => Math.min(n + 1, WAIT.length - 1)), 6000);
    return () => clearInterval(timer);
  }, [busy]);

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setError("");
    try {
      await work();
    } catch (err) {
      setError((err as Error).message);
    }
    setBusy(false);
  };

  const choose = (idea: Partial<Idea>) => run(async () => setState(await request<State>("/api/setup", { city, country, idea })));

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (mode === "own") return void choose({ name, offer, pitch: offer, price: "", points: [] });
    void run(async () => setIdeas((await request<{ ideas: Idea[] }>("/api/ideas", { city, country, skills })).ideas));
  };

  return (
    <main className="mx-auto max-w-2xl px-4 py-10 md:py-20">
      <motion.p {...enter()} className="font-display title text-3xl">Bullpen</motion.p>
      <h1 className="mt-8 text-5xl leading-[1.05] md:text-7xl">
        {ideas ? (
          <span className="title">Pick your venture</span>
        ) : (
          HEADLINE.map((word, i) => (
            <motion.span key={word} className={`mr-[0.25em] inline-block ${i > 2 ? "text-gold" : ""}`} initial={{ opacity: 0, y: 40, rotateX: -70, filter: "blur(12px)" }} animate={{ opacity: 1, y: 0, rotateX: 0, filter: "blur(0px)" }} transition={{ ...spring, delay: 0.15 + i * 0.09 }}>
              {word}
            </motion.span>
          ))
        )}
      </h1>
      <motion.p {...enter(9)} className="mt-4 max-w-md text-lg text-muted">
        {ideas ? "Choose one. You can change anything later." : "Tell us a little. Your team helps with every step, and you level up as you go."}
      </motion.p>
      {error && <p className="bad mt-6" role="alert">{error}</p>}

      <AnimatePresence mode="wait">
        {ideas ? (
          <motion.div key="ideas" className="mt-10 space-y-4" exit={{ opacity: 0, y: -16 }}>
            {ideas.map((idea, i) => (
              <motion.article key={idea.name} {...enter(i * 2)} whileHover={{ scale: 1.015 }} className="card p-6">
                <div className="flex items-baseline justify-between gap-4">
                  <h2 className="text-3xl">{idea.name}</h2>
                  <span className="shrink-0 rounded-full bg-mint-soft px-3 py-1 text-sm font-medium text-mint">{idea.price}</span>
                </div>
                <p className="mt-2">{idea.pitch}</p>
                <dl className="mt-3 space-y-1 text-sm text-muted">
                  <div><dt className="inline font-medium text-gold">Why here: </dt><dd className="inline">{idea.why}</dd></div>
                  <div><dt className="inline font-medium text-gold">First week: </dt><dd className="inline">{idea.firstWeek}</dd></div>
                </dl>
                <button className="btn mt-5" disabled={busy} onClick={() => choose(idea)}>Start this one <ArrowRight className="h-4 w-4" /></button>
              </motion.article>
            ))}
            <button className="btn btn-quiet" onClick={() => setIdeas(null)}>Back</button>
          </motion.div>
        ) : (
          <motion.form key="form" {...enter(11)} exit={{ opacity: 0, y: -16 }} onSubmit={submit} className={`card mt-10 space-y-5 p-6 md:p-8 ${busy ? "halo" : ""}`}>
            <div className="grid grid-cols-2 gap-1 rounded-full border border-line bg-black/30 p-1">
              {([["find", "Find me an idea"], ["own", "I have a business"]] as const).map(([value, label]) => (
                <button key={value} type="button" aria-pressed={mode === value} onClick={() => setMode(value)} className={`relative cursor-pointer rounded-full py-2.5 text-sm font-medium ${mode === value ? "text-[#191105]" : "text-muted"}`}>
                  {mode === value && <motion.span layoutId="mode" transition={spring} className="absolute inset-0 rounded-full bg-gradient-to-br from-[#f6dca6] to-[#c4924a]" />}
                  <span className="relative">{label}</span>
                </button>
              ))}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="label">City<input className="field mt-1.5" required value={city} onChange={(e) => setCity(e.target.value)} placeholder="Austin" /></label>
              <label className="label">Country<input className="field mt-1.5" required value={country} onChange={(e) => setCountry(e.target.value)} /></label>
            </div>
            {mode === "find" ? (
              <label className="label">What are you good at? <span className="font-normal text-muted">(optional)</span>
                <textarea className="field mt-1.5" rows={2} value={skills} onChange={(e) => setSkills(e.target.value)} placeholder="Cleaning, design, fixing bikes, I have a car…" />
              </label>
            ) : (
              <>
                <label className="label">Business name<input className="field mt-1.5" required value={name} onChange={(e) => setName(e.target.value)} /></label>
                <label className="label">What do you sell?<textarea className="field mt-1.5" required rows={2} value={offer} onChange={(e) => setOffer(e.target.value)} placeholder="Window cleaning for small shops, weekly or monthly" /></label>
              </>
            )}
            <button className="btn w-full !py-3.5 !text-base" disabled={busy}>{mode === "find" ? "Show me 3 ideas" : "Start"} <ArrowRight className="h-4 w-4" /></button>
            {busy && mode === "find" && <p className="busy text-center text-sm">{WAIT[wait]} This takes under a minute.</p>}
          </motion.form>
        )}
      </AnimatePresence>
    </main>
  );
}
