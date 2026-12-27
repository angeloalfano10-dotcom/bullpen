"use client";

// Full agency-grade website studio: 5 themes, structured section tabs, Sam AI upgrades, and Desktop/Mobile live preview.
import * as React from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowRight,
  Check,
  ChevronDown,
  Copy,
  ExternalLink,
  Image as ImageIcon,
  Minus,
  Monitor,
  Plus,
  RotateCw,
  Smartphone,
  Sparkles,
  Trash2,
} from "lucide-react";
import { BrowserFrame } from "@/components/kit/browser-frame";
import { SlidingNumber } from "@/components/kit/sliding-number";
import { request, useApp } from "@/components/app";
import { PageView } from "@/components/page-view";
import { totals } from "@/lib/money";
import type { Page, PageFaq, PagePackage, PageStat, PageStep, PageTheme } from "@/lib/state";

const THEME_OPTIONS: { id: PageTheme; label: string }[] = [
  { id: "editorial-dark", label: "Editorial Dark" },
  { id: "editorial-light", label: "Editorial Light" },
  { id: "warm-studio", label: "Warm Studio" },
  { id: "crisp-minimal", label: "Crisp Minimal" },
  { id: "bold-slate", label: "Bold Slate" },
];

type EditorTab = "hero" | "packages" | "faq" | "contact";
const TABS: { id: EditorTab; label: string }[] = [
  { id: "hero", label: "Hero & Trust" },
  { id: "packages", label: "Steps & Packages" },
  { id: "faq", label: "Guarantee & FAQ" },
  { id: "contact", label: "Contact & Links" },
];

const isDirty = (draft: Page, base: Page) =>
  JSON.stringify({ ...draft, published: base.published, slug: base.slug }) !== JSON.stringify(base);

export default function Website() {
  const { state, act, reload } = useApp();
  const saved = state.page;
  const [page, setPage] = React.useState<Page | null>(saved);
  const savedRef = React.useRef<Page | null>(saved);
  const [tab, setTab] = React.useState<EditorTab>("hero");
  const [viewport, setViewport] = React.useState<"desktop" | "mobile">("desktop");
  const [ask, setAsk] = React.useState("");
  const [busy, setBusy] = React.useState<"" | "sam" | "upgrade" | "save" | "publish">("");
  const [rewritten, setRewritten] = React.useState(false);
  const [copied, setCopied] = React.useState(false);
  const [error, setError] = React.useState("");
  const askRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    void reload();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Keep local form state synced after reloads when there are no unsaved edits.
  React.useEffect(() => {
    if (!saved) {
      setPage(null);
      savedRef.current = null;
      return;
    }
    setPage((current) => {
      if (!current || !savedRef.current || !isDirty(current, savedRef.current)) return saved;
      return { ...current, published: saved.published, slug: saved.slug };
    });
    savedRef.current = saved;
  }, [saved]);

  if (!saved || !page) {
    return (
      <>
        <div className="card p-8 text-center">
          <h1 className="text-3xl">No website drafted yet</h1>
          <p className="mt-2 text-muted">Finish your plan and Sam will build a complete multi-section business website you can publish in one click.</p>
          <Link className="btn btn-accent mt-5" href="/app/plan">Go to your plan <ArrowRight className="h-4 w-4" /></Link>
        </div>
        {state.site && (
          <section className="mt-10 border-t border-line pt-8">
            <Score />
          </section>
        )}
      </>
    );
  }

  const { visits } = totals(state);
  const enquiries = state.customers.filter((c) => c.source === "page").length;
  const changed = isDirty(page, saved);
  const set = (patch: Partial<Page>) => setPage((p) => (p ? { ...p, ...patch } : p));
  const stats = page.proofStats ?? [];
  const steps = page.steps ?? [];
  const packages = page.packages ?? [];
  const faqs = page.faqs ?? [];

  const save = async () => {
    setBusy("save");
    setError("");
    const ok = await act({ type: "savePage", page });
    if (ok) setRewritten(false);
    setBusy("");
    return ok;
  };

  const rewrite = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy("sam");
    setError("");
    try {
      const next = await request<Partial<Page>>("/api/rewrite", { instruction: ask, page });
      set(next);
      setRewritten(true);
      setAsk("");
    } catch (err) {
      setError((err as Error).message);
    }
    setBusy("");
  };

  const upgradeFullSite = async () => {
    setBusy("upgrade");
    setError("");
    try {
      const next = await request<Partial<Page>>("/api/rewrite", {
        instruction: "Upgrade this into a complete, agency-grade multi-section website with sharp trust stats, 3-step process, clear priced packages, strong guarantee, and buyer FAQs.",
        page,
        fullUpgrade: true,
      });
      set(next);
      setRewritten(true);
    } catch (err) {
      setError((err as Error).message);
    }
    setBusy("");
  };

  const publish = async (on: boolean) => {
    setBusy("publish");
    setError("");
    const ok = !on || (await act({ type: "savePage", page }));
    if (ok) {
      setRewritten(false);
      await act({ type: "publish", on });
    }
    setBusy("");
  };

  const copyLink = async () => {
    const full = `${window.location.origin}/s/${saved.slug}`;
    await navigator.clipboard.writeText(full);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const prefillFix = (prompt: string) => {
    setAsk(prompt);
    window.scrollTo({ top: 0, behavior: "smooth" });
    setTimeout(() => askRef.current?.focus(), 250);
  };

  const updateStat = (idx: number, patch: Partial<PageStat>) => {
    set({ proofStats: stats.map((s, i) => (i === idx ? { ...s, ...patch } : s)) });
  };
  const updateStep = (idx: number, patch: Partial<PageStep>) => {
    set({ steps: steps.map((s, i) => (i === idx ? { ...s, ...patch } : s)) });
  };
  const updatePkg = (idx: number, patch: Partial<PagePackage>) => {
    set({ packages: packages.map((pkg, i) => (i === idx ? { ...pkg, ...patch } : pkg)) });
  };
  const updateFaq = (idx: number, patch: Partial<PageFaq>) => {
    set({ faqs: faqs.map((f, i) => (i === idx ? { ...f, ...patch } : f)) });
  };

  const currentTheme: PageTheme = page.theme ?? "editorial-dark";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-5xl">Your website</h1>
          <p className="mt-2 text-muted">
            {saved.published ? <>Live at <a className="text-ink underline" href={`/s/${saved.slug}`} target="_blank" rel="noreferrer">/s/{saved.slug}</a></> : "Only you can see this until you publish."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {saved.published && (
            <>
              <button className="btn btn-quiet" onClick={copyLink}>
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {copied ? "Copied" : "Copy live link"}
              </button>
              <a className="btn btn-quiet" href={`/s/${saved.slug}`} target="_blank" rel="noreferrer">
                <ExternalLink className="h-4 w-4" /> Open live page
              </a>
            </>
          )}
          <button className="btn btn-quiet" disabled={!changed || Boolean(busy)} onClick={save}>
            {busy === "save" ? "Saving…" : changed ? "Save" : "Saved"}
          </button>
          {saved.published ? (
            <button className="btn btn-quiet" disabled={Boolean(busy)} onClick={() => publish(false)}>
              {busy === "publish" ? "Unpublishing…" : "Unpublish"}
            </button>
          ) : (
            <button className="btn btn-accent" disabled={Boolean(busy)} onClick={() => publish(true)}>
              {busy === "publish" ? "Publishing…" : "Publish"}
            </button>
          )}
        </div>
      </div>

      {/* Ask Sam + Full Upgrade + Theme Switcher */}
      <div className="space-y-3">
        <form onSubmit={rewrite} className="flex flex-col gap-2 sm:flex-row">
          <input
            ref={askRef}
            className="field"
            aria-label="Ask Sam to change the website"
            value={ask}
            onChange={(e) => setAsk(e.target.value)}
            placeholder="Ask Sam: “make the packages sharper” or “add a faster turnaround guarantee”"
          />
          <div className="flex shrink-0 gap-2">
            <button className="btn shrink-0" disabled={!ask.trim() || Boolean(busy)}>
              {busy === "sam" ? "Writing…" : "Ask Sam"}
            </button>
            <button type="button" className="btn btn-quiet shrink-0" disabled={Boolean(busy)} onClick={upgradeFullSite}>
              <Sparkles className="h-4 w-4" /> {busy === "upgrade" ? "Building…" : "Upgrade full site"}
            </button>
          </div>
        </form>

        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Website theme">
          <span className="mr-1 text-xs text-muted">Theme:</span>
          {THEME_OPTIONS.map((t) => (
            <button
              key={t.id}
              type="button"
              aria-pressed={currentTheme === t.id}
              onClick={() => set({ theme: t.id })}
              className={`btn !px-3 !py-1 !text-xs ${currentTheme === t.id ? "" : "btn-quiet"}`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {error && <p className="bad" role="alert">{error}</p>}

      {changed && (
        <div className="card halo flex flex-wrap items-center justify-between gap-3 px-4 py-3" role="status">
          <p className="text-sm">
            <span className="font-medium">Unsaved changes.</span>{" "}
            <span className="text-muted">{rewritten ? "Sam updated your website — review the preview and save when ready." : "Save to update your draft or live website."}</span>
          </p>
          <div className="flex flex-wrap gap-2">
            <button className="btn btn-quiet" disabled={Boolean(busy)} onClick={() => { setPage(saved); setRewritten(false); }}>Discard</button>
            <button className="btn btn-accent" disabled={Boolean(busy)} onClick={() => (saved.published ? save() : publish(true))}>
              {busy === "save" || busy === "publish" ? "Saving…" : saved.published ? "Save live site" : "Save & publish"}
            </button>
          </div>
        </div>
      )}

      {/* Structured 4-Tab Editor */}
      <section className="card p-5 md:p-6" aria-label="Website editor">
        <div className="flex flex-wrap gap-1 border-b border-line pb-3" role="tablist">
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              onClick={() => setTab(item.id)}
              className={`btn !px-3.5 !py-1.5 !text-xs ${tab === item.id ? "" : "btn-quiet"}`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="mt-5 space-y-4">
          {tab === "hero" && (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="label">Eyebrow badge
                  <input className="field mt-1.5" value={page.badge ?? ""} placeholder="Austin, TX · Now booking" onChange={(e) => set({ badge: e.target.value })} />
                </label>
                <label className="label">Headline
                  <input className="field mt-1.5" value={page.headline} onChange={(e) => set({ headline: e.target.value })} />
                </label>
              </div>
              <label className="label">Subheadline
                <input className="field mt-1.5" value={page.subheadline} onChange={(e) => set({ subheadline: e.target.value })} />
              </label>
              <label className="label">What they get <span className="font-normal text-muted">(one outcome per line)</span>
                <textarea className="field mt-1.5" rows={4} value={page.points.join("\n")} onChange={(e) => set({ points: e.target.value.split("\n") })} />
              </label>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="label">Starting price
                  <input className="field mt-1.5" value={page.price} placeholder="From $1,200" onChange={(e) => set({ price: e.target.value })} />
                </label>
                <label className="label">Primary button text
                  <input className="field mt-1.5" value={page.button} placeholder="Book a free audit" onChange={(e) => set({ button: e.target.value })} />
                </label>
              </div>

              <div className="border-t border-line pt-4">
                <div className="flex items-center justify-between">
                  <span className="label">Trust stats (up to 3)</span>
                  {stats.length < 3 && (
                    <button type="button" className="btn btn-quiet !px-2.5 !py-1 !text-xs" onClick={() => set({ proofStats: [...stats, { value: "", label: "" }] })}>
                      <Plus className="h-3.5 w-3.5" /> Add stat
                    </button>
                  )}
                </div>
                {stats.length > 0 && (
                  <div className="mt-3 space-y-2">
                    {stats.map((st, idx) => (
                      <div key={idx} className="grid grid-cols-[8rem_1fr_auto] items-center gap-2">
                        <input className="field" placeholder="48 hrs" value={st.value} onChange={(e) => updateStat(idx, { value: e.target.value })} />
                        <input className="field" placeholder="Turnaround time" value={st.label} onChange={(e) => updateStat(idx, { label: e.target.value })} />
                        <button type="button" aria-label="Remove stat" className="cursor-pointer p-1.5 text-muted hover:text-ink" onClick={() => set({ proofStats: stats.filter((_, i) => i !== idx) })}>
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}

          {tab === "packages" && (
            <>
              <div>
                <div className="flex items-center justify-between">
                  <span className="label">How it works (3 steps)</span>
                  {steps.length < 4 && (
                    <button type="button" className="btn btn-quiet !px-2.5 !py-1 !text-xs" onClick={() => set({ steps: [...steps, { title: "", detail: "" }] })}>
                      <Plus className="h-3.5 w-3.5" /> Add step
                    </button>
                  )}
                </div>
                <div className="mt-3 space-y-2.5">
                  {steps.map((step, idx) => (
                    <div key={idx} className="grid gap-2 rounded border border-line p-3 sm:grid-cols-[12rem_1fr_auto]">
                      <input className="field" placeholder={`Step ${idx + 1} title`} value={step.title} onChange={(e) => updateStep(idx, { title: e.target.value })} />
                      <input className="field" placeholder="What happens in this step" value={step.detail} onChange={(e) => updateStep(idx, { detail: e.target.value })} />
                      <button type="button" aria-label="Remove step" className="cursor-pointer p-1.5 text-muted hover:text-ink" onClick={() => set({ steps: steps.filter((_, i) => i !== idx) })}>
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                  {steps.length === 0 && <p className="text-sm text-muted">No steps yet. Add 3 steps or click &ldquo;Upgrade full site&rdquo; above.</p>}
                </div>
              </div>

              <div className="border-t border-line pt-4">
                <div className="flex items-center justify-between">
                  <span className="label">Packages &amp; pricing (up to 3)</span>
                  {packages.length < 3 && (
                    <button
                      type="button"
                      className="btn btn-quiet !px-2.5 !py-1 !text-xs"
                      onClick={() => set({ packages: [...packages, { name: "", price: "", summary: "", deliverables: [""], featured: packages.length === 1 }] })}
                    >
                      <Plus className="h-3.5 w-3.5" /> Add package
                    </button>
                  )}
                </div>
                <div className="mt-3 space-y-3">
                  {packages.map((pkg, idx) => (
                    <div key={idx} className="space-y-2.5 rounded border border-line p-4">
                      <div className="grid gap-2 sm:grid-cols-[1fr_9rem_auto]">
                        <input className="field" placeholder="Package name" value={pkg.name} onChange={(e) => updatePkg(idx, { name: e.target.value })} />
                        <input className="field" placeholder="$1,500/mo" value={pkg.price} onChange={(e) => updatePkg(idx, { price: e.target.value })} />
                        <button type="button" aria-label="Remove package" className="cursor-pointer p-1.5 text-muted hover:text-ink" onClick={() => set({ packages: packages.filter((_, i) => i !== idx) })}>
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      <input className="field" placeholder="Short summary of who this is for" value={pkg.summary} onChange={(e) => updatePkg(idx, { summary: e.target.value })} />
                      <textarea
                        className="field"
                        rows={3}
                        placeholder="Deliverables (one per line)"
                        value={pkg.deliverables.join("\n")}
                        onChange={(e) => updatePkg(idx, { deliverables: e.target.value.split("\n") })}
                      />
                      <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-label">
                        <input
                          type="checkbox"
                          className="h-3.5 w-3.5 accent-[var(--color-accent)]"
                          checked={Boolean(pkg.featured)}
                          onChange={(e) => updatePkg(idx, { featured: e.target.checked })}
                        />
                        Highlight as most popular
                      </label>
                    </div>
                  ))}
                  {packages.length === 0 && <p className="text-sm text-muted">No packages yet. Add tiers or click &ldquo;Upgrade full site&rdquo; above.</p>}
                </div>
              </div>
            </>
          )}

          {tab === "faq" && (
            <>
              <label className="label">Guarantee / risk reversal
                <textarea
                  className="field mt-1.5"
                  rows={3}
                  value={page.guarantee ?? ""}
                  placeholder="e.g. Zero monthly retainer — you only pay when we recover closed revenue."
                  onChange={(e) => set({ guarantee: e.target.value })}
                />
              </label>

              <div className="border-t border-line pt-4">
                <div className="flex items-center justify-between">
                  <span className="label">Frequently asked questions (up to 6)</span>
                  {faqs.length < 6 && (
                    <button type="button" className="btn btn-quiet !px-2.5 !py-1 !text-xs" onClick={() => set({ faqs: [...faqs, { q: "", a: "" }] })}>
                      <Plus className="h-3.5 w-3.5" /> Add Q&amp;A
                    </button>
                  )}
                </div>
                <div className="mt-3 space-y-2.5">
                  {faqs.map((faq, idx) => (
                    <div key={idx} className="space-y-2 rounded border border-line p-3">
                      <div className="flex items-center gap-2">
                        <input className="field" placeholder="Buyer question" value={faq.q} onChange={(e) => updateFaq(idx, { q: e.target.value })} />
                        <button type="button" aria-label="Remove FAQ" className="cursor-pointer p-1.5 text-muted hover:text-ink" onClick={() => set({ faqs: faqs.filter((_, i) => i !== idx) })}>
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      <textarea className="field" rows={2} placeholder="Direct, honest answer" value={faq.a} onChange={(e) => updateFaq(idx, { a: e.target.value })} />
                    </div>
                  ))}
                  {faqs.length === 0 && <p className="text-sm text-muted">No FAQs yet. Add common buyer objections or click &ldquo;Upgrade full site&rdquo; above.</p>}
                </div>
              </div>
            </>
          )}

          {tab === "contact" && (
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="label">Public email
                <input className="field mt-1.5" value={page.email ?? page.contact} placeholder="hello@yourbusiness.com" onChange={(e) => set({ email: e.target.value, contact: e.target.value })} />
              </label>
              <label className="label">Phone number
                <input className="field mt-1.5" value={page.phone ?? ""} placeholder="+1 (512) 555-0192" onChange={(e) => set({ phone: e.target.value })} />
              </label>
              <label className="label">WhatsApp number or link
                <input className="field mt-1.5" value={page.whatsapp ?? ""} placeholder="+15125550192 or https://wa.me/..." onChange={(e) => set({ whatsapp: e.target.value })} />
              </label>
              <label className="label">Booking link (Cal.com / Calendly)
                <input className="field mt-1.5" value={page.bookingLink ?? ""} placeholder="https://cal.com/yourname" onChange={(e) => set({ bookingLink: e.target.value })} />
              </label>
              <label className="label sm:col-span-2">Location / service area
                <input className="field mt-1.5" value={page.location ?? ""} placeholder="Austin, TX · Serving Central Texas" onChange={(e) => set({ location: e.target.value })} />
              </label>
            </div>
          )}
        </div>
      </section>

      {/* Live Website Preview with Desktop / Mobile Toggle */}
      <section aria-label="Live website preview">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl">Live preview</h2>
          <div className="flex gap-1.5" role="group" aria-label="Preview width">
            <button
              type="button"
              aria-pressed={viewport === "desktop"}
              onClick={() => setViewport("desktop")}
              className={`btn !px-3 !py-1.5 !text-xs ${viewport === "desktop" ? "" : "btn-quiet"}`}
            >
              <Monitor className="h-3.5 w-3.5" /> Desktop
            </button>
            <button
              type="button"
              aria-pressed={viewport === "mobile"}
              onClick={() => setViewport("mobile")}
              className={`btn !px-3 !py-1.5 !text-xs ${viewport === "mobile" ? "" : "btn-quiet"}`}
            >
              <Smartphone className="h-3.5 w-3.5" /> Mobile
            </button>
          </div>
        </div>

        <div className={`mx-auto transition-all duration-300 ${viewport === "mobile" ? "max-w-[400px]" : "w-full"}`}>
          <BrowserFrame address={`/s/${saved.slug}`}>
            <div className="max-h-[42rem] overflow-y-auto">
              <PageView page={page} business={state.business?.name ?? ""} compact={viewport === "mobile"} />
            </div>
          </BrowserFrame>
        </div>
      </section>

      <section className="grid gap-8 border-t border-line pt-8 sm:grid-cols-2">
        <div>
          <h2 className="text-2xl">{visits === 1 ? "1 visit" : `${visits} visits`} this week</h2>
          <p className="mt-2 text-muted">{enquiries ? <><Link className="text-ink underline underline-offset-4" href="/app/customers">{enquiries} {enquiries === 1 ? "person" : "people"}</Link> got in touch through this page so far.</> : saved.published ? "Share the address. Everyone who fills in the form lands in Customers." : "Visits are counted once the page is live."}</p>
          <Link className="btn btn-quiet mt-4" href="/app/flyer"><ImageIcon className="h-4 w-4" /> Make a picture to share</Link>
        </div>
        {state.site && <Score onFixIssues={prefillFix} />}
      </section>
    </div>
  );
}

function Score({ onFixIssues }: { onFixIssues?: (prompt: string) => void }) {
  const { state, act } = useApp();
  const site = state.site!;
  const first = site.history[0]?.score ?? site.score;
  const [busy, setBusy] = React.useState(false);
  const [showIssues, setShowIssues] = React.useState(false);
  const change = site.score - first;
  const wrong = (site.findings ?? []).filter((f) => !f.ok);
  const right = (site.findings ?? []).filter((f) => f.ok);

  const fixPrompt = wrong.length
    ? `Address these issues from my website audit in the page copy: ${wrong.slice(0, 4).map((f) => f.title).join("; ")}`
    : "Sharpen the headline and offer on my page so more visitors get in touch.";

  return (
    <div>
      <p className="text-sm text-label">{site.host}</p>
      <p className="font-display mt-1 text-8xl leading-none"><SlidingNumber value={site.score} /></p>
      <p className="mt-1 text-sm text-muted">{change ? <>{change > 0 ? "Up" : "Down"} from {first} at the start</> : "out of 100 for your current website"}</p>
      <div className="mt-3 flex flex-wrap items-center gap-4">
        <button className="inline-flex cursor-pointer items-center gap-2 text-sm underline underline-offset-4 disabled:opacity-50" disabled={busy} onClick={async () => { setBusy(true); await act({ type: "recheck" }); setBusy(false); }}>
          <RotateCw className={`h-3.5 w-3.5 ${busy ? "animate-spin" : ""}`} /> {busy ? "Checking" : "Check it again"}
        </button>
        {site.findings?.length > 0 && (
          <button
            className="inline-flex cursor-pointer items-center gap-1.5 text-sm text-label underline underline-offset-4 hover:text-ink"
            aria-expanded={showIssues}
            onClick={() => setShowIssues((v) => !v)}
          >
            {wrong.length ? `See ${wrong.length} ${wrong.length === 1 ? "issue" : "issues"} to fix` : `See ${right.length} checks`}
            <ChevronDown className={`h-3.5 w-3.5 transition-transform duration-300 ${showIssues ? "rotate-180" : ""}`} />
          </button>
        )}
      </div>

      <AnimatePresence initial={false}>
        {showIssues && site.findings?.length > 0 && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <div className="card mt-4 p-4">
              {wrong.length > 0 ? (
                <ul>
                  {wrong.map((f, i) => (
                    <li key={f.id} className={`flex gap-3 py-3 text-sm ${i ? "border-t border-line" : ""}`}>
                      <Minus className="mt-0.5 h-4 w-4 shrink-0" aria-label="To fix" />
                      <div>
                        <p className="font-medium">{f.title}</p>
                        <p className="mt-0.5 text-muted">{f.why}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted">The basics look solid. Focus on sharpening your offer and opening line.</p>
              )}
              {right.length > 0 && (
                <div className="mt-2 border-t border-line pt-3">
                  <p className="text-xs text-muted">Already right</p>
                  <ul className="mt-1.5 grid gap-x-4 gap-y-1 text-xs sm:grid-cols-2">
                    {right.map((f) => (
                      <li key={f.id} className="flex gap-1.5">
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" aria-hidden />
                        <span className="min-w-0 break-words">{f.title}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {onFixIssues && (
                <button className="btn btn-quiet mt-4 w-full" onClick={() => onFixIssues(fixPrompt)}>
                  Have Sam fix these <ArrowRight className="h-4 w-4" />
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
