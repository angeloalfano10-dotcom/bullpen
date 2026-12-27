"use client";

// The front door: ask the question, then answer it with a real check of the visitor's own website.
import * as React from "react";
import Link from "next/link";
import { BorderBeam } from "border-beam";
import { ThinkingOrb } from "thinking-orbs";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Check, Minus } from "lucide-react";
import { Magnetic } from "@/components/kit/magnetic";
import { RotatingWord } from "@/components/kit/rotating-word";
import { SlidingNumber } from "@/components/kit/sliding-number";
import { useTheme } from "@/components/theme";
import { SAVED_SITE } from "@/lib/goals";
import type { SiteCheck } from "@/lib/site-check";

const WORDS = ["bakery", "garage", "salon", "studio", "clinic", "café", "gym", "shop"];
const ease = [0.22, 1, 0.36, 1] as const;

export function Hero() {
  const theme = useTheme();
  const [url, setUrl] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState("");
  const [check, setCheck] = React.useState<SiteCheck | null>(null);

  const run = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/check", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url }) });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json) throw new Error(json?.error || "We couldn't check that website. Try again.");
      localStorage.setItem(SAVED_SITE, url);
      setCheck(json);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setError((err as Error).message);
    }
    setBusy(false);
  };

  return (
    <section className="mx-auto max-w-[88rem] px-5 pb-16 pt-8 md:px-10 md:pb-16 md:pt-8">
      <AnimatePresence mode="wait" initial={false}>
        {check ? <Report key="report" check={check} again={() => setCheck(null)} /> : (
          <motion.div key="ask" exit={{ opacity: 0, y: -30, filter: "blur(10px)" }} transition={{ duration: 0.35 }}>
            <h1 className="text-[11.8vw] sm:text-[clamp(3.1rem,min(10.4vw,17.5vh),10rem)] leading-[0.9] tracking-[-0.045em]">
              <span className="sr-only">What would make your business 10x better?</span>
              <span aria-hidden>
                {["What would make", null, "10x better?"].map((line, i) => (
                  <span key={i} className="block overflow-hidden pb-[0.1em]">
                    <motion.span className="block" initial={{ y: "110%" }} animate={{ y: 0 }} transition={{ duration: 1.1, delay: 0.1 + i * 0.11, ease }}>
                      {line ?? <>your <RotatingWord words={WORDS} /></>}
                    </motion.span>
                  </span>
                ))}
              </span>
            </h1>

            <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, delay: 0.55, ease }} className="mt-7 grid grid-cols-1 items-end gap-8 md:mt-8 md:grid-cols-[minmax(0,36rem)_1fr]">
              <div>
                <BorderBeam colorVariant="ocean" staticColors theme={theme} borderRadius={10} duration={busy ? 1.2 : 4} strength={busy ? 1 : 0.75}>
                  <form onSubmit={run} className="flex items-center gap-2 rounded-[10px] border border-strong bg-night p-2 pl-4">
                    {busy && <ThinkingOrb state="searching" size={32} theme={theme} />}
                    <input required inputMode="url" autoCapitalize="none" autoCorrect="off" spellCheck={false} aria-label="Your website address" placeholder="yourbusiness.com" disabled={busy}
                      className="min-w-0 flex-1 bg-transparent py-3 text-lg outline-none placeholder:text-muted" value={url} onChange={(e) => setUrl(e.target.value)} />
                    <button className="btn btn-accent !py-3.5 !text-base" disabled={busy}>{busy ? "Reading it" : "Check it"}{!busy && <ArrowRight className="h-4 w-4" />}</button>
                  </form>
                </BorderBeam>
                {error ? <p className="bad mt-3" role="alert">{error}</p> : <p className="mt-3 text-sm text-label">Free, and no account needed. <Link href="/signup" className="underline underline-offset-4">I don&rsquo;t have a website</Link></p>}
              </div>
              <p className="max-w-sm text-lg leading-snug text-label md:justify-self-end">Bullpen finds the moves that would grow your business, does the work, and keeps every customer and quote in one place.</p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

function Report({ check, again }: { check: SiteCheck; again: () => void }) {
  const [score, setScore] = React.useState(0);
  React.useEffect(() => {
    const timer = setTimeout(() => setScore(check.score), 250);
    return () => clearTimeout(timer);
  }, [check.score]);
  const wrong = check.findings.filter((f) => !f.ok);
  const right = check.findings.filter((f) => f.ok);
  return (
    <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease }} className="grid grid-cols-1 gap-10 md:grid-cols-[1fr_1.15fr] md:gap-16" aria-live="polite">
      <div className="md:sticky md:top-10 md:self-start">
        <h1 className="break-words text-3xl md:text-4xl">{check.host}</h1>
        <p className="font-display mt-2 text-[clamp(9rem,21vw,19rem)] leading-none"><SlidingNumber value={score} /></p>
        <p className="mt-4 text-lg text-label">out of 100, from {check.findings.length} things we measured on your page.</p>
        <div className="mt-7 flex flex-wrap items-center gap-4">
          <Magnetic intensity={0.25} range={120}><Link href="/signup" className="btn btn-accent !px-7 !py-4 !text-base">Get my growth plan <ArrowRight className="h-4 w-4" /></Link></Magnetic>
          <button className="cursor-pointer text-sm text-label underline underline-offset-4" onClick={again}>Check another</button>
        </div>
      </div>
      <div className="card p-5 md:p-8">
        <h2 className="text-3xl">{wrong.length ? `${wrong.length} ${wrong.length === 1 ? "thing" : "things"} to fix` : "Nothing broken here"}</h2>
        {!wrong.length && <p className="mt-2 text-muted">The basics are right. Your plan will look at your offer, prices and wording instead.</p>}
        <ul className="mt-4">
          {wrong.map((f, i) => (
            <motion.li key={f.id} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.35 + i * 0.08, duration: 0.5, ease }} className="flex gap-4 border-t border-line py-4">
              <Minus className="mt-1 h-4 w-4 shrink-0" aria-label="To fix" />
              <div><p className="font-medium">{f.title}</p><p className="mt-0.5 text-sm text-muted">{f.why}</p></div>
            </motion.li>
          ))}
        </ul>
        {right.length > 0 && (
          <div className="border-t border-line pt-4">
            <p className="text-sm text-muted">Already right</p>
            <ul className="mt-2 grid gap-x-6 gap-y-1.5 text-sm sm:grid-cols-2">{right.map((f) => <li key={f.id} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden /> <span className="min-w-0 break-words">{f.title}</span></li>)}</ul>
          </div>
        )}
        {check.partial && <p className="mt-4 text-sm text-muted">This page builds itself inside the browser, so we couldn&rsquo;t read its wording. Those checks were left out.</p>}
      </div>
    </motion.div>
  );
}
