"use client";

// First run: say where you are, pick an idea, start. Nothing is pretended.
import * as React from "react";
import type { Idea } from "@/lib/ideas";
import type { State } from "@/lib/state";
import { request, useApp } from "./app";

const WAIT = ["Searching what people need near you…", "Comparing prices…", "Writing up three ideas…"];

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

  const choose = (idea: Partial<Idea>) =>
    run(async () => setState(await request<State>("/api/setup", { city, country, idea })));

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (mode === "own") return void choose({ name, offer, pitch: offer, price: "", points: [] });
    void run(async () => setIdeas((await request<{ ideas: Idea[] }>("/api/ideas", { city, country, skills })).ideas));
  };

  return (
    <main className="mx-auto max-w-2xl px-4 py-12 md:py-20">
      <p className="font-display text-2xl">Bullpen</p>
      <h1 className="mt-10 text-4xl leading-tight md:text-5xl">{ideas ? "Pick one to start with" : "Let’s get your first customer"}</h1>
      <p className="mt-3 text-muted">
        {ideas ? "You can change anything later." : "Tell us a little. Your team helps with each step and you see your progress as you go."}
      </p>
      {error && <p className="bad mt-6" role="alert">{error}</p>}

      {ideas ? (
        <div className="mt-8 space-y-4">
          {ideas.map((idea, i) => (
            <article key={idea.name} className="card rise p-5" style={{ animationDelay: `${i * 0.08}s` }}>
              <div className="flex items-baseline justify-between gap-4">
                <h2 className="text-2xl">{idea.name}</h2>
                <span className="shrink-0 text-sm font-medium text-moss">{idea.price}</span>
              </div>
              <p className="mt-1">{idea.pitch}</p>
              <dl className="mt-3 space-y-1 text-sm text-muted">
                <div><dt className="inline font-medium text-ink">Why here: </dt><dd className="inline">{idea.why}</dd></div>
                <div><dt className="inline font-medium text-ink">First week: </dt><dd className="inline">{idea.firstWeek}</dd></div>
              </dl>
              <button className="btn mt-4" disabled={busy} onClick={() => choose(idea)}>Start this one</button>
            </article>
          ))}
          <button className="btn btn-quiet" onClick={() => setIdeas(null)}>Back</button>
        </div>
      ) : (
        <form onSubmit={submit} className="card mt-8 space-y-5 p-5 md:p-7">
          <div className="grid grid-cols-2 gap-2">
            {([["find", "Find me an idea"], ["own", "I have a business"]] as const).map(([value, label]) => (
              <button key={value} type="button" aria-pressed={mode === value} onClick={() => setMode(value)}
                className={`btn ${mode === value ? "" : "btn-quiet"}`}>{label}</button>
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
          <button className="btn w-full" disabled={busy}>{mode === "find" ? "Show me 3 ideas" : "Start"}</button>
          {busy && mode === "find" && <p className="busy text-center text-sm">{WAIT[wait]} This takes under a minute.</p>}
        </form>
      )}
    </main>
  );
}
