"use client";

// The front page. It promises only what the app does.
import * as React from "react";
import Link from "next/link";
import { MotionConfig } from "motion/react";
import { ArrowRight, Check, Plus } from "lucide-react";
import { TextReveal } from "@/components/affect/text-reveal";
import { Backdrop } from "@/components/backdrop";
import { Bench } from "@/components/home/bench";
import { Hero } from "@/components/home/hero";
import { Makeover } from "@/components/home/makeover";
import { Magnetic } from "@/components/kit/magnetic";
import { ThemeToggle } from "@/components/theme";
import { PLANS } from "@/lib/plans";

const FAQ = [
  ["Can I use Bullpen to start a brand-new business?", "Yes. Pick “Start a business” at the top, tell us your skills or rough idea, and get three scored, realistic business blueprints for free — complete with offer, pricing, a hosted page, first prospects, and outreach."],
  ["What if I already run a business?", "Pick “Scale a business” and paste your website (or describe what you sell). We score your site on real conversion and speed checks, then build a five-move growth plan to bring in more customers and bigger sales."],
  ["What does the website check look at?", "Your page itself: mobile layout, response speed, clear calls to action, booking or enquiry paths, visible prices, reviews, and what search engines read. Real checks, no guessing."],
  ["What do I use Bullpen for every day?", "Seeing who to reply to next, finding verified businesses to approach, writing messages in email or WhatsApp, sending online quotes clients can accept from their phone, and running your AI team."],
  ["Will you change my existing website?", "No, we never touch your existing site. You get finished copy to paste in, plus a standalone hosted offer page you can publish and share any time."],
  ["Will my business really be 10x better?", "Nobody honest can promise that. We give you a sharper offer, verified leads, ready-to-send work, and a clear daily queue. Your customers decide the rest."],
  ["Can I cancel?", "Yes, any time, from your Account screen."],
];
const INCLUDES = {
  free: ["Start a new business or scale an existing one", "A 5-move plan + live hosted offer page", "Customers, follow-ups, and online quotes"],
  pro: ["Everything in Free", "Room to find leads, write outreach, draft quotes, and run your AI team all month"],
};

export default function Home() {
  return (
    <MotionConfig reducedMotion="user">
      <Backdrop vivid={1} />
      <div className="overflow-x-clip">
        <header className="mx-auto flex max-w-[88rem] items-center justify-between gap-2 px-5 py-6 md:px-10">
          <p className="font-display text-3xl">Bullpen</p>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link className="btn btn-quiet !px-3 sm:!px-[1.15rem]" href="/login">Log in</Link>
            <Link className="btn !px-3.5 sm:!px-[1.15rem]" href="/signup">Start free</Link>
          </div>
        </header>

        <Hero />
        <Makeover />
        <Bench />

        <section id="pricing" className="border-y border-line bg-night/85">
          <div className="mx-auto grid max-w-[88rem] md:grid-cols-[1.1fr_1fr_1fr]">
            <h2 className="px-5 pb-6 pt-16 text-5xl leading-[0.95] md:px-10 md:py-20 md:text-7xl">Start free. Pay if it helps.</h2>
            {(["free", "pro"] as const).map((key) => (
              <div key={key} className="flex flex-col border-t border-line px-5 py-10 md:border-l md:border-t-0 md:px-10 md:py-20">
                <h3 className="text-3xl">{PLANS[key].name}</h3>
                <p className="font-display mt-3 text-7xl tracking-[-0.04em]">${PLANS[key].cents / 100}<span className="font-sans text-base tracking-normal text-muted"> a month</span></p>
                <ul className="mt-7 flex-1 space-y-2.5">
                  {[`${PLANS[key].actions} AI actions a month`, ...INCLUDES[key]].map((line) => <li key={line} className="flex gap-2.5"><Check className="mt-1 h-4 w-4 shrink-0 text-accent" /> {line}</li>)}
                </ul>
                <Link className={`btn mt-9 !py-3.5 ${key === "free" ? "btn-quiet" : ""}`} href="/signup">{key === "free" ? "Start free" : "Start free, upgrade any time"}</Link>
              </div>
            ))}
          </div>
        </section>

        <section className="mx-auto grid max-w-[88rem] gap-8 px-5 py-28 md:grid-cols-[1fr_1.6fr] md:px-10 md:py-36">
          <h2 className="text-5xl md:text-6xl">Questions</h2>
          <div className="border-t border-strong">
            {FAQ.map(([q, a]) => (
              <details key={q} className="group border-b border-strong py-5">
                <summary className="font-display flex cursor-pointer list-none items-center justify-between gap-6 text-2xl md:text-3xl [&::-webkit-details-marker]:hidden">{q}<Plus className="h-5 w-5 shrink-0 transition-transform duration-300 group-open:rotate-45" /></summary>
                <p className="mt-3 max-w-prose text-label">{a}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-[88rem] px-5 pb-32 md:px-10 md:pb-44">
          <h2 className="text-[clamp(3rem,9vw,8.5rem)] leading-[0.92] tracking-[-0.045em]"><TextReveal as="span" text="Launch it, or level it up." stagger={70} /></h2>
          <div className="mt-10 flex flex-wrap items-center gap-4">
            <Magnetic intensity={0.3} range={140}>
              <button className="btn btn-accent !px-8 !py-5 !text-lg" onClick={() => { window.scrollTo({ top: 0, behavior: "smooth" }); document.querySelector<HTMLInputElement>("input[data-hero-input]")?.focus({ preventScroll: true }); }}>Try it free right now <ArrowRight className="h-5 w-5" /></button>
            </Magnetic>
            <Link href="/signup?mode=start" className="btn btn-quiet !px-7 !py-5 !text-lg">Start a new business</Link>
          </div>
        </section>

        <footer className="border-t border-line bg-night/85 px-5 py-10 md:px-10">
          <div className="mx-auto flex max-w-[82rem] flex-wrap justify-between gap-4 text-sm text-muted">
            <p>Bullpen</p>
            <div className="flex gap-5">
              <Link href="/terms">Terms</Link>
              <Link href="/privacy">Privacy</Link>
              <Link href="/login">Log in</Link>
            </div>
          </div>
        </footer>
      </div>
    </MotionConfig>
  );
}
