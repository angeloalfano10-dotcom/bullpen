"use client";

import * as React from "react";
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
          <PageView page={page} />
        </div>
      </div>

      <section className="card mt-8 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-2xl">{state.signups.length === 1 ? "1 person wants this" : `${state.signups.length} people want this`}</h2>
          {state.signups.length > 0 && (
            <button className="btn btn-quiet" onClick={() => navigator.clipboard.writeText(state.signups.map((s) => s.email).join("\n"))}>Copy emails</button>
          )}
        </div>
        {state.signups.length === 0 ? (
          <p className="mt-2 text-muted">Emails left on your published page show up here. Reply to them yourself.</p>
        ) : (
          <ul className="mt-3 max-h-64 divide-y divide-line overflow-y-auto">
            {[...state.signups].reverse().map((s) => <li key={s.email} className="flex justify-between gap-3 py-2 text-sm"><span className="truncate">{s.email}</span><span className="shrink-0 text-muted">{new Date(s.at).toLocaleDateString()}</span></li>)}
          </ul>
        )}
      </section>
    </>
  );
}
