"use client";

// First run: say where you live, get three new ideas with a rating each, pick one.
import * as React from "react";
import { motion } from "motion/react";
import type { Idea } from "@/lib/ideas";
import type { View } from "@/lib/view";
import { ThinkingLoader } from "./affect/thinking-loader";
import { request, useApp } from "./app";
import { enter } from "./fx";
import { ThemeToggle } from "./theme";

const SAVED = "bullpen-ideas";
const SEEN = "bullpen-seen";

const seen = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(SEEN) || "[]");
  } catch {
    return [];
  }
};

export function Setup() {
  const { setState } = useApp();
  const [town, setTown] = React.useState("");
  const [country, setCountry] = React.useState("");
  const [interest, setInterest] = React.useState("");
  const [ideas, setIdeas] = React.useState<Idea[]>([]);
  const [open, setOpen] = React.useState("");
  const [busy, setBusy] = React.useState<"" | "start" | "write">("");
  const [error, setError] = React.useState("");

  // Keep the ideas through a refresh, so it doesn't cost another go.
  React.useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(SAVED) || "null");
      if (saved) (setTown(saved.town), setCountry(saved.country), setInterest(saved.interest), setIdeas(saved.ideas));
    } catch {}
  }, []);

  const write = async (event?: React.FormEvent) => {
    event?.preventDefault();
    setBusy("write");
    setError("");
    try {
      const result = await request<{ ideas: Idea[] }>("/api/ideas", { town, country, interest, avoid: seen() });
      localStorage.setItem(SEEN, JSON.stringify([...seen(), ...result.ideas.map((i) => i.name.slice(0, 60))].slice(-60)));
      setIdeas(result.ideas);
      setOpen("");
      sessionStorage.setItem(SAVED, JSON.stringify({ town, country, interest, ideas: result.ideas }));
      window.scrollTo(0, 0);
    } catch (err) {
      setError((err as Error).message);
    }
    setBusy("");
  };

  const choose = async (idea: Idea) => {
    setBusy("start");
    setError("");
    try {
      setState(await request<View>("/api/setup", { idea, town, country }));
      sessionStorage.removeItem(SAVED);
      window.scrollTo(0, 0);
    } catch (err) {
      setError((err as Error).message);
      setBusy("");
    }
  };

  const link = "cursor-pointer underline underline-offset-4 hover:text-ink";
  const loader = busy === "write" && <div className="mt-6 flex justify-center"><ThinkingLoader phases={["Looking at your area", "Thinking of ideas", "Throwing out weak ones", "Rating the best three"]} interval={5000} /></div>;

  return (
    <main className="flex min-h-dvh flex-col px-5 py-6">
      <header className="flex items-center justify-between">
        <p className="font-display text-3xl">Bullpen</p>
        <div className="flex gap-2">
          <ThemeToggle />
          <a className="btn btn-quiet" href="/app/account">Account</a>
        </div>
      </header>

      {ideas.length === 0 ? (
        <form onSubmit={write} className="m-auto w-full max-w-sm py-10">
          <h1 className="text-center text-4xl">Where do you live?</h1>
          <p className="mt-2 text-center text-muted">Your ideas are made for the businesses around you.</p>
          <label className="label mt-7">Town or city<input autoFocus required maxLength={80} autoComplete="address-level2" className="field mt-1.5" value={town} onChange={(e) => setTown(e.target.value)} /></label>
          <label className="label mt-4">Country<input required maxLength={80} autoComplete="country-name" className="field mt-1.5" value={country} onChange={(e) => setCountry(e.target.value)} /></label>
          <label className="label mt-4">Something you like (optional)<input maxLength={200} className="field mt-1.5" value={interest} onChange={(e) => setInterest(e.target.value)} placeholder="Food, cars, football…" /></label>
          <button className="btn mt-6 w-full !py-4 !text-base" disabled={Boolean(busy)}>Get my 3 ideas</button>
          {loader}
          {error && <p className="bad mt-5" role="alert">{error}</p>}
        </form>
      ) : (
        <div className="mx-auto w-full max-w-xl py-10">
          <h1 className="text-center text-4xl">Pick one</h1>
          <p className="mt-2 text-center text-muted">For {town}. Ratings are the AI&rsquo;s own estimate, not a promise.</p>
          {ideas.map((idea, i) => (
            <motion.article key={idea.name} {...enter(i * 2)} className="card mt-4 p-6">
              <div className="flex items-start justify-between gap-4">
                <h2 className="text-3xl">{idea.name}</h2>
                <p className="shrink-0 text-right"><span className="font-display text-4xl">{idea.viability}</span><span className="text-muted">/10</span><span className="block text-xs text-muted">viability</span></p>
              </div>
              <div className="mt-2 h-px bg-line"><motion.div className="h-px bg-ink" initial={{ width: 0 }} animate={{ width: `${idea.viability * 10}%` }} transition={{ duration: 0.9, delay: 0.2 }} /></div>
              <p className="mt-4 text-lg">{idea.pitch}</p>
              <p className="mt-2">{idea.price}</p>
              <p className="mt-2 text-sm text-muted">Risk: {idea.risk}</p>
              {open === idea.name && (
                <dl className="mt-4 space-y-3 border-t border-line pt-4 text-sm">
                  {([["Who buys", idea.whoBuys], ["What they get", idea.whatTheyGet], ["Free sample to make", idea.freeSample], ["Message to send", idea.messageToSend], ["First 60 days", idea.sixtyDayPath]] as const).map(([term, value]) => (
                    <div key={term}><dt className="font-medium">{term}</dt><dd className="text-muted">{value}</dd></div>
                  ))}
                </dl>
              )}
              <div className="mt-5 flex flex-wrap items-center gap-3">
                <button className="btn" disabled={Boolean(busy)} onClick={() => choose(idea)}>Start this one</button>
                <button className={`text-sm text-muted ${link}`} aria-expanded={open === idea.name} onClick={() => setOpen(open === idea.name ? "" : idea.name)}>{open === idea.name ? "Less" : "How it works"}</button>
              </div>
            </motion.article>
          ))}
          <div className="mt-6 flex flex-wrap justify-center gap-4 text-sm text-muted">
            <button className={link} disabled={Boolean(busy)} onClick={() => write()}>Give me 3 different ones</button>
            <button className={link} onClick={() => { setIdeas([]); sessionStorage.removeItem(SAVED); }}>Change my town</button>
          </div>
          {loader}
          {error && <p className="bad mt-5" role="alert">{error}</p>}
        </div>
      )}
    </main>
  );
}
