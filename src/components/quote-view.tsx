// The quote as the client reads it.
import { money, niceDay, total } from "@/lib/money";
import type { Quote } from "@/lib/state";

export function QuoteView({ quote: q, from, to, today }: { quote: Omit<Quote, "customerId">; from: string; to: string; today?: string }) {
  const expired = Boolean(today && q.validUntil && q.status === "sent" && q.validUntil < today);

  return (
    <article className="print:text-black">
      <div className="flex flex-wrap justify-between gap-4 text-sm text-label print:text-neutral-600">
        <p>{from}</p>
        <div className="flex flex-wrap items-center gap-3">
          {q.sentAt && <p>{niceDay(q.sentAt)}</p>}
          {q.validUntil && (
            <span className={`rounded border px-2 py-0.5 text-xs ${expired ? "border-strong text-ink" : "border-line text-muted"} print:border-neutral-300 print:text-neutral-700`}>
              {expired ? `Expired ${niceDay(q.validUntil)}` : `Valid until ${niceDay(q.validUntil)}`}
            </span>
          )}
        </div>
      </div>
      <h2 className="mt-8 text-4xl leading-[1.02] md:text-6xl print:text-black">{q.title}</h2>
      <p className="mt-2 text-label print:text-neutral-700">For {to}</p>
      {q.intro && <p className="mt-8 max-w-prose whitespace-pre-wrap text-lg leading-relaxed print:text-neutral-900">{q.intro}</p>}
      <table className="mt-10 w-full border-t border-strong text-left print:border-neutral-400">
        <thead className="sr-only"><tr><th>What you get</th><th>Price</th></tr></thead>
        <tbody>
          {q.lines.map((l) => (
            <tr key={l.id} className="border-b border-line align-top print:border-neutral-300">
              <td className="py-4 pr-6">
                {l.text}
                {l.qty > 1 && <span className="block text-sm text-muted print:text-neutral-600">{l.qty} at {money(l.price, q.currency)} each</span>}
              </td>
              <td className="py-4 text-right tabular-nums">{l.price ? money(l.price * l.qty, q.currency) : "Included"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="font-display mt-6 flex items-baseline justify-between text-4xl md:text-5xl print:text-black">
        <span className="text-2xl">Total</span>
        {money(total(q), q.currency)}
      </p>
      {q.note && <p className="mt-8 max-w-prose whitespace-pre-wrap text-label print:text-neutral-700">{q.note}</p>}
    </article>
  );
}
