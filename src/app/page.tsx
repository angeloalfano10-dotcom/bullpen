"use client";

// The front page. It promises only what the app does.
import * as React from "react";
import Link from "next/link";
import { animate, onScroll, stagger, svg } from "animejs";
import { motion, MotionConfig } from "motion/react";
import { ArrowRight, Check } from "lucide-react";
import { TextReveal } from "@/components/affect/text-reveal";
import { Backdrop } from "@/components/backdrop";
import { enter } from "@/components/fx";
import { ThemeToggle } from "@/components/theme";
import { PLANS } from "@/lib/plans";
import { TEAM } from "@/lib/team";

const STEPS = [
  ["Say where you live", "You get three fresh ideas for the businesses around you, each rated for how likely it is to work."],
  ["Make a free sample", "Your AI team shows you how to make something a shop owner can see before they pay."],
  ["Send it", "Get the list of businesses and the message to send, plus a page where owners can reach you."],
];
const BUSINESSES = ["Cafés", "Barbers", "Salons", "Mechanics", "Gyms", "Cleaners", "Plumbers", "Florists", "Bakeries", "Restaurants", "Clinics", "Local shops"];
const FAQ = [
  ["Do I need to code?", "No. You make things with ordinary AI tools, following your team's steps. Some tools have their own fees."],
  ["Do I have to leave the house?", "No. You find businesses online and message them."],
  ["Will I make money?", "Nobody can promise that. You get a clear plan and help with each step; the market decides."],
  ["Can I cancel?", "Yes, any time, from your Account screen."],
];
const INCLUDES = { free: ["The full plan", "A public page that takes enquiries", "Launch graphics"], pro: ["Everything in Free", "Room to chat, research and rewrite as you go"] };

export default function Home() {
  const steps = React.useRef<HTMLOListElement>(null);

  // Anime.js draws a rule across each step as it scrolls into view.
  React.useEffect(() => {
    const running = [...(steps.current?.querySelectorAll("li") ?? [])].map((li) =>
      animate(svg.createDrawable(li.querySelectorAll("line")), { draw: ["0 0", "0 1"], duration: 1400, delay: stagger(100), ease: "inOutQuart", autoplay: onScroll({ target: li, enter: "bottom top" }) })
    );
    return () => running.forEach((a) => a.revert());
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <Backdrop />
      <div className="overflow-x-clip">
        <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-6 md:px-10">
          <p className="font-display text-3xl">Bullpen</p>
          <div className="flex gap-2">
            <ThemeToggle />
            <Link className="btn btn-quiet" href="/login">Log in</Link>
            <Link className="btn hidden sm:inline-flex" href="/signup">Start free</Link>
          </div>
        </header>

        <section className="mx-auto flex min-h-[82dvh] max-w-5xl flex-col items-center justify-center px-5 text-center">
          <h1 className="text-6xl leading-[0.98] md:text-[7rem]"><TextReveal as="span" by="char" stagger={16} duration={600} text="A business you can run from your chair" /></h1>
          <motion.p {...enter(14)} className="mt-7 max-w-lg text-lg text-muted md:text-xl">Get an idea for your town, show local businesses a free sample, and get paid, with AI doing most of the work.</motion.p>
          <motion.div {...enter(18)} className="mt-10 flex flex-wrap justify-center gap-3">
            <Link className="btn !px-7 !py-3.5 !text-base" href="/signup">Start free <ArrowRight className="h-4 w-4" /></Link>
            <a className="btn btn-quiet !px-7 !py-3.5 !text-base" href="#how">How it works</a>
          </motion.div>
        </section>

        <section aria-hidden className="border-y border-line py-7">
          <motion.div className="flex w-max gap-14 whitespace-nowrap" animate={{ x: ["0%", "-50%"] }} transition={{ duration: 80, ease: "linear", repeat: Infinity }}>
            {[...BUSINESSES, ...BUSINESSES].map((name, i) => <span key={i} className="font-display text-4xl text-muted">{name}</span>)}
          </motion.div>
        </section>

        <section id="how" className="mx-auto max-w-6xl px-5 py-28 md:px-10">
          <h2 className="text-4xl md:text-6xl"><TextReveal as="span" text="How it works" /></h2>
          <ol ref={steps} className="mt-12">
            {STEPS.map(([title, body]) => (
              <li key={title} className="grid gap-3 pb-12 md:grid-cols-2 md:gap-10">
                <svg className="h-px w-full md:col-span-2" preserveAspectRatio="none" viewBox="0 0 100 1" aria-hidden><line x1="0" y1="0.5" x2="100" y2="0.5" stroke="var(--color-strong)" vectorEffect="non-scaling-stroke" /></svg>
                <h3 className="pt-5 text-3xl md:text-4xl">{title}</h3>
                <p className="max-w-md text-lg text-muted md:pt-6">{body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="mx-auto max-w-6xl px-5 pb-28 md:px-10">
          <h2 className="text-4xl md:text-6xl"><TextReveal as="span" text="Your team" /></h2>
          <div className="mt-12 grid gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
            {TEAM.map((a) => (
              <div key={a.id} className="bg-surface p-7 backdrop-blur-xl">
                <p className="font-display text-4xl">{a.name}</p>
                <p className="mt-1 text-sm">{a.role}</p>
                <p className="mt-5 text-sm text-muted">{a.does}</p>
              </div>
            ))}
          </div>
          <p className="mt-4 text-sm text-muted">They are AI. They write and research; you make the decisions and press publish.</p>
        </section>

        <section id="pricing" className="mx-auto max-w-4xl px-5 pb-28">
          <h2 className="text-center text-4xl md:text-6xl"><TextReveal as="span" text="Pricing" /></h2>
          <div className="mt-12 grid gap-4 md:grid-cols-2">
            {(["free", "pro"] as const).map((key) => (
              <motion.div key={key} whileHover={{ y: -4 }} className="card flex flex-col p-8">
                <h3 className="text-3xl">{PLANS[key].name}</h3>
                <p className="font-display mt-4 text-6xl">${PLANS[key].cents / 100}<span className="text-lg text-muted"> a month</span></p>
                <ul className="mt-6 flex-1 space-y-2">
                  {[`${PLANS[key].actions} AI actions a month`, ...INCLUDES[key]].map((line) => <li key={line} className="flex gap-2"><Check className="mt-1 h-4 w-4 shrink-0" /> {line}</li>)}
                </ul>
                <Link className={`btn mt-8 ${key === "free" ? "btn-quiet" : ""}`} href="/signup">{key === "free" ? "Start free" : "Start free, upgrade any time"}</Link>
              </motion.div>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-2xl px-5 pb-28">
          <h2 className="text-4xl">Questions</h2>
          <div className="mt-6">
            {FAQ.map(([q, a]) => (
              <details key={q} className="group border-b border-line py-4">
                <summary className="font-display cursor-pointer text-2xl">{q}</summary>
                <p className="mt-2 text-muted">{a}</p>
              </details>
            ))}
          </div>
        </section>

        <footer className="border-t border-line px-5 py-10">
          <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-4 text-sm text-muted">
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
