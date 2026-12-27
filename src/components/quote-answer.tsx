"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Check } from "lucide-react";
import type { Quote } from "@/lib/state";
import { niceDay } from "@/lib/money";

const tell = async (body: unknown) => {
  const res = await fetch("/api/public", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
  if (!res?.ok) throw new Error((await res?.json().catch(() => null))?.error || "That didn't work. Please try again.");
};

function safePayUrl(raw?: string): string {
  const s = (raw ?? "").trim();
  if (!s) return "";
  const candidate = /^https?:\/\//i.test(s) ? s : `https://${s}`;
  try {
    const u = new URL(candidate);
    return u.protocol === "https:" || u.protocol === "http:" ? u.href : "";
  } catch {
    return "";
  }
}

export function QuoteAnswer({
  quote,
  from,
  contact,
  paymentLink,
  paidAt,
}: {
  quote: Omit<Quote, "customerId">;
  from: string;
  contact: string;
  paymentLink?: string;
  paidAt?: string;
}) {
  const router = useRouter();
  const [name, setName] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState("");
  const [preview, setPreview] = React.useState(false);

  const payUrl = safePayUrl(paymentLink || quote.paymentLink);
  const paidDate = paidAt || quote.paidAt;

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
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <p className="font-display text-3xl">{quote.status === "accepted" ? "You accepted this quote" : "You turned this quote down"}</p>
            {quote.status === "accepted" && paidDate && (
              <span className="inline-flex items-center gap-1.5 rounded border border-accent/40 bg-accent/10 px-2.5 py-1 text-xs font-medium text-accent">
                <Check className="h-3.5 w-3.5" /> Paid {niceDay(paidDate)}
              </span>
            )}
          </div>
          <button type="button" className="cursor-pointer text-sm text-label underline underline-offset-4 print:hidden" onClick={() => window.print()}>
            Print or save as PDF
          </button>
        </div>

        <p className="mt-2 text-label">
          {quote.signedBy}, {niceDay(quote.answeredAt!)}.{" "}
          {quote.status === "accepted"
            ? paidDate
              ? `Payment recorded — ${from} has everything needed to get started.`
              : payUrl
                ? `${from} can see this. Use the link below to pay or lock in your deposit.`
                : `${from} can see this and will be in touch.`
            : ""}
          {contact ? ` Questions? ${contact}` : ""}
        </p>

        {quote.status === "accepted" && !paidDate && payUrl && (
          <div className="mt-6 flex flex-wrap items-center gap-4 print:hidden">
            <a
              href={payUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-accent !px-7 !py-4 !text-base"
            >
              Pay now / Pay deposit <ArrowUpRight className="h-4 w-4" />
            </a>
          </div>
        )}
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
      <p className="mt-4 text-sm text-muted">
        {preview
          ? "This is a preview, so the buttons are off."
          : payUrl
            ? <>Accepting tells {from} you want to go ahead, and unlocks the payment link right here.</>
            : <>Accepting tells {from} you want to go ahead. You don&rsquo;t pay anything here.</>}
        {contact && <> Questions? {contact}</>}
      </p>
      {error && <p className="bad mt-4" role="alert">{error}</p>}
    </form>
  );
}
