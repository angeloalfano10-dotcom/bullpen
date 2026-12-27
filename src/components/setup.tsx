"use client";

// First run: say where you are, then pick from ideas that appear straight away. No skills needed.
import * as React from "react";
import { animate } from "animejs";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, ArrowRight, Shuffle } from "lucide-react";
import type { Idea } from "@/lib/ideas";
import { STARTERS, type Starter } from "@/lib/starter-ideas";
import type { State } from "@/lib/state";
import { TextReveal } from "./affect/text-reveal";
import { ThinkingLoader } from "./affect/thinking-loader";
import { request, useApp } from "./app";
import { enter, spring } from "./fx";
import { ThemeToggle } from "./theme";

type Step = "where" | "ideas" | "own";
type Choice = { name: string; pitch: string; offer: string; price: string; points: string[] };

const titled = (s: string) => s.trim().replace(/\b\w/g, (c) => c.toUpperCase());

export function Setup() {
  const { setState } = useApp();
  const [step, setStep] = React.useState<Step>("where");
  const [city, setCity] = React.useState("");
  const [country, setCountry] = React.useState("United States");
  const [local, setLocal] = React.useState<Idea[] | null>(null);
  const [searching, setSearching] = React.useState(false);
  const [searchError, setSearchError] = React.useState("");
  const [likes, setLikes] = React.useState("");
  const [filters, setFilters] = React.useState({ noCar: false, cheap: false });
  const [open, setOpen] = React.useState("");
  const [surprise, setSurprise] = React.useState<{ idea: Starter; settled: boolean } | null>(null);
  const [name, setName] = React.useState("");
  const [offer, setOffer] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState("");
  const asked = React.useRef("");
  const spin = React.useRef<{ cancel(): void } | null>(null);

  // Arriving from the front page with a city goes straight to the ideas.
  const arrived = React.useRef(false);
  React.useEffect(() => {
    const given = new URLSearchParams(window.location.search).get("city")?.trim().slice(0, 60);
    if (given) {
      arrived.current = true;
      setCity(given);
      setStep("ideas");
    }
  }, []);
  React.useEffect(() => {
    if (arrived.current && city) {
      arrived.current = false;
      void search("");
    }
  }, [city]); // eslint-disable-line react-hooks/exhaustive-deps

  const shown = STARTERS.filter((i) => (!filters.noCar || !i.car) && (!filters.cheap || i.cost <= 50));

  const search = async (skills: string) => {
    const key = `${city}|${country}|${skills}`;
    if (asked.current === key) return;
    asked.current = key;
    setSearching(true);
    setSearchError("");
    setLocal(null);
    try {
      const found = (await request<{ ideas: Idea[] }>("/api/ideas", { city, country, skills })).ideas;
      if (asked.current === key) setLocal(found);
    } catch (err) {
      if (asked.current !== key) return;
      asked.current = "";
      setSearchError((err as Error).message);
    }
    if (asked.current === key || !asked.current) setSearching(false);
  };

  const choose = async (idea: Choice) => {
    setBusy(true);
    setError("");
    try {
      setState(await request<State>("/api/setup", { city: titled(city), country, idea }));
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };
  const start = (i: Choice) => choose({ name: i.name, pitch: i.pitch, offer: i.offer, price: i.price, points: i.points });
  const starterChoice = (i: Starter) => ({ ...i, name: `${titled(city)} ${i.name}` });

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

  const where = (event: React.FormEvent) => {
    event.preventDefault();
    setStep("ideas");
    void search("");
  };

  return (
    <main className="relative mx-auto min-h-dvh max-w-6xl px-5 py-8 md:px-10">
      <header className="flex items-center justify-between">
        <p className="font-display text-3xl">Bullpen</p>
        <div className="ml-auto mr-2"><ThemeToggle /></div>
        {step !== "where" && (
          <button className="btn btn-quiet" onClick={() => (setStep("where"), setSurprise(null))}><ArrowLeft className="h-4 w-4" /> Back</button>
        )}
      </header>
      {error && <p className="bad mt-6" role="alert">{error}</p>}

      <AnimatePresence mode="wait">
        {step === "where" && (
          <motion.section key="where" exit={{ opacity: 0, x: -30 }} className="mx-auto flex max-w-3xl flex-col items-center pt-14 text-center md:pt-20">
              <h1 className="text-5xl leading-[1.04] md:text-7xl"><TextReveal as="span" by="char" stagger={28} text="Start a small business this week" /></h1>
              <motion.p {...enter(10)} className="mt-6 max-w-md text-lg text-muted">No experience needed. Tell us where you are and we will suggest what to do.</motion.p>
              <motion.form {...enter(13)} onSubmit={where} className="card mt-10 w-full max-w-md space-y-4 p-6 text-left">
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="label">City<input className="field mt-1.5" required autoFocus maxLength={60} value={city} onChange={(e) => setCity(e.target.value)} placeholder="Austin" /></label>
                  <label className="label">Country<input className="field mt-1.5" required maxLength={60} value={country} onChange={(e) => setCountry(e.target.value)} /></label>
                </div>
                <button className="btn w-full !py-3.5 !text-base">Show me ideas <ArrowRight className="h-4 w-4" /></button>
                <button type="button" className="w-full cursor-pointer text-sm text-muted underline underline-offset-4 hover:text-ink" onClick={() => setStep("own")}>I already have a business</button>
              </motion.form>
          </motion.section>
        )}

        {step === "own" && (
          <motion.form key="own" {...enter()} exit={{ opacity: 0 }} className="mx-auto max-w-lg space-y-4 pt-16" onSubmit={(e) => { e.preventDefault(); void choose({ name, offer, pitch: offer, price: "", points: [] }); }}>
            <h1 className="text-4xl">Tell us about it</h1>
            <label className="label">Business name<input className="field mt-1.5" required value={name} onChange={(e) => setName(e.target.value)} /></label>
            <label className="label">What do you sell?<textarea className="field mt-1.5" required rows={3} value={offer} onChange={(e) => setOffer(e.target.value)} placeholder="Window cleaning for small shops, weekly or monthly" /></label>
            <label className="label">City<input className="field mt-1.5" required value={city} onChange={(e) => setCity(e.target.value)} /></label>
            <button className="btn w-full" disabled={busy}>Continue <ArrowRight className="h-4 w-4" /></button>
          </motion.form>
        )}

        {step === "ideas" && (
          <motion.section key="ideas" initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} transition={spring} className="pt-10">
            <div className="flex flex-wrap items-end justify-between gap-6">
              <div>
                <h1 className="text-4xl md:text-6xl">Ideas for {titled(city)}</h1>
                <p className="mt-2 max-w-md text-muted">Anyone can learn these. Pick one, or let us pick for you.</p>
              </div>
              <button className="btn !px-6 !py-3.5 !text-base" onClick={surpriseMe}><Shuffle className="h-4 w-4" /> Surprise me</button>
            </div>

            {surprise && (
              <motion.div {...enter()} className={`card mt-8 p-7 text-center md:p-10 ${surprise.settled ? "" : "halo"}`} aria-live="polite">
                <h2 className="text-4xl md:text-5xl">{surprise.idea.name}</h2>
                <motion.div animate={{ opacity: surprise.settled ? 1 : 0.2 }}>
                  <p className="mx-auto mt-3 max-w-md text-muted">{surprise.idea.pitch}</p>
                  <p className="mt-3 text-sm">{surprise.idea.price}. About ${surprise.idea.cost} to start.</p>
                  <div className="mt-6 flex flex-wrap justify-center gap-2">
                    <button className="btn" disabled={busy || !surprise.settled} onClick={() => start(starterChoice(surprise.idea))}>Start this one <ArrowRight className="h-4 w-4" /></button>
                    <button className="btn btn-quiet" disabled={!surprise.settled} onClick={surpriseMe}>Another</button>
                  </div>
                </motion.div>
              </motion.div>
            )}

            <div className="mt-12 flex flex-wrap items-center gap-2">
              <h2 className="mr-auto text-2xl">Easy to start</h2>
              {([["noCar", "No car needed"], ["cheap", "Under $50 to start"]] as const).map(([key, label]) => (
                <button key={key} aria-pressed={filters[key]} className={`btn ${filters[key] ? "" : "btn-quiet"}`} onClick={() => setFilters({ ...filters, [key]: !filters[key] })}>{label}</button>
              ))}
            </div>
            <motion.ul layout className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <AnimatePresence mode="popLayout">
                {shown.map((idea, i) => (
                  <motion.li layout key={idea.name} {...enter(i)} exit={{ opacity: 0, scale: 0.95 }} className="card flex flex-col p-5">
                    <button className="cursor-pointer text-left" aria-expanded={open === idea.name} onClick={() => setOpen(open === idea.name ? "" : idea.name)}>
                      <h3 className="text-2xl">{idea.name}</h3>
                      <p className="mt-1 text-sm text-muted">{idea.pitch}</p>
                      <p className="mt-3 text-sm">{idea.price}</p>
                    </button>
                    <AnimatePresence initial={false}>
                      {open === idea.name && (
                        <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                          <p className="mt-3 border-t border-line pt-3 text-sm text-muted">About ${idea.cost} to start{idea.car ? ", and you need a car" : ""}. First week: {idea.firstWeek}</p>
                          <button className="btn mt-4 w-full" disabled={busy} onClick={() => start(starterChoice(idea))}>Start this one</button>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.li>
                ))}
              </AnimatePresence>
            </motion.ul>
            <p className="mt-3 text-xs text-muted">Prices are rough US starting points. Check what others charge near you, and whether you need a permit.</p>

            <h2 className="mt-14 text-2xl">Picked for {titled(city)}</h2>
            <div className="mt-4">
              {searching && <ThinkingLoader phases={[`Looking at ${titled(city)}`, "Comparing prices", "Writing three ideas"]} interval={6000} />}
              {searchError && (
                <p className="bad">{searchError} <button className="cursor-pointer underline" onClick={() => search(likes)}>Try again</button></p>
              )}
            </div>
            <div className="grid gap-3 lg:grid-cols-3">
              {local?.map((idea, i) => (
                <motion.article key={idea.name} {...enter(i * 2)} className="card flex flex-col p-5">
                  <h3 className="text-2xl">{idea.name}</h3>
                  <p className="mt-1 text-sm">{idea.pitch}</p>
                  <p className="mt-3 flex-1 text-sm text-muted">{idea.why}</p>
                  <p className="mt-3 text-sm">{idea.price}</p>
                  <button className="btn mt-4" disabled={busy} onClick={() => start(idea)}>Start this one</button>
                </motion.article>
              ))}
            </div>
            <form className="mt-6 flex max-w-xl flex-wrap gap-2 pb-16" onSubmit={(e) => { e.preventDefault(); void search(likes); }}>
              <input aria-label="Something you like or have" className="field !w-auto min-w-0 flex-1" value={likes} onChange={(e) => setLikes(e.target.value)} placeholder="Optional: something you like or own" />
              <button className="btn btn-quiet" disabled={searching || !likes.trim()}>Search again</button>
            </form>
          </motion.section>
        )}
      </AnimatePresence>
    </main>
  );
}
