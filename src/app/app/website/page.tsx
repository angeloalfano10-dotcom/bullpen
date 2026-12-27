"use client";

import * as React from "react";
import Link from "next/link";
import { Image as ImageIcon, RotateCw } from "lucide-react";
import { SlidingNumber } from "@/components/kit/sliding-number";
import { totals } from "@/lib/money";
import { useApp, request } from "@/components/app";
import { PageView } from "@/components/page-view";
import type { Page } from "@/lib/state";

export default function Website() {
  const { state, act, reload } = useApp();
  const saved = state.page!;
  const [page, setPage] = React.useState<Page>(saved);
  const [ask, setAsk] = React.useState("");
  const [busy, setBusy] = React.useState("");
  const [error, setError] = React.useState("");
  const { visits } = totals(state);
  const enquiries = state.customers.filter((c) => c.source === "page").length;
  const changed = JSON.stringify(page) !== JSON.stringify({ ...saved, published: page.published });

  React.useEffect(() => {
    void reload();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (patch: Partial<Page>) => setPage((p) => ({ ...p, ...patch }));
  const save = () => act({ type: "savePage", page });

  const rewrite = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy("sam");
    setError("");
    try {
      set(await request<Partial<Page>>("/api/rewrite", { instruction: ask, page }));
      setAsk("");
    } catch (err) {
      setError((err as Error).message);
    }
    setBusy("");
  };

  const publish = async (on: boolean) => {
    setBusy("publish");
    if (!on || (await save())) await act({ type: "publish", on });
    setBusy("");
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
        <div className="flex gap-2">
          <button className="btn btn-quiet" disabled={!changed || Boolean(busy)} onClick={save}>{changed ? "Save" : "Saved"}</button>
          {saved.published ? (
            <button className="btn btn-quiet" disabled={Boolean(busy)} onClick={() => publish(false)}>Unpublish</button>
          ) : (
            <button className="btn" disabled={Boolean(busy)} onClick={() => publish(true)}>Publish</button>
          )}
        </div>
      </div>

      <form onSubmit={rewrite} className="mt-6 flex gap-2">
        <input className="field" aria-label="Ask Sam to change the page" value={ask} onChange={(e) => setAsk(e.target.value)} placeholder="Ask Sam: “make the headline friendlier”" />
        <button className="btn shrink-0" disabled={!ask.trim() || Boolean(busy)}>{busy === "sam" ? "Writing…" : "Ask Sam"}</button>
      </form>
      {error && <p className="bad mt-3">{error}</p>}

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
        {state.site && <Score />}
      </section>
    </>
  );
}

function Score() {
  const { state, act } = useApp();
  const site = state.site!;
  const first = site.history[0]?.score ?? site.score;
  const [busy, setBusy] = React.useState(false);
  const change = site.score - first;
  return (
    <div >
      <p className="text-sm text-label">{site.host}</p>
      <p className="font-display mt-1 text-8xl leading-none"><SlidingNumber value={site.score} /></p>
      <p className="mt-1 text-sm text-muted">{change ? <>{change > 0 ? "Up" : "Down"} from {first} at the start</> : "out of 100 for your current website"}</p>
      <button className="mt-3 inline-flex cursor-pointer items-center gap-2 text-sm underline underline-offset-4 disabled:opacity-50" disabled={busy} onClick={async () => { setBusy(true); await act({ type: "recheck" }); setBusy(false); }}>
        <RotateCw className={`h-3.5 w-3.5 ${busy ? "animate-spin" : ""}`} /> {busy ? "Checking" : "Check it again"}
      </button>
    </div>
  );
}

