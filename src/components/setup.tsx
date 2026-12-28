"use client";

// Streamlined Start-a-Business + Scale-a-Business onboarding.
// Merges goal + optional blocker into one final 1-click launch screen and supports cross-device /api/handoff.
import * as React from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Check } from "lucide-react";
import { ThinkingOrb } from "thinking-orbs";
import type { View } from "@/lib/view";
import type { BusinessIdea, Mode } from "@/lib/state";
import { SAVED_IDEA, SAVED_MODE, SAVED_SITE, SCALE_GOALS, START_GOALS } from "@/lib/goals";
import { ThinkingLoader } from "./affect/thinking-loader";
import { request, useApp } from "./app";
import { enter } from "./fx";
import { ThemeToggle, useTheme } from "./theme";

const slide = {
  initial: { opacity: 0, y: 30 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -30 },
  transition: { duration: 0.4, ease: [0.22, 1, 0.36, 1] as const },
};

const SEEN_KEY = "bullpen-seen";
const HANDOFF_KEY = "bullpen-handoff";

const readSeen = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(SEEN_KEY) || "[]");
  } catch {
    return [];
  }
};

type Step = "mode" | "start-pick" | "start-ideas" | "scale-business" | "launch" | "writing";

export function Setup() {
  const { state, setState, redo } = useApp();
  const known = Boolean(state.fixes.length);
  const theme = useTheme();
  const wsKey = state.activeWorkspaceId || "default";
  const sessionIdeasKey = `bullpen-setup-ideas:${wsKey}`;
  const sessionDraftKey = `bullpen-setup-draft:${wsKey}`;

  const [mode, setMode] = React.useState<Mode>("scale");
  const [step, setStep] = React.useState<Step>("mode");

  // Start-a-business state
  const [hasIdea, setHasIdea] = React.useState(false);
  const [location, setLocation] = React.useState("");
  const [country, setCountry] = React.useState("");
  const [interest, setInterest] = React.useState("");
  const [kind, setKind] = React.useState<"either" | "online" | "local">("either");
  const [customIdea, setCustomIdea] = React.useState("");
  const [ideas, setIdeas] = React.useState<BusinessIdea[]>([]);
  const [pickedIdea, setPickedIdea] = React.useState<BusinessIdea | null>(null);
  const [openIdea, setOpenIdea] = React.useState("");
  const [ideaBusy, setIdeaBusy] = React.useState(false);

  // Scale-a-business state
  const [noSite, setNoSite] = React.useState(false);
  const [url, setUrl] = React.useState("");
  const [about, setAbout] = React.useState("");

  // Combined final launch step (goal pre-selected + optional blocker)
  const [goal, setGoal] = React.useState<string>(SCALE_GOALS[0]);
  const [hard, setHard] = React.useState("");
  const [error, setError] = React.useState("");

  const selectMode = (next: Mode) => {
    setMode(next);
    setGoal(next === "start" ? START_GOALS[0] : SCALE_GOALS[0]);
  };

  // Fast-track when arriving from `/` via localStorage or cross-device /api/handoff.
  React.useEffect(() => {
    let active = true;
    const hydrate = async () => {
      try {
        const cachedDraft = JSON.parse(sessionStorage.getItem(sessionDraftKey) || "null") as {
          about?: string;
          customIdea?: string;
          location?: string;
          country?: string;
          interest?: string;
          url?: string;
        } | null;
        if (cachedDraft) {
          if (cachedDraft.about) setAbout(cachedDraft.about);
          if (cachedDraft.customIdea) setCustomIdea(cachedDraft.customIdea);
          if (cachedDraft.location) setLocation(cachedDraft.location);
          if (cachedDraft.country) setCountry(cachedDraft.country);
          if (cachedDraft.interest) setInterest(cachedDraft.interest);
          if (cachedDraft.url) setUrl(cachedDraft.url);
        }

        const savedIdeaRaw = localStorage.getItem(SAVED_IDEA);
        if (savedIdeaRaw) {
          const parsed = JSON.parse(savedIdeaRaw) as BusinessIdea;
          if (parsed?.name && parsed?.pitch) {
            selectMode("start");
            setPickedIdea(parsed);
            setLocation(parsed.firstLeadSearch?.where ?? "");
            setStep("launch");
            return;
          }
        }
        const savedSite = localStorage.getItem(SAVED_SITE);
        if (savedSite) {
          selectMode("scale");
          setUrl(savedSite);
          setStep("launch");
          return;
        }

        // Cross-device handoff fallback if localStorage didn't have the saved site/idea.
        const queryHandoff = new URLSearchParams(window.location.search).get("handoff") || localStorage.getItem(HANDOFF_KEY) || "";
        if (queryHandoff && !known) {
          const res = await fetch(`/api/handoff?id=${encodeURIComponent(queryHandoff)}`).catch(() => null);
          const data = (await res?.json().catch(() => null)) as { mode?: Mode; site?: string; idea?: BusinessIdea } | null;
          if (!active) return;
          if (data?.idea?.name && data?.idea?.pitch) {
            selectMode("start");
            setPickedIdea(data.idea);
            setLocation(data.idea.firstLeadSearch?.where ?? "");
            setStep("launch");
            return;
          }
          if (data?.site) {
            selectMode("scale");
            setUrl(data.site);
            setStep("launch");
            return;
          }
          if (data?.mode === "start" || data?.mode === "scale") {
            selectMode(data.mode);
            setStep(data.mode === "start" ? "start-pick" : "scale-business");
            return;
          }
        }

        const savedMode = localStorage.getItem(SAVED_MODE);
        if (savedMode === "start" && !known) {
          selectMode("start");
          setStep("start-pick");
          return;
        }
        if (savedMode === "scale" && !known) {
          selectMode("scale");
          setStep("scale-business");
          return;
        }

        const cached = JSON.parse(sessionStorage.getItem(sessionIdeasKey) || "null");
        if (cached?.ideas?.length && !known) {
          selectMode("start");
          setLocation(cached.location ?? "");
          setCountry(cached.country ?? "");
          setInterest(cached.interest ?? "");
          setIdeas(cached.ideas);
          setStep("start-ideas");
          return;
        }
      } catch {}
      if (active && state.site) setUrl(state.site.url);
    };
    void hydrate();
    return () => {
      active = false;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Persist typed inputs across reloads so users don't lose work.
  React.useEffect(() => {
    try {
      if (!about && !customIdea && !location && !country && !interest && !url) return;
      sessionStorage.setItem(sessionDraftKey, JSON.stringify({ about, customIdea, location, country, interest, url }));
    } catch {}
  }, [about, customIdea, location, country, interest, url, sessionDraftKey]);

  const generateIdeas = async (event?: React.FormEvent) => {
    event?.preventDefault();
    setIdeaBusy(true);
    setError("");
    try {
      const loc = location.trim() || (kind === "online" ? "Online" : "");
      const payload = hasIdea
        ? { mode: "validate", customIdea, location: loc || "Online", town: loc || "Online", country: country.trim() || "Global" }
        : { mode: "generate", location: loc || "Online", town: loc || "Online", country: country.trim() || "Global", interest, kind, avoid: readSeen() };
      const result = await request<{ ideas: BusinessIdea[] }>("/api/ideas", payload);
      try {
        localStorage.setItem(SEEN_KEY, JSON.stringify([...readSeen(), ...result.ideas.map((i) => i.name.slice(0, 60))].slice(-60)));
        sessionStorage.setItem(sessionIdeasKey, JSON.stringify({ location, country, interest, ideas: result.ideas }));
      } catch {}
      setIdeas(result.ideas);
      setOpenIdea("");
      setStep("start-ideas");
      window.scrollTo(0, 0);
    } catch (err) {
      setError((err as Error).message);
    }
    setIdeaBusy(false);
  };

  const write = async () => {
    setStep("writing");
    setError("");
    const activeGoal = (mode === "start" ? START_GOALS : SCALE_GOALS).includes(goal as never)
      ? goal
      : mode === "start"
        ? START_GOALS[0]
        : SCALE_GOALS[0];
    try {
      const payload =
        mode === "start"
          ? {
              mode: "start" as const,
              idea: pickedIdea ?? undefined,
              customIdea: pickedIdea ? undefined : customIdea,
              about: pickedIdea ? `${pickedIdea.name}: ${pickedIdea.pitch}` : customIdea,
              location: location.trim() || undefined,
              country: country.trim() || undefined,
              goal: activeGoal,
              hard,
            }
          : {
              mode: "scale" as const,
              url: noSite ? "" : url,
              about: noSite ? about : "",
              goal: activeGoal,
              hard,
            };
      const next = await request<View>("/api/plan", payload);
      try {
        localStorage.removeItem(SAVED_SITE);
        localStorage.removeItem(SAVED_MODE);
        localStorage.removeItem(SAVED_IDEA);
        localStorage.removeItem(HANDOFF_KEY);
        sessionStorage.removeItem(sessionIdeasKey);
        sessionStorage.removeItem(sessionDraftKey);
      } catch {}
      setState(next);
      redo(false);
      window.scrollTo(0, 0);
    } catch (err) {
      setError((err as Error).message);
      setStep("launch");
    }
  };

  const goals = mode === "start" ? START_GOALS : SCALE_GOALS;
  const link = "cursor-pointer text-sm text-label underline underline-offset-4 hover:text-ink";
  const summaryLabel =
    mode === "start"
      ? pickedIdea
        ? `Launching “${pickedIdea.name}”`
        : customIdea
          ? "Launching your idea"
          : "Starting a new business"
      : noSite
        ? "Scaling your business"
        : url
          ? `Scaling ${url.replace(/^https?:\/\//i, "").replace(/\/.*$/, "")}`
          : "Scaling an existing business";

  return (
    <main className="flex min-h-dvh flex-col px-5 py-6 md:px-10">
      <header className="flex items-center justify-between">
        <p className="font-display text-3xl">Bullpen</p>
        <div className="flex gap-2">
          <ThemeToggle />
          {known && step !== "writing" ? (
            <button type="button" className="btn btn-quiet" onClick={() => redo(false)}>Keep my plan</button>
          ) : (
            <Link className="btn btn-quiet" href="/app/account">Account</Link>
          )}
        </div>
      </header>

      <div className="m-auto w-full max-w-3xl py-12">
        <AnimatePresence mode="wait" initial={false}>
          {step === "mode" && (
            <motion.div key="mode" {...slide}>
              <h1 className="text-5xl leading-[0.95] md:text-8xl">Where are you starting?</h1>
              <div className="mt-10 border-t border-strong">
                <button
                  type="button"
                  onClick={() => { selectMode("start"); setError(""); setStep("start-pick"); }}
                  className="group flex w-full cursor-pointer items-center justify-between gap-6 border-b border-strong py-7 text-left transition-[padding,color] duration-300 hover:pl-4 hover:text-accent focus-visible:pl-4"
                >
                  <div>
                    <span className="font-display block text-3xl md:text-5xl">Start a new business</span>
                    <span className="mt-1.5 block text-base text-label">Pick an AI-proof idea or sharpen your own — your 4 AI departments immediately publish your website, find real buyers, draft pitches, and build your first quote.</span>
                  </div>
                  <ArrowRight className="h-6 w-6 shrink-0 transition-transform duration-300 group-hover:translate-x-1" />
                </button>
                <button
                  type="button"
                  onClick={() => { selectMode("scale"); setError(""); setStep("scale-business"); }}
                  className="group flex w-full cursor-pointer items-center justify-between gap-6 border-b border-strong py-7 text-left transition-[padding,color] duration-300 hover:pl-4 hover:text-accent focus-visible:pl-4"
                >
                  <div>
                    <span className="font-display block text-3xl md:text-5xl">Scale an existing business</span>
                    <span className="mt-1.5 block text-base text-label">Audit your site or describe what you sell — your 4 AI departments go to work automatically on your hosted website, real buyer leads, outreach, and quotes.</span>
                  </div>
                  <ArrowRight className="h-6 w-6 shrink-0 transition-transform duration-300 group-hover:translate-x-1" />
                </button>
              </div>
            </motion.div>
          )}

          {step === "start-pick" && (
            <motion.form key={hasIdea ? "have-idea" : "find-idea"} {...slide} onSubmit={generateIdeas}>
              <div className="flex flex-wrap gap-2">
                <button type="button" aria-pressed={!hasIdea} className={`btn ${!hasIdea ? "" : "btn-quiet"}`} onClick={() => { setHasIdea(false); setError(""); }}>
                  Help me pick an idea
                </button>
                <button type="button" aria-pressed={hasIdea} className={`btn ${hasIdea ? "" : "btn-quiet"}`} onClick={() => { setHasIdea(true); setError(""); }}>
                  I already have an idea
                </button>
              </div>

              <h1 className="mt-6 text-5xl leading-[0.95] md:text-7xl">{hasIdea ? "What do you want to build?" : "What should we build around?"}</h1>

              {hasIdea ? (
                <>
                  <textarea
                    autoFocus
                    required
                    minLength={10}
                    maxLength={1200}
                    rows={4}
                    aria-label="Describe your business idea"
                    className="mt-8 w-full resize-none border-b border-strong bg-transparent pb-3 text-xl outline-none placeholder:text-muted focus:border-accent md:text-2xl"
                    value={customIdea}
                    onChange={(e) => setCustomIdea(e.target.value)}
                    placeholder="Dead-quote reactivation and estimate booking desk for local roofing companies — $1,500/mo plus a cut of recovered jobs."
                  />
                  <div className="mt-6 grid gap-4 sm:grid-cols-2">
                    <label className="label">City or “Online” (optional)
                      <input maxLength={80} className="field mt-1.5" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Online, or Austin" />
                    </label>
                    <label className="label">Country (optional)
                      <input maxLength={80} className="field mt-1.5" value={country} onChange={(e) => setCountry(e.target.value)} placeholder="US, UK, Global…" />
                    </label>
                  </div>
                </>
              ) : (
                <>
                  <p className="mt-3 text-label">We&rsquo;ll design three real, high-margin businesses buyers can&rsquo;t replace with ChatGPT — local, online, or either.</p>
                  <div className="mt-7 flex flex-wrap gap-2" role="group" aria-label="Business format">
                    {([["either", "Online or local"], ["online", "Online / remote"], ["local", "Local service"]] as const).map(([val, label]) => (
                      <button key={val} type="button" aria-pressed={kind === val} className={`btn !py-2 !text-xs ${kind === val ? "btn-accent" : "btn-quiet"}`} onClick={() => setKind(val)}>
                        {label}
                      </button>
                    ))}
                  </div>
                  <div className="mt-6 grid gap-4 sm:grid-cols-2">
                    <label className="label">{kind === "online" ? "City or “Online”" : "Town or city"}
                      <input autoFocus required={kind === "local"} maxLength={80} autoComplete="address-level2" className="field mt-1.5" value={location} onChange={(e) => setLocation(e.target.value)} placeholder={kind === "online" ? "Online" : "Austin, Manchester…"} />
                    </label>
                    <label className="label">Country
                      <input required maxLength={80} autoComplete="country-name" className="field mt-1.5" value={country} onChange={(e) => setCountry(e.target.value)} placeholder="United States, UK…" />
                    </label>
                  </div>
                  <label className="label mt-4">Skills, background, or niche you like (optional)
                    <input maxLength={240} className="field mt-1.5" value={interest} onChange={(e) => setInterest(e.target.value)} placeholder="B2B sales, video shoots, operations, compliance, local trades…" />
                  </label>
                </>
              )}

              {ideaBusy && (
                <div className="mt-6">
                  <ThinkingLoader phases={hasIdea ? ["Stress-testing your idea", "Sharpening three angles", "Rating viability"] : ["Looking at your market", "Thinking of concrete offers", "Throwing out weak ones", "Rating the best three"]} interval={4000} />
                </div>
              )}
              {error && <p className="bad mt-5" role="alert">{error}</p>}

              <div className="mt-8 flex flex-wrap items-center gap-5">
                <button className="btn btn-accent !px-7 !py-4 !text-base" disabled={ideaBusy}>
                  {hasIdea ? "Sharpen into 3 angles" : "Get my 3 ideas"} <ArrowRight className="h-4 w-4" />
                </button>
                {hasIdea && customIdea.trim().length >= 10 && (
                  <button type="button" disabled={ideaBusy} className="btn btn-quiet !py-4" onClick={() => { setPickedIdea(null); setError(""); setStep("launch"); }}>
                    Skip straight to launch
                  </button>
                )}
                <button type="button" className={link} disabled={ideaBusy} onClick={() => { setError(""); setStep("mode"); }}>Back</button>
              </div>
            </motion.form>
          )}

          {step === "start-ideas" && (
            <motion.div key="start-ideas" {...slide}>
              <h1 className="text-4xl md:text-6xl">Pick one to launch</h1>
              <p className="mt-2 text-label">{location ? `Built for ${location}. ` : ""}Every idea passes a &ldquo;why can&rsquo;t they just use ChatGPT?&rdquo; filter. Pick one to deploy all 4 departments.</p>

              <div className="mt-6 space-y-4">
                {ideas.map((idea, i) => {
                  const isOpen = openIdea === idea.id;
                  return (
                    <motion.article key={idea.id} {...enter(i * 2)} className="card p-6">
                      <div className="flex items-start justify-between gap-4">
                        <h2 className="text-3xl">{idea.name}</h2>
                        <p className="shrink-0 text-right">
                          <span className="font-display text-4xl">{idea.viability}</span>
                          <span className="text-muted">/10</span>
                          <span className="block text-xs text-muted">viability</span>
                        </p>
                      </div>
                      <div className="mt-2 h-px bg-line">
                        <motion.div className="h-px bg-ink" initial={{ width: 0 }} animate={{ width: `${Math.min(10, Math.max(1, idea.viability)) * 10}%` }} transition={{ duration: 0.9, delay: 0.15 }} />
                      </div>
                      <p className="mt-4 text-lg">{idea.pitch}</p>
                      <p className="mt-2 font-medium text-accent">{idea.price}</p>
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
                            ["Free sample to make", idea.freeSample],
                            ["How AI helps deliver it", idea.aiWorkflow],
                            ["Message to send", idea.messageToSend],
                            ["First 60 days", idea.sixtyDayPath],
                          ] as const).map(([term, value]) => (
                            <div key={term}><dt className="font-medium text-ink">{term}</dt><dd className="text-muted">{value}</dd></div>
                          ))}
                        </dl>
                      )}
                      <div className="mt-5 flex flex-wrap items-center gap-4">
                        <button type="button" className="btn btn-accent" disabled={ideaBusy} onClick={() => { setPickedIdea(idea); setError(""); setStep("launch"); window.scrollTo(0, 0); }}>
                          Start this one <ArrowRight className="h-4 w-4" />
                        </button>
                        <button type="button" className={link} aria-expanded={isOpen} onClick={() => setOpenIdea(isOpen ? "" : idea.id)}>
                          {isOpen ? "Less" : "How it works"}
                        </button>
                      </div>
                    </motion.article>
                  );
                })}
              </div>

              {ideaBusy && (
                <div className="mt-6">
                  <ThinkingLoader phases={["Throwing out weak ones", "Designing 3 fresh offers", "Rating viability"]} interval={4000} />
                </div>
              )}
              {error && <p className="bad mt-5" role="alert">{error}</p>}

              <div className="mt-6 flex flex-wrap gap-5">
                <button type="button" className={link} disabled={ideaBusy} onClick={() => void generateIdeas()}>Give me 3 different ones</button>
                <button type="button" className={link} disabled={ideaBusy} onClick={() => setStep("start-pick")}>Change my answers</button>
              </div>
            </motion.div>
          )}

          {step === "scale-business" && (
            <motion.form key={noSite ? "about" : "url"} {...slide} onSubmit={(e) => { e.preventDefault(); setError(""); setStep("launch"); }}>
              <h1 className="text-5xl leading-[0.95] md:text-8xl">{noSite ? "Tell us about it" : "What’s your website?"}</h1>
              {noSite ? (
                <textarea autoFocus required minLength={10} maxLength={1500} rows={4} aria-label="Your business" className="mt-10 w-full resize-none border-b border-strong bg-transparent pb-3 text-xl outline-none placeholder:text-muted focus:border-accent md:text-2xl"
                  value={about} onChange={(e) => setAbout(e.target.value)} placeholder="We run a boutique web studio in Austin charging $3,500 per site. Most work comes from referrals." />
              ) : (
                <input autoFocus required maxLength={300} inputMode="url" autoCapitalize="none" autoCorrect="off" spellCheck={false} aria-label="Your website address" className="mt-10 w-full border-b border-strong bg-transparent pb-3 text-2xl outline-none placeholder:text-muted focus:border-accent md:text-4xl"
                  value={url} onChange={(e) => setUrl(e.target.value)} placeholder="yourbusiness.com" />
              )}
              {noSite && <p className="mt-3 text-sm text-label">What you sell, what you charge, and who buys.</p>}
              {error && <p className="bad mt-5" role="alert">{error}</p>}
              <div className="mt-8 flex flex-wrap items-center gap-6">
                <button className="btn btn-accent !px-7 !py-4 !text-base">Next <ArrowRight className="h-4 w-4" /></button>
                <button type="button" className={link} onClick={() => { setNoSite(!noSite); setError(""); }}>{noSite ? "Use my website instead" : "I don’t have a website"}</button>
                <button type="button" className={link} onClick={() => { setError(""); setStep("mode"); }}>Starting a new business instead?</button>
              </div>
            </motion.form>
          )}

          {step === "launch" && (
            <motion.form key="launch" {...slide} onSubmit={(e) => { e.preventDefault(); void write(); }}>
              <p className="text-sm text-label">{summaryLabel}</p>
              <h1 className="mt-2 text-4xl leading-[0.98] md:text-7xl">Ready to deploy your 4 departments.</h1>
              {pickedIdea && (
                <div className="card mt-6 p-5">
                  <div className="flex flex-wrap items-baseline justify-between gap-3">
                    <h2 className="text-2xl">{pickedIdea.name}</h2>
                    <span className="text-sm font-medium text-accent">{pickedIdea.price}</span>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-label">{pickedIdea.pitch}</p>
                  {pickedIdea.whyNotAi && (
                    <p className="mt-3 border-t border-line pt-2.5 text-xs text-muted">
                      <span className="font-medium text-ink">Why they pay you, not AI:</span> {pickedIdea.whyNotAi}
                    </p>
                  )}
                </div>
              )}
              <p className="mt-4 text-label">Pick your top priority — we&rsquo;ve pre-selected the recommended one so you can launch in one click.</p>

              <div className="mt-7 grid gap-2.5 sm:grid-cols-2" role="radiogroup" aria-label="Top priority">
                {goals.map((g, i) => {
                  const selected = goal === g;
                  return (
                    <button
                      key={g}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setGoal(g)}
                      className={`card flex cursor-pointer items-center justify-between gap-3 p-4 text-left transition-colors ${selected ? "!border-accent" : ""}`}
                    >
                      <div>
                        <span className="block font-medium text-ink">{g}</span>
                        {i === 0 && <span className="mt-0.5 block text-xs text-muted">Recommended</span>}
                      </div>
                      <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${selected ? "border-accent bg-accent text-night" : "border-line"}`}>
                        {selected && <Check className="h-3.5 w-3.5" />}
                      </span>
                    </button>
                  );
                })}
              </div>

              <label className="label mt-7">
                Anything specific in your way? <span className="font-normal text-muted">(optional)</span>
                <textarea
                  maxLength={1000}
                  rows={2}
                  aria-label="What is in your way (optional)"
                  className="field mt-2"
                  value={hard}
                  onChange={(e) => setHard(e.target.value)}
                  placeholder={mode === "start" ? "e.g. I want to land my first 2 clients this month without cold-calling blind." : "e.g. Visitors leave without booking, or prospects go quiet after receiving a quote."}
                />
              </label>

              {error && <p className="bad mt-5" role="alert">{error}</p>}

              <div className="mt-8 flex flex-wrap items-center gap-5">
                <button className="btn btn-accent !px-8 !py-4 !text-base">
                  {error ? "Try again" : "Launch my 4 departments"} <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  className={link}
                  onClick={() => {
                    setError("");
                    if (mode === "start") setStep(ideas.length ? "start-ideas" : "start-pick");
                    else setStep("scale-business");
                  }}
                >
                  {mode === "start" ? "Change my idea" : noSite ? "Change what I wrote" : `Not ${url}?`}
                </button>
                <button type="button" className={link} onClick={() => { setPickedIdea(null); setError(""); setStep("mode"); }}>
                  Switch Start / Scale
                </button>
              </div>
            </motion.form>
          )}

          {step === "writing" && (
            <motion.div key="writing" {...slide} className="flex flex-col items-center text-center" role="status">
              <div className="scale-[2]"><ThinkingOrb state={mode === "start" || noSite ? "solving" : "searching"} size={64} theme={theme} /></div>
              <h1 className="mt-14 text-4xl md:text-6xl">Launching your 4 departments</h1>
              <div className="mt-6">
                <ThinkingLoader
                  phases={[
                    "Publishing your live website",
                    "Finding real verified buyers",
                    "Drafting personalized pitches",
                    "Building your first priced quote",
                  ]}
                  interval={4000}
                />
              </div>
              <p className="mt-6 max-w-md text-sm text-label">Sam, Marcus, Maya, and Elena are going to work automatically — usually under a minute.</p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </main>
  );
}
