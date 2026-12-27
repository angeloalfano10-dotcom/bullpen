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
  ["What does the check look at?", "Your page itself: whether it works on a phone, how fast it answers, whether it asks people to buy, shows prices and reviews, and what search engines can read. No AI and no guessing."],
  ["Is this only about my website?", "No. The check is just a quick start. Your plan is about the business: what you sell, what you charge, who you go after and how you bring people back."],
  ["What do I use it for every day?", "Seeing who to reply to, writing to customers, sending quotes they can accept online, and finding new businesses to approach."],
  ["Do I need a website?", "No. Describe your business in a sentence or two and you'll get a plan, plus a page we host for you."],
  ["Will you change my website?", "No, we never touch it. You get finished wording to paste in, or a new page of your own to link to."],
  ["Will my business really be 10x better?", "Nobody honest can promise that. We find what's in the way and do the work to fix it. Your customers decide the rest."],
  ["Can I cancel?", "Yes, any time, from your Account screen."],
];
const INCLUDES = { free: ["A growth plan for your business", "Customers, follow-ups and quotes", "A page that takes enquiries"], pro: ["Everything in Free", "Room to find customers, write and quote all month"] };

export default function Home() {
  return (
    <MotionConfig reducedMotion="user">
      <Backdrop vivid={1} />
      <div className="overflow-x-clip">
        <header className="mx-auto flex max-w-[88rem] items-center justify-between px-5 py-6 md:px-10">
          <p className="font-display text-3xl">Bullpen</p>
          <div className="flex gap-2">
            <ThemeToggle />
            <Link className="btn btn-quiet" href="/login">Log in</Link>
            <Link className="btn hidden sm:inline-flex" href="/signup">Start free</Link>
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
          <h2 className="text-[clamp(3rem,9vw,8.5rem)] leading-[0.92] tracking-[-0.045em]"><TextReveal as="span" text="See what your customers see." stagger={70} /></h2>
          <div className="mt-10 inline-block"><Magnetic intensity={0.3} range={140}>
            <button className="btn btn-accent !px-8 !py-5 !text-lg" onClick={() => { window.scrollTo({ top: 0, behavior: "smooth" }); document.querySelector<HTMLInputElement>("input[inputmode=url]")?.focus({ preventScroll: true }); }}>Check my website <ArrowRight className="h-5 w-5" /></button>
          </Magnetic></div>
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
