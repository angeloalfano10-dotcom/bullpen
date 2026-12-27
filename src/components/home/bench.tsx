"use client";

// The team, shown by what each one hands over. Same made-up shop as the makeover above it.
import * as React from "react";
import { AnimatePresence, motion } from "motion/react";
import SpotlightCard from "@/components/kit/spotlight-card";
import { useTheme } from "@/components/theme";
import { TEAM } from "@/lib/team";
import type { AgentId } from "@/lib/state";

const WORK: Record<AgentId, { title: string; lines: [string, string][] }> = {
  elena: { title: "Three ways to say yes", lines: [["Quick fix, £25", "Punctures, brakes and gears. In by 11, back the same day."], ["Full service, £70", "The whole bike stripped, cleaned and tuned."], ["Service plan, £9 a month", "Two full services a year and free punctures. Something to sell a customer who only came in for a tube."]] },
  marcus: { title: "What nearby shops charge", lines: [["Basic repair", "Two of the four shops show a price. You're cheaper than both, and nobody can tell from your site."], ["Same-day repairs", "None of the four promise it. You already do it, so say it first."], ["Booking", "Three make people phone. A simple form puts you ahead."]] },
  sam: { title: "Your new opening", lines: [["Headline", "In by 11. Riding home tonight."], ["Underneath", "Most repairs done the same day, from £25."], ["Button", "Book a repair"]] },
  maya: { title: "Message to last year's customers", lines: [["Text", "Hi Priya, it's Dan at Northside Cycles. We serviced your bike last spring, so it's about due. Want me to hold you a morning this week? You'd have it back by evening."], ["If there's no reply", "One more, four days later. Then leave it."]] },
};

export function Bench() {
  const theme = useTheme();
  const [who, setWho] = React.useState<AgentId>("elena");
  const work = WORK[who];
  return (
    <section className="mx-auto max-w-[88rem] px-5 py-28 md:px-10 md:py-40">
      <h2 className="max-w-4xl text-5xl leading-[0.95] md:text-8xl">You get the finished thing, not advice.</h2>
      <div className="mt-14 grid gap-8 md:grid-cols-[1fr_1.25fr] md:gap-16">
        <div role="tablist" aria-label="Your team" className="border-t border-strong">
          {TEAM.map((a) => (
            <button key={a.id} role="tab" aria-selected={who === a.id} onClick={() => setWho(a.id)} onPointerEnter={(e) => e.pointerType === "mouse" && setWho(a.id)} className="group block w-full cursor-pointer border-b border-strong py-5 text-left">
              <span className={`font-display block text-4xl transition-[padding,opacity] duration-300 md:text-5xl ${who === a.id ? "pl-3 md:pl-5" : "opacity-55"}`}>{a.name}</span>
              <span className={`block text-label transition-[padding] duration-300 ${who === a.id ? "pl-3 md:pl-5" : ""}`}>{a.does}</span>
            </button>
          ))}
        </div>
        <SpotlightCard theme={theme} spotlightColor={theme === "dark" ? "#93a7ff" : "#2b41d8"} spotlightSize={380} className="!rounded-lg !p-7 md:min-h-[30rem] md:!p-12" style={{ "--spotlight-card-surface": "var(--color-night)", "--spotlight-card-border": "var(--color-strong)" } as React.CSSProperties}>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={who} role="tabpanel" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.25 }}>
              <h3 className="text-3xl md:text-5xl">{work.title}</h3>
              <dl className="mt-8 space-y-6">
                {work.lines.map(([term, text]) => <div key={term}><dt className="font-medium">{term}</dt><dd className="mt-1 max-w-prose text-lg leading-relaxed text-label">{text}</dd></div>)}
              </dl>
            </motion.div>
          </AnimatePresence>
        </SpotlightCard>
      </div>
      <p className="mt-5 text-sm text-label">Sample work for our made-up bike shop. The team is AI; you decide what goes live.</p>
    </section>
  );
}
