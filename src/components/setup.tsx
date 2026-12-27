"use client";

// Three short questions: which business, what do you want, what's hard? Then the plan is written.
import * as React from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight } from "lucide-react";
import { ThinkingOrb } from "thinking-orbs";
import type { View } from "@/lib/view";
import { GOALS, SAVED_SITE } from "@/lib/goals";
import { ThinkingLoader } from "./affect/thinking-loader";
import { request, useApp } from "./app";
import { ThemeToggle, useTheme } from "./theme";

const slide = { initial: { opacity: 0, y: 30 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0, y: -30 }, transition: { duration: 0.4, ease: [0.22, 1, 0.36, 1] as const } };

export function Setup() {
  const { state, setState, redo } = useApp();
  const known = Boolean(state.fixes.length);
  const theme = useTheme();
  const [step, setStep] = React.useState<"business" | "goal" | "hard" | "writing">("business");
  const [noSite, setNoSite] = React.useState(false);
  const [url, setUrl] = React.useState("");
  const [about, setAbout] = React.useState("");
  const [goal, setGoal] = React.useState("");
  const [hard, setHard] = React.useState("");
  const [error, setError] = React.useState("");

  // Already checked on the front page? Go straight to the second question.
  React.useEffect(() => {
    const saved = localStorage.getItem(SAVED_SITE);
    if (saved) (setUrl(saved), setStep("goal"));
    else if (state.site) setUrl(state.site.url);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const write = async () => {
    setStep("writing");
    setError("");
    try {
      const next = await request<View>("/api/plan", noSite ? { about, goal, hard } : { url, goal, hard });
      localStorage.removeItem(SAVED_SITE);
      setState(next);
      redo(false);
      window.scrollTo(0, 0);
    } catch (err) {
      setError((err as Error).message);
      setStep("business");
    }
  };

  const link = "cursor-pointer text-sm text-label underline underline-offset-4 hover:text-ink";

  return (
    <main className="flex min-h-dvh flex-col px-5 py-6 md:px-10">
      <header className="flex items-center justify-between">
        <p className="font-display text-3xl">Bullpen</p>
        <div className="flex gap-2">
          <ThemeToggle />
          {known && step !== "writing" ? <button className="btn btn-quiet" onClick={() => redo(false)}>Keep my plan</button> : <a className="btn btn-quiet" href="/app/account">Account</a>}
        </div>
      </header>

      <div className="m-auto w-full max-w-3xl py-12">
        <AnimatePresence mode="wait" initial={false}>
          {step === "business" && (
            <motion.form key={noSite ? "about" : "url"} {...slide} onSubmit={(e) => { e.preventDefault(); setError(""); setStep("goal"); }}>
              <h1 className="text-5xl leading-[0.95] md:text-8xl">{noSite ? "Tell us about it" : "What’s your website?"}</h1>
              {noSite ? (
                <textarea autoFocus required minLength={10} maxLength={1500} rows={4} aria-label="Your business" className="mt-10 w-full resize-none border-b border-strong bg-transparent pb-3 text-xl outline-none placeholder:text-muted focus:border-accent md:text-2xl"
                  value={about} onChange={(e) => setAbout(e.target.value)} placeholder="I clean ovens in Leeds for £60. I get most jobs from friends of friends." />
              ) : (
                <input autoFocus required maxLength={300} inputMode="url" autoCapitalize="none" autoCorrect="off" spellCheck={false} aria-label="Your website address" className="mt-10 w-full border-b border-strong bg-transparent pb-3 text-2xl outline-none placeholder:text-muted focus:border-accent md:text-4xl"
                  value={url} onChange={(e) => setUrl(e.target.value)} placeholder="yourbusiness.com" />
              )}
              {noSite && <p className="mt-3 text-sm text-label">What you sell, what you charge and who buys. A new idea works too.</p>}
              {error && <p className="bad mt-5" role="alert">{error}</p>}
              <div className="mt-8 flex flex-wrap items-center gap-6">
                <button className="btn btn-accent !px-7 !py-4 !text-base">Next <ArrowRight className="h-4 w-4" /></button>
                <button type="button" className={link} onClick={() => { setNoSite(!noSite); setError(""); }}>{noSite ? "Use my website instead" : "I don’t have a website"}</button>
              </div>
            </motion.form>
          )}

          {step === "goal" && (
            <motion.div key="goal" {...slide}>
              <h1 className="text-5xl leading-[0.95] md:text-8xl">What do you want most?</h1>
              <div className="mt-10 border-t border-strong">
                {GOALS.map((g) => (
                  <button key={g} onClick={() => { setGoal(g); setStep("hard"); }} className="group flex w-full cursor-pointer items-center justify-between border-b border-strong py-6 text-left transition-[padding,color] duration-300 hover:pl-4 hover:text-accent focus-visible:pl-4">
                    <span className="font-display text-3xl md:text-4xl">{g}</span><ArrowRight className="h-6 w-6 transition-transform duration-300 group-hover:translate-x-1" />
                  </button>
                ))}
              </div>
              <button className={`mt-6 ${link}`} onClick={() => setStep("business")}>{noSite ? "Change what I wrote" : `Not ${url}?`}</button>
            </motion.div>
          )}

          {step === "hard" && (
            <motion.form key="hard" {...slide} onSubmit={(e) => { e.preventDefault(); void write(); }}>
              <h1 className="text-5xl leading-[0.95] md:text-8xl">What&rsquo;s the hardest part right now?</h1>
              <textarea autoFocus maxLength={1000} rows={3} aria-label="The hardest part" className="mt-10 w-full resize-none border-b border-strong bg-transparent pb-3 text-xl outline-none placeholder:text-muted focus:border-accent md:text-2xl" value={hard} onChange={(e) => setHard(e.target.value)} placeholder="Winter is dead, and people go quiet after I send a price." />
              <p className="mt-3 text-sm text-label">A website can&rsquo;t tell us this, and it shapes your plan the most.</p>
              <div className="mt-8 flex flex-wrap items-center gap-6">
                <button className="btn btn-accent !px-7 !py-4 !text-base">Make my plan <ArrowRight className="h-4 w-4" /></button>
                <button type="button" className={link} onClick={() => setStep("goal")}>Back</button>
              </div>
            </motion.form>
          )}

          {step === "writing" && (
            <motion.div key="writing" {...slide} className="flex flex-col items-center text-center" role="status">
              <div className="scale-[2]"><ThinkingOrb state={noSite ? "solving" : "searching"} size={64} theme={theme} /></div>
              <h1 className="mt-14 text-4xl md:text-6xl">Writing your plan</h1>
              <div className="mt-6"><ThinkingLoader phases={[noSite ? "Reading what you wrote" : `Reading ${url}`, "Looking at your market", "Choosing five moves", "Drafting your page"]} interval={4000} /></div>
              <p className="mt-6 text-sm text-label">Usually under a minute.</p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </main>
  );
}
