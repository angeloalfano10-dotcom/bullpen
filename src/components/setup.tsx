"use client";

// First run: one idea at a time. Say yes, or ask for another.
import * as React from "react";
import { AnimatePresence, motion } from "motion/react";
import type { Idea } from "@/lib/ideas";
import { STARTERS } from "@/lib/starter-ideas";
import type { View } from "@/lib/view";
import { ThinkingLoader } from "./affect/thinking-loader";
import { request, useApp } from "./app";
import { ThemeToggle } from "./theme";

type Choice = Pick<Idea, "name" | "pitch" | "offer" | "price" | "points"> & { why?: string };

const shuffled = <T,>(list: T[]) => list.map((item) => [Math.random(), item] as const).sort((a, b) => a[0] - b[0]).map(([, item]) => item);

export function Setup() {
  const { setState } = useApp();
  const [ideas, setIdeas] = React.useState<Choice[]>(() => shuffled(STARTERS));
  const [at, setAt] = React.useState(0);
  const [mode, setMode] = React.useState<"pick" | "likes" | "own">("pick");
  const [likes, setLikes] = React.useState("");
  const [name, setName] = React.useState("");
  const [offer, setOffer] = React.useState("");
  const [busy, setBusy] = React.useState<"" | "start" | "write">("");
  const [error, setError] = React.useState("");
  const idea = ideas[at % ideas.length];

  const choose = async (i: Choice) => {
    setBusy("start");
    setError("");
    try {
      setState(await request<View>("/api/setup", { idea: { name: i.name, pitch: i.pitch, offer: i.offer, price: i.price, points: i.points } }));
      window.scrollTo(0, 0);
    } catch (err) {
      setError((err as Error).message);
      setBusy("");
    }
  };

  const write = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy("write");
    setError("");
    try {
      const { ideas: written } = await request<{ ideas: Idea[] }>("/api/ideas", { likes });
      setIdeas((old) => [...written, ...old]);
      setAt(0);
      setMode("pick");
    } catch (err) {
      setError((err as Error).message);
    }
    setBusy("");
  };

  const link = "cursor-pointer underline underline-offset-4 hover:text-ink";
  return (
    <main className="flex min-h-dvh flex-col px-5 py-6">
      <header className="flex items-center justify-between">
        <p className="font-display text-3xl">Bullpen</p>
        <div className="flex gap-2">
          <ThemeToggle />
          <a className="btn btn-quiet" href="/app/account">Account</a>
        </div>
      </header>

      <div className="m-auto w-full max-w-md py-10 text-center">
        {mode === "pick" && (
          <>
            <h1 className="text-3xl text-muted">How about this?</h1>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={idea.name} initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -40 }} transition={{ duration: 0.18 }} className="card mt-6 px-7 py-12" aria-live="polite">
                <h2 className="text-5xl">{idea.name}</h2>
                <p className="mx-auto mt-4 max-w-xs text-lg text-muted">{idea.pitch}</p>
                <p className="mt-6 text-xl">Charge {idea.price}</p>
                {idea.why && <p className="mx-auto mt-4 max-w-xs border-t border-line pt-4 text-sm text-muted">Why they pay: {idea.why}</p>}
              </motion.div>
            </AnimatePresence>
            <button className="btn mt-5 w-full !py-4 !text-base" disabled={Boolean(busy)} onClick={() => choose(idea)}>Yes, start this</button>
            <button className="btn btn-quiet mt-3 w-full !py-4 !text-base" disabled={Boolean(busy)} onClick={() => setAt(at + 1)}>Show me another</button>
            <p className="mt-6 text-sm text-muted">
              <button className={link} onClick={() => setMode("likes")}>Make it about something I like</button>
              <span className="mx-3" aria-hidden>or</span>
              <button className={link} onClick={() => setMode("own")}>use my own idea</button>
            </p>
          </>
        )}

        {mode === "likes" && (
          <form onSubmit={write}>
            <h1 className="text-4xl">What do you like?</h1>
            <input autoFocus required aria-label="Something you like" maxLength={400} className="field mt-6 text-center" value={likes} onChange={(e) => setLikes(e.target.value)} placeholder="Football, cooking, dogs…" />
            <button className="btn mt-3 w-full !py-4 !text-base" disabled={Boolean(busy)}>Show me ideas</button>
            {busy === "write" && <div className="mt-5 flex justify-center"><ThinkingLoader phases={["Thinking about you", "Writing ideas"]} interval={5000} /></div>}
          </form>
        )}

        {mode === "own" && (
          <form className="space-y-4 text-left" onSubmit={(e) => { e.preventDefault(); void choose({ name, offer, pitch: offer, price: "", points: [] }); }}>
            <h1 className="text-center text-4xl">Your idea</h1>
            <label className="label">Name<input autoFocus className="field mt-1.5" required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} /></label>
            <label className="label">What will people get?<textarea className="field mt-1.5" required rows={3} maxLength={300} value={offer} onChange={(e) => setOffer(e.target.value)} /></label>
            <button className="btn w-full !py-4 !text-base" disabled={Boolean(busy)}>Start</button>
          </form>
        )}

        {mode !== "pick" && <button className={`mt-6 text-sm text-muted ${link}`} onClick={() => { setMode("pick"); setError(""); }}>Back</button>}
        {error && <p className="bad mt-5" role="alert">{error}</p>}
      </div>
    </main>
  );
}
