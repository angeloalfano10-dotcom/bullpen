"use client";

// The team, shown by what each one hands over. Same made-up shop as the makeover above it.
import * as React from "react";
import { AnimatePresence, motion } from "motion/react";
import SpotlightCard from "@/components/kit/spotlight-card";
import { useTheme } from "@/components/theme";
import { tablistKeyDown } from "@/lib/a11y";
import { TEAM } from "@/lib/team";
import type { AgentId } from "@/lib/state";

const WORK: Record<"scale" | "start", Record<AgentId, { title: string; lines: [string, string][] }>> = {
  scale: {
    elena: { title: "Three ways to say yes", lines: [["Quick fix, £25", "Punctures, brakes and gears. In by 11, back the same day."], ["Full service, £70", "The whole bike stripped, cleaned and tuned."], ["Service plan, £9 a month", "Two full services a year and free punctures. Something to sell a customer who only came in for a tube."]] },
    marcus: { title: "What nearby shops charge", lines: [["Basic repair", "Two of the four shops show a price. You're cheaper than both, and nobody can tell from your site."], ["Same-day repairs", "None of the four promise it. You already do it, so say it first."], ["Booking", "Three make people phone. A simple form puts you ahead."]] },
    sam: { title: "Your new opening", lines: [["Headline", "In by 11. Riding home tonight."], ["Underneath", "Most repairs done the same day, from £25."], ["Button", "Book a repair"]] },
    maya: { title: "Message to last year's customers", lines: [["Text", "Hi Priya, it's Dan at Northside Cycles. We serviced your bike last spring, so it's about due. Want me to hold you a morning this week? You'd have it back by evening."], ["If there's no reply", "One more, four days later. Then leave it."]] },
  },
  start: {
    elena: {
      title: "Your day-one AI-proof offer",
      lines: [
        ["Dead-quote recovery desk", "12% of closed contract value on revived estimates ($0 upfront) or $1,500/mo flat for Austin HVAC & roofing contractors."],
        ["Why they pay you, not ChatGPT", "ChatGPT cannot dial 60 cold estimates, handle financing objections on the phone, and lock an install slot on the calendar."],
        ["First client quote ready", "30-day pilot proposal ($1,500) + 12% recovered-revenue bonus, ready for clients to sign and pay deposit online."],
      ],
    },
    marcus: {
      title: "Your first real Austin buyers",
      lines: [
        ["Summit Roofing & Sheet Metal", "Verified Austin contractor · sales@summitroofing.example · MX-verified inbox & direct office line."],
        ["Hill Country Air & Heat", "Verified local HVAC operator · 4.8★ reviews, no quote follow-up process mentioned on site."],
        ["Zero directory noise", "Every prospect is scraped live and checked for ICP fit — no software blogs, aggregators, or dead forms."],
      ],
    },
    sam: {
      title: "Your hosted multi-section website",
      lines: [
        ["Headline", "Turn dead estimates into booked Austin installs — without adding office staff."],
        ["Built-in sections", "Proof metrics, 3-step recovery workflow, transparent packages, zero-risk guarantee, FAQ, and enquiry form."],
        ["Live immediately", "Auto-published at your own link with instant enquiry alerts and booking handoff."],
      ],
    },
    maya: {
      title: "Personalized buyer outreach",
      lines: [
        ["Email to Summit Roofing", "Hi Mark — noticed Summit handles hail and metal roof replacements across South Austin. Most crews leave $40k+ sitting in unreturned quotes every quarter. Open to a 10-day pilot where we call 25 dead estimates and you only pay when one closes?"],
        ["3-step follow-up sequence", "Day 0 opener, Day 3 check-in, Day 7 gentle close — drafted for approval or auto-sent within your daily cap."],
      ],
    },
  },
};

export function Bench() {
  const theme = useTheme();
  const [mode, setMode] = React.useState<"scale" | "start">("scale");
  const [who, setWho] = React.useState<AgentId>("elena");
  const work = WORK[mode][who];
  return (
    <section className="mx-auto max-w-[88rem] px-5 py-28 md:px-10 md:py-40">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <h2 className="max-w-4xl text-5xl leading-[0.95] md:text-8xl">You get the finished thing, not advice.</h2>
        <div className="flex gap-2" role="group" aria-label="Example mode">
          <button type="button" aria-pressed={mode === "start"} onClick={() => setMode("start")} className={`btn ${mode === "start" ? "" : "btn-quiet"}`}>Starting fresh</button>
          <button type="button" aria-pressed={mode === "scale"} onClick={() => setMode("scale")} className={`btn ${mode === "scale" ? "" : "btn-quiet"}`}>Scaling up</button>
        </div>
      </div>
      <div className="mt-14 grid gap-8 md:grid-cols-[1fr_1.25fr] md:gap-16">
        <div role="tablist" aria-label="Your team" aria-orientation="vertical" className="border-t border-strong">
          {TEAM.map((a) => (
            <button
              key={a.id}
              id={`bench-tab-${a.id}`}
              type="button"
              role="tab"
              tabIndex={who === a.id ? 0 : -1}
              aria-selected={who === a.id}
              aria-controls={`bench-panel-${a.id}`}
              onClick={() => setWho(a.id)}
              onKeyDown={(e) => tablistKeyDown(e, TEAM.map((t) => t.id), who, setWho, true)}
              onPointerEnter={(e) => e.pointerType === "mouse" && setWho(a.id)}
              className="group block w-full cursor-pointer border-b border-strong py-5 text-left"
            >
              <span className={`font-display block text-4xl transition-[padding,opacity] duration-300 md:text-5xl ${who === a.id ? "pl-3 md:pl-5" : "opacity-55"}`}>{a.name}</span>
              <span className={`block text-label transition-[padding] duration-300 ${who === a.id ? "pl-3 md:pl-5" : ""}`}>{a.does}</span>
            </button>
          ))}
        </div>
        <SpotlightCard theme={theme} spotlightColor={theme === "dark" ? "#93a7ff" : "#2b41d8"} spotlightSize={380} className="!rounded-lg !p-7 md:min-h-[30rem] md:!p-12" style={{ "--spotlight-card-surface": "var(--color-night)", "--spotlight-card-border": "var(--color-strong)" } as React.CSSProperties}>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={`${mode}-${who}`}
              id={`bench-panel-${who}`}
              role="tabpanel"
              aria-labelledby={`bench-tab-${who}`}
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.25 }}
            >
              <h3 className="text-3xl md:text-5xl">{work.title}</h3>
              <dl className="mt-8 space-y-6">
                {work.lines.map(([term, text]) => <div key={term}><dt className="font-medium">{term}</dt><dd className="mt-1 max-w-prose text-lg leading-relaxed text-label">{text}</dd></div>)}
              </dl>
            </motion.div>
          </AnimatePresence>
        </SpotlightCard>
      </div>
      <p className="mt-5 text-sm text-label">{mode === "start" ? "Sample day-one deliverables for a Dead-Quote Recovery Desk in Austin. The team is AI; you decide what goes live." : "Sample work for an existing local business. The team is AI; you decide what goes live."}</p>
    </section>
  );
}
