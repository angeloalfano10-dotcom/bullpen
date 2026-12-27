// The quote as the client reads it.
import { money, niceDay, total } from "@/lib/money";
import type { Quote } from "@/lib/state";

export function QuoteView({ quote: q, from, to }: { quote: Omit<Quote, "customerId">; from: string; to: string }) {
  return (
    <article>
      <div className="flex justify-between gap-4 text-sm text-label"><p>{from}</p><p>{q.sentAt && niceDay(q.sentAt)}</p></div>
      <h2 className="mt-8 text-4xl leading-[1.02] md:text-6xl">{q.title}</h2>
      <p className="mt-2 text-label">For {to}</p>
      {q.intro && <p className="mt-8 max-w-prose whitespace-pre-wrap text-lg leading-relaxed">{q.intro}</p>}
      <table className="mt-10 w-full border-t border-strong text-left">
        <thead className="sr-only"><tr><th>What you get</th><th>Price</th></tr></thead>
        <tbody>
          {q.lines.map((l) => (
            <tr key={l.id} className="border-b border-line align-top">
              <td className="py-4 pr-6">{l.text}{l.qty > 1 && <span className="block text-sm text-muted">{l.qty} at {money(l.price, q.currency)} each</span>}</td>
              <td className="py-4 text-right tabular-nums">{l.price ? money(l.price * l.qty, q.currency) : "Included"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="font-display mt-6 flex items-baseline justify-between text-4xl md:text-5xl"><span className="text-2xl">Total</span>{money(total(q), q.currency)}</p>
      {q.note && <p className="mt-8 max-w-prose whitespace-pre-wrap text-label">{q.note}</p>}
    </article>
  );
}
