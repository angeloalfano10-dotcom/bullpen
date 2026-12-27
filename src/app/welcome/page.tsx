"use client";

// The public front page. It makes no claims the app cannot back up.
import * as React from "react";
import Link from "next/link";
import { animate, onScroll, stagger, svg } from "animejs";
import { motion, MotionConfig } from "motion/react";
import { ArrowRight } from "lucide-react";
import { TextReveal } from "@/components/affect/text-reveal";
import { Backdrop } from "@/components/backdrop";
import { enter } from "@/components/fx";
import { ThemeToggle } from "@/components/theme";
import { STARTERS } from "@/lib/starter-ideas";
import { TEAM } from "@/lib/team";

const STEPS = [
  ["Say where you are", "Type your city. Ideas appear straight away, or let us surprise you. None of them need experience."],
  ["Get your pieces made", "An offer, a web page, a flyer and your first message, written with you."],
  ["Go and ask", "A short plan shows the one thing to do next, up to your first paying customer."],
];

export default function Welcome() {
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
            <Link className="btn btn-quiet" href="/">Open the app</Link>
          </div>
        </header>

        <section className="mx-auto flex min-h-[86dvh] max-w-5xl flex-col items-center justify-center px-5 text-center md:px-10">
          <h1 className="text-6xl leading-[0.98] md:text-[7.5rem]">
            <TextReveal as="span" by="char" stagger={16} duration={600} text="Your first customer starts here" />
          </h1>
          <motion.p {...enter(14)} className="mt-7 max-w-md text-lg text-muted md:text-xl">Pick a small business you can run this week, then work through it with a team of AI helpers.</motion.p>
          <motion.form {...enter(18)} action="/" className="mt-10 flex w-full max-w-md gap-2">
            <input name="city" required maxLength={60} aria-label="Your city" placeholder="Your city" className="field flex-1 !py-3.5 !text-base" />
            <button className="btn !px-6 !text-base">See ideas <ArrowRight className="h-4 w-4" /></button>
          </motion.form>
        </section>

        <section aria-hidden className="border-y border-line py-7">
          <motion.div className="flex w-max gap-14 whitespace-nowrap" animate={{ x: ["0%", "-50%"] }} transition={{ duration: 60, ease: "linear", repeat: Infinity }}>
            {[...STARTERS, ...STARTERS].map((idea, i) => <span key={i} className="font-display text-4xl text-muted">{idea.name}</span>)}
          </motion.div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-28 md:px-10">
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
          <h2 className="text-4xl md:text-6xl"><TextReveal as="span" text="Four helpers, one plan" /></h2>
          <div className="mt-12 grid gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
            {TEAM.map((a, i) => (
              <motion.div key={a.id} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.1 }} className="bg-surface p-7 backdrop-blur-xl">
                <p className="font-display text-4xl">{a.name}</p>
                <p className="mt-1 text-sm">{a.role}</p>
                <p className="mt-5 text-sm text-muted">{a.does}</p>
              </motion.div>
            ))}
          </div>
          <p className="mt-4 text-sm text-muted">They are AI. They write and research; you do the talking to customers.</p>
        </section>

        <section className="border-t border-line px-5 py-32 text-center">
          <h2 className="mx-auto max-w-2xl text-5xl md:text-7xl"><TextReveal as="span" text="Start with your city" /></h2>
          <form action="/" className="mx-auto mt-10 flex max-w-md gap-2">
            <input name="city" required maxLength={60} aria-label="Your city" placeholder="Your city" className="field flex-1 !py-3.5 !text-base" />
            <button className="btn !px-6 !text-base">See ideas <ArrowRight className="h-4 w-4" /></button>
          </form>
        </section>
      </div>
    </MotionConfig>
  );
}
