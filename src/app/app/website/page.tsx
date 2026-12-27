"use client";

import * as React from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Check, ChevronDown, Copy, ExternalLink, Image as ImageIcon, Minus, RotateCw } from "lucide-react";
import { SlidingNumber } from "@/components/kit/sliding-number";
import { totals } from "@/lib/money";
import { useApp, request } from "@/components/app";
import { PageView } from "@/components/page-view";
import type { Page } from "@/lib/state";

const isDirty = (draft: Page, base: Page) =>
  JSON.stringify({ ...draft, published: base.published, slug: base.slug }) !== JSON.stringify(base);

export default function Website() {
  const { state, act, reload } = useApp();
  const saved = state.page;
  const [page, setPage] = React.useState<Page | null>(saved);
  const savedRef = React.useRef<Page | null>(saved);
  const [ask, setAsk] = React.useState("");
  const [busy, setBusy] = React.useState<"" | "sam" | "save" | "publish">("");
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
          <h1 className="text-3xl">No page drafted yet</h1>
          <p className="mt-2 text-muted">Finish your plan and Sam will draft an offer page you can edit and publish in one click.</p>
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

  const input = (key: "headline" | "subheadline" | "price" | "button" | "contact", label: string, placeholder = "") => (
    <label className="label">{label}
      <input className="field mt-1.5" value={page[key]} placeholder={placeholder} onChange={(e) => set({ [key]: e.target.value })} />
    </label>
  );

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-5xl">Your page</h1>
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

      <form onSubmit={rewrite} className="mt-6 flex gap-2">
        <input ref={askRef} className="field" aria-label="Ask Sam to change the page" value={ask} onChange={(e) => setAsk(e.target.value)} placeholder="Ask Sam: “make the headline friendlier”" />
        <button className="btn shrink-0" disabled={!ask.trim() || Boolean(busy)}>{busy === "sam" ? "Writing…" : "Ask Sam"}</button>
      </form>
      {error && <p className="bad mt-3" role="alert">{error}</p>}

      {changed && (
        <div className="card halo mt-4 flex flex-wrap items-center justify-between gap-3 px-4 py-3" role="status">
          <p className="text-sm">
            <span className="font-medium">Unsaved changes.</span>{" "}
            <span className="text-muted">{rewritten ? "Sam updated your draft — save to keep it." : "Save to update your draft or live page."}</span>
          </p>
          <div className="flex flex-wrap gap-2">
            <button className="btn btn-quiet" disabled={Boolean(busy)} onClick={() => { setPage(saved); setRewritten(false); }}>Discard</button>
            <button className="btn btn-accent" disabled={Boolean(busy)} onClick={() => (saved.published ? save() : publish(true))}>
              {busy === "save" || busy === "publish" ? "Saving…" : saved.published ? "Save live page" : "Save & publish"}
            </button>
          </div>
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          {input("contact", "Contact email (optional)", "you@example.com")}
          {input("headline", "Headline")}
          {input("subheadline", "One line underneath")}
          <label className="label">What they get <span className="font-normal text-muted">(one per line)</span>
            <textarea className="field mt-1.5" rows={4} value={page.points.join("\n")} onChange={(e) => set({ points: e.target.value.split("\n") })} />
          </label>
          <div className="grid grid-cols-2 gap-3">
            {input("price", "Price", "$9 a month")}
            {input("button", "Button text")}
          </div>
        </div>
        <div className="card self-start overflow-hidden lg:sticky lg:top-8" aria-label="Preview">
          <p className="flex items-center gap-1.5 border-b border-line bg-night px-4 py-2.5 text-xs text-muted"><span className="truncate">/s/{saved.slug}</span></p>
          <PageView page={page} business={state.business?.name ?? ""} />
        </div>
      </div>

      <section className="mt-10 grid gap-8 border-t border-line pt-8 sm:grid-cols-2">
        <div>
          <h2 className="text-2xl">{visits === 1 ? "1 visit" : `${visits} visits`} this week</h2>
          <p className="mt-2 text-muted">{enquiries ? <><Link className="text-ink underline underline-offset-4" href="/app/customers">{enquiries} {enquiries === 1 ? "person" : "people"}</Link> got in touch through this page so far.</> : saved.published ? "Share the address. Everyone who fills in the form lands in Customers." : "Visits are counted once the page is live."}</p>
          <Link className="btn btn-quiet mt-4" href="/app/flyer"><ImageIcon className="h-4 w-4" /> Make a picture to share</Link>
        </div>
        {state.site && <Score onFixIssues={prefillFix} />}
      </section>
    </>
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
