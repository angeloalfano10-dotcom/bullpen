"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import type { Quote } from "@/lib/state";
import { niceDay } from "@/lib/money";

const tell = async (body: unknown) => {
  const res = await fetch("/api/public", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
  if (!res?.ok) throw new Error((await res?.json().catch(() => null))?.error || "That didn't work. Please try again.");
};

export function QuoteAnswer({ quote, from, contact }: { quote: Omit<Quote, "customerId">; from: string; contact: string }) {
  const router = useRouter();
  const [name, setName] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState("");
  const [preview, setPreview] = React.useState(false);

  React.useEffect(() => {
    const own = window.location.search.includes("preview");
    setPreview(own);
    // Only a real visit by the client counts as opening it.
    if (!own && quote.status === "sent") void tell({ type: "open", id: quote.id }).catch(() => {});
  }, [quote.id, quote.status]);

  const answer = async (yes: boolean) => {
    if (!name.trim()) return setError("Type your name first.");
    setBusy(true);
    setError("");
    try {
      await tell({ type: "answer", id: quote.id, version: quote.updatedAt, yes, name });
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    }
    setBusy(false);
  };

  if (quote.status !== "sent")
    return (
      <div className="mt-10 border-t border-strong pt-8">
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <p className="font-display text-3xl">{quote.status === "accepted" ? "You accepted this quote" : "You turned this quote down"}</p>
          <button type="button" className="cursor-pointer text-sm text-label underline underline-offset-4 print:hidden" onClick={() => window.print()}>Print or save as PDF</button>
        </div>
        <p className="mt-2 text-label">{quote.signedBy}, {niceDay(quote.answeredAt!)}. {quote.status === "accepted" ? `${from} can see this and will be in touch.` : ""}{contact ? ` Questions? ${contact}` : ""}</p>
      </div>
    );

  return (
    <form className="mt-10 border-t border-strong pt-8 print:hidden" onSubmit={(e) => { e.preventDefault(); void answer(true); }}>
      <label className="label">Your name<input className="field mt-1.5" maxLength={120} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} /></label>
      <div className="mt-4 flex flex-wrap items-center gap-4">
        <button className="btn btn-accent !px-7 !py-4 !text-base" disabled={busy || preview}>Accept this quote</button>
        <button type="button" className="btn btn-quiet !px-6 !py-4 !text-base" disabled={busy || preview} onClick={() => answer(false)}>No, thanks</button>
        <button type="button" className="ml-auto cursor-pointer text-sm text-label underline underline-offset-4" onClick={() => window.print()}>Print or save as PDF</button>
      </div>
      <p className="mt-4 text-sm text-muted">{preview ? "This is a preview, so the buttons are off." : <>Accepting tells {from} you want to go ahead. You don&rsquo;t pay anything here.</>}{contact && <> Questions? {contact}</>}</p>
      {error && <p className="bad mt-4" role="alert">{error}</p>}
    </form>
  );
}
