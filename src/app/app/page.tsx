"use client";

// Today: the one thing to do now, what comes after it, and what happened lately.
import * as React from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Check, FileText, Image as ImageIcon, MessagesSquare, Search, UserPlus } from "lucide-react";
import { useApp } from "@/components/app";
import { enter } from "@/components/fx";
import { SlidingNumber } from "@/components/kit/sliding-number";
import { money, niceDay, totals } from "@/lib/money";
import { todos } from "@/lib/today";

const WEEK = 7 * 86_400_000;

export default function Today() {
  const { state, act } = useApp();
  const [first, ...rest] = todos(state);
  const [more, setMore] = React.useState(false);
  const sum = totals(state);
  const isStart = state.mode === "start";
  const quota = state.quota ?? { used: state.account.used, limit: state.account.limit, pro: state.account.pro };
  const remaining = Math.max(0, quota.limit - quota.used);
  const lowQuota = quota.used >= quota.limit - 3;

  const news = state.customers
    .flatMap((c) => c.log.map((l) => ({ ...l, who: c.name, href: `/app/customers/${c.id}` })))
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 6);

  const launchSteps = [
    {
      label: "Publish your offer page",
      done: Boolean(state.page?.published),
      href: "/app/website",
    },
    {
      label: "Find your first 10 prospects",
      done: state.customers.length > 0,
      href: "/app/customers?find=1",
    },
    {
      label: "Send your first outreach",
      done: state.customers.some((c) => c.log.some((l) => l.text.startsWith("You wrote:"))),
      href: "/app/customers",
    },
    {
      label: "Send your first quote",
      done: state.quotes.some((q) => q.status !== "draft"),
      href: "/app/quotes/new",
    },
  ];
  const launchDone = launchSteps.filter((s) => s.done).length;

  // Looks at their website again once a week. It is free, so there is nothing to ask.
  const checked = state.site?.history.at(-1)?.at;
  const asked = React.useRef(false);
  React.useEffect(() => {
    if (!checked || asked.current || Date.now() - Date.parse(checked) < WEEK) return;
    asked.current = true;
    void act({ type: "recheck" });
  }, [checked, act]);

  return (
    <>
      <h1 className="sr-only">Today</h1>
      <p className="text-label">
        {new Date().toLocaleDateString("en", { weekday: "long", day: "numeric", month: "long" })}
        {" · "}
        <span>{isStart ? "Day-1 launch" : "Growth pipeline"}</span>
      </p>

      {lowQuota && (
        <div className="card mt-4 flex flex-wrap items-center justify-between gap-3 px-4 py-3" role="status">
          <p className="text-sm">
            <span className="font-medium text-accent">{remaining === 0 ? "You've reached your monthly AI limit." : `${remaining} AI ${remaining === 1 ? "action" : "actions"} left this month.`}</span>{" "}
            <span className="text-muted">({quota.used} of {quota.limit} used)</span>
          </p>
          <Link href="/app/account" className="btn btn-quiet">{quota.pro ? "View account" : "Upgrade to Pro"}</Link>
        </div>
      )}

      <AnimatePresence mode="wait" initial={false}>
        {first ? (
          <motion.section key={first.id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.3 }}>
            <h2 className="mt-3 text-5xl leading-[0.98] md:text-7xl">{first.title}</h2>
            <p className="mt-5 line-clamp-3 max-w-xl text-lg text-label">{first.detail}</p>
            <Link href={first.href} className="btn btn-accent mt-7 !px-7 !py-4 !text-base">{first.button} <ArrowRight className="h-4 w-4" /></Link>
          </motion.section>
        ) : (
          <section>
            <h2 className="mt-3 text-5xl leading-[0.98] md:text-7xl">{isStart ? "Ready for your next customer" : "Nobody is waiting on you"}</h2>
            <p className="mt-5 max-w-xl text-lg text-label">{isStart ? "Your launch steps are moving. Pull fresh prospects or send a quote." : "A good time to find someone new."}</p>
            <Link href="/app/customers?find=1" className="btn btn-accent mt-7 !px-7 !py-4 !text-base"><Search className="h-4 w-4" /> Find customers</Link>
          </section>
        )}
      </AnimatePresence>

      <nav className="mt-8 flex flex-wrap gap-2" aria-label="Quick actions">
        <Link href="/app/customers?find=1" className="btn btn-quiet"><Search className="h-4 w-4" /> Find customers</Link>
        <Link href="/app/quotes/new" className="btn btn-quiet"><FileText className="h-4 w-4" /> New quote</Link>
        <Link href="/app/team" className="btn btn-quiet"><MessagesSquare className="h-4 w-4" /> Ask team</Link>
        <Link href="/app/flyer" className="btn btn-quiet"><ImageIcon className="h-4 w-4" /> Share graphic</Link>
      </nav>

      {isStart && launchDone < launchSteps.length && (
        <section className="card mt-10 p-6" aria-label="Day-1 Launch progress">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-2xl">Day-1 launch progress</h2>
            <p className="text-sm text-muted tabular-nums">{launchDone} of {launchSteps.length} done</p>
          </div>
          <div className="mt-3 h-px bg-line">
            <motion.div className="h-px bg-accent" initial={{ width: 0 }} animate={{ width: `${(launchDone / launchSteps.length) * 100}%` }} transition={{ duration: 0.6 }} />
          </div>
          <ul className="mt-4 border-t border-line">
            {launchSteps.map((step, i) => (
              <li key={step.label} className="border-b border-line">
                <Link href={step.href} className="group flex items-center gap-3 py-3 text-sm">
                  <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs ${step.done ? "border-accent text-accent" : "border-line text-muted group-hover:border-strong"}`}>
                    {step.done ? <Check className="h-3.5 w-3.5" /> : i + 1}
                  </span>
                  <span className={`flex-1 ${step.done ? "text-muted line-through" : "font-medium"}`}>{step.label}</span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-muted transition-transform group-hover:translate-x-1" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {rest.length > 0 && (
        <section className="mt-12">
          <h2 className="font-sans text-sm tracking-normal text-label">After that</h2>
          <ul className="mt-2 border-t border-line">
            {rest.slice(0, more ? undefined : 3).map((t, i) => (
              <motion.li key={t.id} {...enter(i)} className="border-b border-line">
                <Link href={t.href} className="group flex items-center gap-4 py-3.5">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{t.title}</span>
                    <span className="block truncate text-sm text-muted">{t.detail}</span>
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-muted transition-transform group-hover:translate-x-1" />
                </Link>
              </motion.li>
            ))}
          </ul>
          {rest.length > 3 && !more && <button className="mt-3 cursor-pointer text-sm text-label underline underline-offset-4" onClick={() => setMore(true)}>Show {rest.length - 3} more</button>}
        </section>
      )}

      <section className="mt-14 grid border-y border-line sm:grid-cols-3" aria-label={isStart ? "Launch traction" : "How it's going"}>
        {[
          { label: isStart ? "First revenue won" : "Won this month", shown: money(sum.won, state.currency), href: "/app/customers" },
          { label: "Waiting on quotes", shown: money(sum.waiting, state.currency), href: "/app/quotes" },
          { label: "Page visits this week", number: sum.visits, href: "/app/website" },
        ].map(({ label, shown, number, href }, i) => (
          <Link key={label} href={href} className={`group py-5 ${i ? "border-t border-line sm:border-l sm:border-t-0 sm:pl-6" : ""}`}>
            <span className="font-display block text-4xl leading-none">{number === undefined ? shown : <SlidingNumber value={number} />}</span>
            <span className="mt-2 block text-sm text-muted group-hover:text-ink">{label}</span>
          </Link>
        ))}
      </section>

      <section className="mt-12">
        <h2 className="text-2xl">Lately</h2>
        {news.length ? (
          <ul className="mt-3 space-y-3">
            {news.map((n) => (
              <li key={n.href + n.id} className="flex gap-4 text-sm">
                <span className="w-14 shrink-0 text-muted">{niceDay(n.at)}</span>
                <Link href={n.href} className="min-w-0 truncate hover:underline">
                  <span className="font-medium">{n.who}</span> <span className="text-label">{n.text}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <div className="mt-3">
            <p className="text-muted">
              {isStart ? "Nothing yet. Pull your first prospects or add anyone you want to pitch." : "Nothing yet. Start with the people you already know."}
            </p>
            <Link href={isStart ? "/app/customers?find=1" : "/app/customers?add=1"} className="btn btn-quiet mt-4">
              {isStart ? <><Search className="h-4 w-4" /> Find your first prospects</> : <><UserPlus className="h-4 w-4" /> Add your customers</>}
            </Link>
          </div>
        )}
      </section>
    </>
  );
}
