"use client";

// The front door: scale an existing business with a live site audit, or start a new one with 3 scored blueprints.
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BorderBeam } from "border-beam";
import { ThinkingOrb } from "thinking-orbs";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Check, Copy, Minus, Share2 } from "lucide-react";
import { ThinkingLoader } from "@/components/affect/thinking-loader";
import { enter, spring } from "@/components/fx";
import { Magnetic } from "@/components/kit/magnetic";
import { RotatingWord } from "@/components/kit/rotating-word";
import { SlidingNumber } from "@/components/kit/sliding-number";
import { useTheme } from "@/components/theme";
import { tablistKeyDown } from "@/lib/a11y";
import { SAVED_IDEA, SAVED_MODE, SAVED_SITE } from "@/lib/goals";
import type { SiteCheck } from "@/lib/site-check";
import type { BusinessIdea, Mode } from "@/lib/state";

const SCALE_WORDS = ["agency", "SaaS", "studio", "shop", "bakery", "clinic", "brand", "business"];
const START_WORDS = ["agency", "studio", "service", "product", "shop", "startup", "brand", "business"];
const EXAMPLE_URL = "berkshirehathaway.com";
const EXAMPLE_PROMPT = "B2B sales & operations, Austin TX";
const EXAMPLE_LOCATION = "Austin, US";
const SEEN_KEY = "bullpen-seen";
const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || "";
const HERO_MODES = ["scale", "start"] as const;
const ease = [0.22, 1, 0.36, 1] as const;

declare global {
  interface Window {
    turnstile?: {
      render: (
        el: HTMLElement,
        opts: { sitekey: string; theme?: "light" | "dark" | "auto"; callback: (token: string) => void; "expired-callback"?: () => void; "error-callback"?: () => void },
      ) => string;
      reset: (id: string) => void;
      remove: (id: string) => void;
    };
  }
}

const readSeen = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(SEEN_KEY) || "[]");
  } catch {
    return [];
  }
};

function parseLocationParts(raw: string): { town: string; country: string; full: string } {
  const full = raw.trim() || "Online";
  const parts = full.split(",").map((s) => s.trim()).filter(Boolean);
  const town = parts[0] || "Online";
  const country = parts.length > 1 ? parts[parts.length - 1] : "Global";
  return { town, country, full };
}

function TurnstileBox({ theme, onToken }: { theme: "light" | "dark"; onToken: (token: string) => void }) {
  const hostRef = React.useRef<HTMLDivElement>(null);
  const widgetId = React.useRef<string | null>(null);
  const onTokenRef = React.useRef(onToken);
  onTokenRef.current = onToken;

  React.useEffect(() => {
    if (!TURNSTILE_SITE_KEY || !hostRef.current) return;
    let cancelled = false;

    const mountWidget = () => {
      if (cancelled || !hostRef.current || !window.turnstile) return;
      if (widgetId.current) {
        try {
          window.turnstile.remove(widgetId.current);
        } catch {}
      }
      widgetId.current = window.turnstile.render(hostRef.current, {
        sitekey: TURNSTILE_SITE_KEY,
        theme,
        callback: (token) => onTokenRef.current(token),
        "expired-callback": () => onTokenRef.current(""),
        "error-callback": () => onTokenRef.current(""),
      });
    };

    if (window.turnstile) {
      mountWidget();
    } else {
      const existing = document.querySelector<HTMLScriptElement>('script[data-turnstile="1"]');
      if (existing) {
        existing.addEventListener("load", mountWidget, { once: true });
      } else {
        const script = document.createElement("script");
        script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
        script.async = true;
        script.defer = true;
        script.dataset.turnstile = "1";
        script.addEventListener("load", mountWidget, { once: true });
        document.head.appendChild(script);
      }
    }

    return () => {
      cancelled = true;
      if (widgetId.current && window.turnstile) {
        try {
          window.turnstile.remove(widgetId.current);
        } catch {}
        widgetId.current = null;
      }
    };
  }, [theme]);

  if (!TURNSTILE_SITE_KEY) return null;
  return <div ref={hostRef} className="mt-3" />;
}

export function Hero() {
  const theme = useTheme();
  const [mode, setMode] = React.useState<Mode>("scale");
  const [url, setUrl] = React.useState("");
  const [prompt, setPrompt] = React.useState("");
  const [location, setLocation] = React.useState("");
  const [ideaStyle, setIdeaStyle] = React.useState<"generate" | "validate">("generate");
  const [turnstileToken, setTurnstileToken] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState("");
  const [check, setCheck] = React.useState<SiteCheck | null>(null);
  const [ideas, setIdeas] = React.useState<BusinessIdea[]>([]);

  const runCheck = async (targetUrl: string) => {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/check", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url: targetUrl }) });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json || json.error) throw new Error(json?.error || "We couldn't check that website. Try again.");
      try {
        localStorage.setItem(SAVED_SITE, targetUrl);
        localStorage.setItem(SAVED_MODE, "scale");
        localStorage.removeItem(SAVED_IDEA);
      } catch {}
      setCheck(json);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setError((err as Error).message);
    }
    setBusy(false);
  };

  const runIdeas = async (inputPrompt: string, inputLocation = location, style = ideaStyle) => {
    setBusy(true);
    setError("");
    try {
      const { town, country, full } = parseLocationParts(inputLocation);
      const base =
        style === "validate"
          ? { mode: "validate", customIdea: inputPrompt, town, location: full, country }
          : { mode: "generate", interest: inputPrompt, town, location: full, country, kind: town.toLowerCase() !== "online" ? "either" : "online", avoid: readSeen() };
      const payload = turnstileToken ? { ...base, turnstileToken } : base;
      const res = await fetch("/api/ideas", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const json = (await res.json().catch(() => null)) as { ideas?: BusinessIdea[]; error?: string } | null;
      if (!res.ok || !json?.ideas?.length) throw new Error(json?.error || "We couldn't generate ideas right now. Try again.");
      try {
        localStorage.setItem(SEEN_KEY, JSON.stringify([...readSeen(), ...json.ideas.map((i) => i.name.slice(0, 60))].slice(-60)));
      } catch {}
      setIdeas(json.ideas);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setError((err as Error).message);
    }
    setBusy(false);
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (mode === "scale") void runCheck(url);
    else void runIdeas(prompt);
  };

  const switchMode = (next: Mode) => {
    if (busy) return;
    setMode(next);
    setError("");
  };

  return (
    <section className="mx-auto max-w-[88rem] px-5 pb-16 pt-8 md:px-10 md:pb-16 md:pt-8">
      <AnimatePresence mode="wait" initial={false}>
        {check ? (
          <Report key="report" check={check} again={() => setCheck(null)} />
        ) : ideas.length > 0 ? (
          <IdeaPreview
            key="ideas"
            ideas={ideas}
            busy={busy}
            error={error}
            more={() => void runIdeas(prompt)}
            again={() => { setIdeas([]); setError(""); }}
          />
        ) : (
          <motion.div key="ask" exit={{ opacity: 0, y: -30, filter: "blur(10px)" }} transition={{ duration: 0.35 }}>
            <h1 className="text-[11.2vw] sm:text-[clamp(3.1rem,min(10.2vw,17vh),9.8rem)] leading-[0.9] tracking-[-0.045em]">
              <span className="sr-only">{mode === "scale" ? "What would make your business 10x better?" : "Start your next business with AI today."}</span>
              <span aria-hidden>
                {(mode === "scale" ? ["What would make", null, "10x better?"] : ["Start your", null, "with AI today."]).map((line, i) => (
                  <span key={`${mode}-${i}`} className="block overflow-hidden pb-[0.1em]">
                    <motion.span className="block" initial={{ y: "110%" }} animate={{ y: 0 }} transition={{ duration: 1.0, delay: 0.08 + i * 0.1, ease }}>
                      {line ?? (mode === "scale" ? <>your <RotatingWord words={SCALE_WORDS} /></> : <>next <RotatingWord words={START_WORDS} /></>)}
                    </motion.span>
                  </span>
                ))}
              </span>
            </h1>

            <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, delay: 0.5, ease }} className="mt-7 grid grid-cols-1 items-end gap-8 md:mt-8 md:grid-cols-[minmax(0,38rem)_1fr]">
              <div>
                <div className="mb-3 flex border-b border-line" role="tablist" aria-label="Choose what you want to do">
                  {([["scale", "Scale a business"], ["start", "Start a business"]] as const).map(([key, label]) => (
                    <button
                      key={key}
                      id={`hero-tab-${key}`}
                      type="button"
                      role="tab"
                      tabIndex={mode === key ? 0 : -1}
                      aria-selected={mode === key}
                      aria-controls={`hero-panel-${key}`}
                      disabled={busy}
                      onClick={() => switchMode(key)}
                      onKeyDown={(e) => tablistKeyDown(e, HERO_MODES, mode, switchMode)}
                      className={`relative cursor-pointer px-4 py-2.5 text-sm font-medium transition-colors ${mode === key ? "text-ink" : "text-muted hover:text-ink"}`}
                    >
                      {mode === key && <motion.span layoutId="hero-mode" transition={spring} className="absolute inset-x-0 bottom-0 h-px bg-ink" />}
                      {label}
                    </button>
                  ))}
                </div>

                <div id={`hero-panel-${mode}`} role="tabpanel" aria-labelledby={`hero-tab-${mode}`}>
                  <BorderBeam colorVariant="ocean" staticColors theme={theme} borderRadius={10} duration={busy ? 1.2 : 4} strength={busy ? 1 : 0.75}>
                    <form onSubmit={submit} className="flex items-center gap-2 rounded-[10px] border border-strong bg-night p-2 pl-4">
                      {busy && <ThinkingOrb state={mode === "scale" ? "searching" : "solving"} size={32} theme={theme} />}
                      {mode === "scale" ? (
                        <input
                          data-hero-input
                          required
                          inputMode="url"
                          autoCapitalize="none"
                          autoCorrect="off"
                          spellCheck={false}
                          aria-label="Your website address"
                          placeholder="yourbusiness.com"
                          disabled={busy}
                          className="min-w-0 flex-1 bg-transparent py-3 text-lg outline-none placeholder:text-muted"
                          value={url}
                          onChange={(e) => setUrl(e.target.value)}
                        />
                      ) : (
                        <input
                          data-hero-input
                          required
                          minLength={3}
                          maxLength={240}
                          aria-label="Your skills, niche, or rough business idea"
                          placeholder={ideaStyle === "validate" ? "Your rough idea — e.g. missed-call booking desk for roofing firms" : "Skills or niche — e.g. B2B sales, video shoots, operations"}
                          disabled={busy}
                          className="min-w-0 flex-1 bg-transparent py-3 text-lg outline-none placeholder:text-muted"
                          value={prompt}
                          onChange={(e) => setPrompt(e.target.value)}
                        />
                      )}
                      <button className="btn btn-accent shrink-0 !py-3.5 !text-base" disabled={busy}>
                        {busy ? (mode === "scale" ? "Reading it" : "Building") : mode === "scale" ? "Check it" : "Get 3 ideas"}
                        {!busy && <ArrowRight className="h-4 w-4" />}
                      </button>
                    </form>
                  </BorderBeam>

                  {mode === "start" && (
                    <>
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <input
                          maxLength={80}
                          aria-label="City and country, or leave blank for online"
                          placeholder="City, Country (or leave blank for online)"
                          disabled={busy}
                          className="field !w-auto min-w-[14rem] flex-1 !py-2 !text-sm"
                          value={location}
                          onChange={(e) => setLocation(e.target.value)}
                        />
                        <button
                          type="button"
                          disabled={busy}
                          className="btn btn-quiet !py-2 !text-xs"
                          onClick={() => setIdeaStyle(ideaStyle === "generate" ? "validate" : "generate")}
                        >
                          {ideaStyle === "generate" ? "Have an idea already?" : "Pick ideas for me"}
                        </button>
                      </div>
                      <TurnstileBox theme={theme} onToken={setTurnstileToken} />
                    </>
                  )}
                </div>

                {busy && mode === "start" && (
                  <div className="mt-4">
                    <ThinkingLoader phases={["Filtering out ChatGPT commodities", "Designing three AI-proof businesses", "Stress-testing margins & ROI", "Scoring viability"]} interval={3500} />
                  </div>
                )}

                {error ? (
                  <p className="bad mt-3" role="alert">{error}</p>
                ) : mode === "scale" ? (
                  <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-label">
                    <span>Free, no account needed.</span>
                    <button type="button" disabled={busy} className="cursor-pointer underline underline-offset-4 hover:text-ink" onClick={() => { setUrl(EXAMPLE_URL); void runCheck(EXAMPLE_URL); }}>
                      Try an example
                    </button>
                    <Link href="/signup?mode=scale" className="underline underline-offset-4 hover:text-ink">
                      I don&rsquo;t have a website
                    </Link>
                  </p>
                ) : (
                  <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-label">
                    <span>Free AI-proof blueprints, no account needed.</span>
                    <button
                      type="button"
                      disabled={busy}
                      className="cursor-pointer underline underline-offset-4 hover:text-ink"
                      onClick={() => {
                        const targetLoc = location.trim() || EXAMPLE_LOCATION;
                        setPrompt(EXAMPLE_PROMPT);
                        setLocation(targetLoc);
                        void runIdeas(EXAMPLE_PROMPT, targetLoc, "generate");
                      }}
                    >
                      Try an example
                    </button>
                  </p>
                )}
              </div>

              <p className="max-w-sm text-lg leading-snug text-label md:justify-self-end">
                {mode === "scale"
                  ? "The moment you join, your 4 AI departments go to work automatically — publishing a sharper offer page, finding real buyers, drafting pitches, and building quotes."
                  : "Pick an AI-proof idea and your 4 AI departments immediately get to work — publishing your offer page, finding verified buyers, writing pitches, and drafting your first quote."}
              </p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

async function createHandoff(payload: { mode: Mode; site?: string; idea?: BusinessIdea }): Promise<string | null> {
  try {
    const res = await fetch("/api/handoff", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) return null;
    const json = (await res.json().catch(() => null)) as { id?: string } | null;
    return json?.id ?? null;
  } catch {
    return null;
  }
}

function Report({ check, again }: { check: SiteCheck; again: () => void }) {
  const router = useRouter();
  const [score, setScore] = React.useState(0);
  const [copied, setCopied] = React.useState(false);
  const [continuing, setContinuing] = React.useState(false);
  React.useEffect(() => {
    const timer = setTimeout(() => setScore(check.score), 250);
    return () => clearTimeout(timer);
  }, [check.score]);
  const wrong = check.findings.filter((f) => !f.ok);
  const right = check.findings.filter((f) => f.ok);

  const shareText = `Just audited ${check.host} on Bullpen — scored ${check.score}/100 with ${wrong.length} concrete ${wrong.length === 1 ? "fix" : "fixes"} to tackle.`;
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const shareUrl = check.auditId && origin ? `${origin}/audit/${check.auditId}` : origin;
  const xIntent = `https://x.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(shareUrl)}`;

  const copyAudit = async () => {
    const summary = [
      `${check.host} — ${check.score}/100`,
      shareUrl ? `Full scorecard: ${shareUrl}` : "",
      ...wrong.map((f) => `- Fix: ${f.title}`),
      ...right.slice(0, 4).map((f) => `+ Good: ${f.title}`),
    ]
      .filter(Boolean)
      .join("\n");
    await navigator.clipboard.writeText(summary);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const getPlan = async () => {
    setContinuing(true);
    const id = await createHandoff({ mode: "scale", site: check.url });
    router.push(id ? `/signup?mode=scale&handoff=${encodeURIComponent(id)}` : "/signup?mode=scale");
  };

  return (
    <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease }} className="grid grid-cols-1 gap-10 md:grid-cols-[1fr_1.15fr] md:gap-16" aria-live="polite">
      <div className="md:sticky md:top-10 md:self-start">
        <h1 className="break-words text-3xl md:text-4xl">{check.host}</h1>
        <p className="font-display mt-2 text-[clamp(9rem,21vw,19rem)] leading-none"><SlidingNumber value={score} /></p>
        <p className="mt-4 text-lg text-label">out of 100, from {check.findings.length} things we measured on your page.</p>
        <div className="mt-7 flex flex-wrap items-center gap-3">
          <Magnetic intensity={0.25} range={120}>
            <button type="button" disabled={continuing} onClick={() => void getPlan()} className="btn btn-accent !px-7 !py-4 !text-base">
              {continuing ? "Opening…" : "Get my growth plan"} <ArrowRight className="h-4 w-4" />
            </button>
          </Magnetic>
          <a href={xIntent} target="_blank" rel="noreferrer" className="btn btn-quiet !py-3.5"><Share2 className="h-4 w-4" /> Share on X</a>
          <button type="button" className="btn btn-quiet !py-3.5" onClick={copyAudit}>
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {copied ? "Copied" : "Copy audit"}
          </button>
        </div>
        <button type="button" className="mt-4 cursor-pointer text-sm text-label underline underline-offset-4 hover:text-ink" onClick={again}>Check another</button>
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

function IdeaPreview({ ideas, busy, error, more, again }: { ideas: BusinessIdea[]; busy: boolean; error: string; more: () => void; again: () => void }) {
  const router = useRouter();
  const [open, setOpen] = React.useState("");
  const [launchingId, setLaunchingId] = React.useState("");

  const launch = async (idea: BusinessIdea) => {
    setLaunchingId(idea.id);
    try {
      localStorage.setItem(SAVED_MODE, "start");
      localStorage.setItem(SAVED_IDEA, JSON.stringify(idea));
      localStorage.removeItem(SAVED_SITE);
    } catch {}
    const id = await createHandoff({ mode: "start", idea });
    router.push(id ? `/signup?mode=start&handoff=${encodeURIComponent(id)}` : "/signup?mode=start");
  };

  return (
    <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease }} aria-live="polite">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl md:text-6xl">Pick one to launch</h1>
          <p className="mt-2 max-w-2xl text-label">Every idea passes a strict &ldquo;why can&rsquo;t they just use ChatGPT?&rdquo; test. Pick one and your 4 AI departments immediately publish your offer page, find real buyers, write pitches, and build your first quote.</p>
        </div>
        <div className="flex flex-wrap gap-4 text-sm text-label">
          <button type="button" disabled={busy} className="cursor-pointer underline underline-offset-4 hover:text-ink" onClick={more}>Give me 3 different ones</button>
          <button type="button" disabled={busy} className="cursor-pointer underline underline-offset-4 hover:text-ink" onClick={again}>Start over</button>
        </div>
      </div>

      {busy && (
        <div className="mt-6">
          <ThinkingLoader phases={["Throwing out weak angles", "Designing 3 fresh offers", "Scoring viability"]} interval={3500} />
        </div>
      )}
      {error && <p className="bad mt-5" role="alert">{error}</p>}

      <div className="mt-6 grid gap-5 lg:grid-cols-3">
        {ideas.map((idea, i) => {
          const isOpen = open === idea.id;
          return (
            <motion.article key={idea.id} {...enter(i * 2)} className="card flex flex-col p-6">
              <div className="flex items-start justify-between gap-3">
                <h2 className="text-3xl leading-tight">{idea.name}</h2>
                <p className="shrink-0 text-right">
                  <span className="font-display text-4xl">{idea.viability}</span>
                  <span className="text-muted">/10</span>
                  <span className="block text-xs text-muted">viability</span>
                </p>
              </div>
              <div className="mt-3 h-px bg-line">
                <motion.div className="h-px bg-ink" initial={{ width: 0 }} animate={{ width: `${Math.min(10, Math.max(1, idea.viability)) * 10}%` }} transition={{ duration: 0.9, delay: 0.15 }} />
              </div>
              <p className="mt-4 text-base leading-relaxed">{idea.pitch}</p>
              <p className="mt-3 font-medium text-accent">{idea.price}</p>
              {idea.whyNotAi && (
                <p className="mt-3 border-t border-line pt-3 text-sm text-label">
                  <span className="font-medium text-ink">Why they pay you, not AI:</span> {idea.whyNotAi}
                </p>
              )}
              <p className="mt-2 text-sm text-muted">Risk: {idea.risk}</p>

              {isOpen && (
                <dl className="mt-4 space-y-3 border-t border-line pt-4 text-sm">
                  {([
                    ["Who buys", idea.whoBuys],
                    ["What they get", idea.whatTheyGet],
                    ["Free sample to win trust", idea.freeSample],
                    ["First outreach message", idea.messageToSend],
                    ["First 60 days", idea.sixtyDayPath],
                  ] as const).map(([term, value]) => (
                    <div key={term}>
                      <dt className="font-medium text-ink">{term}</dt>
                      <dd className="mt-0.5 text-muted">{value}</dd>
                    </div>
                  ))}
                </dl>
              )}

              <div className="mt-auto flex flex-wrap items-center gap-3 pt-6">
                <button type="button" className="btn btn-accent flex-1" disabled={busy || Boolean(launchingId)} onClick={() => void launch(idea)}>
                  {launchingId === idea.id ? "Opening…" : "Launch this idea"} <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  className="cursor-pointer text-sm text-label underline underline-offset-4 hover:text-ink"
                  onClick={() => setOpen(isOpen ? "" : idea.id)}
                >
                  {isOpen ? "Less" : "How it works"}
                </button>
              </div>
            </motion.article>
          );
        })}
      </div>
    </motion.div>
  );
}
