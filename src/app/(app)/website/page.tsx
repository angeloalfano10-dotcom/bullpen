"use client";

import * as React from "react";
import { useApp, request } from "@/components/app";
import { PageView } from "@/components/page-view";
import type { Page } from "@/lib/state";

export default function Website() {
  const { state, act } = useApp();
  const saved = state.page!;
  const [page, setPage] = React.useState<Page>(saved);
  const [ask, setAsk] = React.useState("");
  const [busy, setBusy] = React.useState("");
  const [error, setError] = React.useState("");
  const changed = JSON.stringify(page) !== JSON.stringify({ ...saved, published: page.published });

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
          <h1 className="title text-5xl">Website</h1>
          <p className="mt-2 text-muted">
            {saved.published ? <>Live at <a className="text-gold underline" href={`/s/${saved.slug}`} target="_blank" rel="noreferrer">/s/{saved.slug}</a></> : "Only you can see this until you publish."}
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
          {input("contact", "How people reach you", "you@example.com or a phone number")}
          {input("headline", "Headline")}
          {input("subheadline", "One line underneath")}
          <label className="label">What they get <span className="font-normal text-muted">(one per line)</span>
            <textarea className="field mt-1.5" rows={4} value={page.points.join("\n")} onChange={(e) => set({ points: e.target.value.split("\n") })} />
          </label>
          <div className="grid grid-cols-2 gap-3">
            {input("price", "Price", "$99")}
            {input("button", "Button text")}
          </div>
        </div>
        <div className="card self-start overflow-hidden shadow-[0_40px_90px_-40px_rgba(226,185,111,0.45)] lg:sticky lg:top-8" aria-label="Preview">
          <p className="flex items-center gap-1.5 border-b border-line bg-black/40 px-4 py-2.5 text-xs text-muted"><i className="h-2.5 w-2.5 rounded-full bg-[#ff6b5f]" /><i className="h-2.5 w-2.5 rounded-full bg-[#ffc24b]" /><i className="h-2.5 w-2.5 rounded-full bg-[#3fd37b]" /><span className="ml-3 truncate">/s/{saved.slug}</span></p>
          <PageView page={page} />
        </div>
      </div>
    </>
  );
}
