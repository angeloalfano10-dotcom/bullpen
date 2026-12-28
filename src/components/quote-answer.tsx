"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Check, MessageSquare } from "lucide-react";
import type { Quote } from "@/lib/state";
import { niceDay } from "@/lib/money";

const tell = async (body: unknown) => {
  const res = await fetch("/api/public", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
  if (!res?.ok) throw new Error((await res?.json().catch(() => null))?.error || "That didn't work. Please try again.");
};

function buildPayUrl(raw: string | undefined, quoteId: string): string {
  const s = (raw ?? "").trim();
  if (!s) return "";
  const candidate = /^https?:\/\//i.test(s) ? s : `https://${s}`;
  try {
    const u = new URL(candidate);
    if (u.protocol !== "https:" && u.protocol !== "http:") return "";
    if (u.hostname.toLowerCase() === "buy.stripe.com" && !u.searchParams.has("client_reference_id")) {
      u.searchParams.set("client_reference_id", quoteId);
    }
    return u.href;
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
  expired = false,
  questions,
}: {
  quote: Omit<Quote, "customerId">;
  from: string;
  contact: string;
  paymentLink?: string;
  paidAt?: string;
  expired?: boolean;
  questions?: { text: string; at: string }[];
}) {
  const router = useRouter();
  const [name, setName] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState("");
  const [preview, setPreview] = React.useState(false);
  const [asking, setAsking] = React.useState(false);
  const [question, setQuestion] = React.useState("");
  const [questionSent, setQuestionSent] = React.useState(false);

  const payUrl = buildPayUrl(paymentLink || quote.paymentLink, quote.id);
  const paidDate = paidAt || quote.paidAt;
  const askedList = questions ?? quote.questions ?? [];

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

  const sendQuestion = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!question.trim()) return setError("Write your question or requested change first.");
    setBusy(true);
    setError("");
    try {
      await tell({ type: "question", id: quote.id, text: question.trim() });
      setQuestion("");
      setQuestionSent(true);
      setAsking(false);
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    }
    setBusy(false);
  };

  if (quote.status !== "sent")
    return (
      <div className="mt-10 border-t border-strong pt-8 print:border-neutral-300 print:text-black">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <p className="font-display text-3xl print:text-black">{quote.status === "accepted" ? "You accepted this quote" : "You turned this quote down"}</p>
            {quote.status === "accepted" && paidDate && (
              <span className="inline-flex items-center gap-1.5 rounded border border-accent/40 bg-accent/10 px-2.5 py-1 text-xs font-medium text-accent print:border-neutral-400 print:bg-transparent print:text-black">
                <Check className="h-3.5 w-3.5" /> Paid {niceDay(paidDate)}
              </span>
            )}
          </div>
          <button type="button" className="cursor-pointer text-sm text-label underline underline-offset-4 print:hidden" onClick={() => window.print()}>
            Print or save as PDF
          </button>
        </div>

        <p className="mt-2 text-label print:text-neutral-700">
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
    <div className="mt-10 border-t border-strong pt-8 print:hidden">
      {expired ? (
        <div>
          <p className="font-display text-2xl">This quote has expired.</p>
          <p className="mt-2 text-sm text-label">
            Pricing held until {niceDay(quote.validUntil!)}. Send a quick note to {from} and they can issue an updated version.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              className="btn btn-accent !px-6 !py-3.5 !text-base"
              disabled={busy || preview}
              onClick={() => {
                setAsking(true);
                setError("");
                if (!question) setQuestion("Could you send an updated quote with current availability and pricing?");
              }}
            >
              <MessageSquare className="h-4 w-4" /> Request an updated quote
            </button>
            <button type="button" className="ml-auto cursor-pointer text-sm text-label underline underline-offset-4" onClick={() => window.print()}>
              Print or save as PDF
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={(e) => { e.preventDefault(); void answer(true); }}>
          <label className="label">Your name<input className="field mt-1.5" maxLength={120} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} /></label>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button className="btn btn-accent !px-7 !py-4 !text-base" disabled={busy || preview}>Accept this quote</button>
            <button type="button" className="btn btn-quiet !px-5 !py-4 !text-base" disabled={busy || preview} onClick={() => { setAsking(!asking); setError(""); }}>
              <MessageSquare className="h-4 w-4" /> Ask a question
            </button>
            <button type="button" className="btn btn-quiet !px-5 !py-4 !text-base" disabled={busy || preview} onClick={() => answer(false)}>No, thanks</button>
            <button type="button" className="ml-auto cursor-pointer text-sm text-label underline underline-offset-4" onClick={() => window.print()}>Print or save as PDF</button>
          </div>
        </form>
      )}

      {asking && (
        <form onSubmit={sendQuestion} className="card mt-5 p-5">
          <label className="label">{expired ? "Message to request an updated quote" : "Ask a question or request a change"}
            <textarea
              autoFocus
              required
              minLength={2}
              maxLength={1000}
              rows={3}
              className="field mt-2"
              placeholder="e.g. Can we split this into two milestones, or start next Tuesday?"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
            />
          </label>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <button className="btn btn-accent" disabled={busy || preview || !question.trim()}>Send to {from}</button>
            <button type="button" className="btn btn-quiet" onClick={() => setAsking(false)}>Cancel</button>
          </div>
        </form>
      )}

      {questionSent && (
        <p className="mt-4 text-sm text-accent" role="status">
          Your note was sent to {from}. They&rsquo;ll follow up or update this quote shortly.
        </p>
      )}

      {askedList.length > 0 && (
        <div className="mt-6 border-t border-line pt-4">
          <p className="text-xs font-medium uppercase tracking-wider text-muted">Questions sent to {from}</p>
          <ul className="mt-2.5 space-y-2 text-sm">
            {askedList.map((q, i) => (
              <li key={`${q.at}-${i}`} className="flex justify-between gap-4 border-b border-line pb-2 last:border-b-0">
                <span className="text-label">{q.text}</span>
                <span className="shrink-0 text-xs text-muted">{niceDay(q.at)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {!expired && (
        <p className="mt-4 text-sm text-muted">
          {preview
            ? "This is a preview, so the buttons are off."
            : payUrl
              ? <>Accepting tells {from} you want to go ahead, and unlocks the payment link right here.</>
              : <>Accepting tells {from} you want to go ahead. You don&rsquo;t pay anything here.</>}
          {contact && <> Questions? {contact}</>}
        </p>
      )}
      {error && <p className="bad mt-4" role="alert">{error}</p>}
    </div>
  );
}
