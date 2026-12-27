import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Backdrop } from "@/components/backdrop";
import { QuoteAnswer } from "@/components/quote-answer";
import { QuoteView } from "@/components/quote-view";
import { findQuote } from "@/lib/public";

export const dynamic = "force-dynamic";
// Private links: keep them out of search engines and out of other sites' logs.
export const metadata: Metadata = { title: "Your quote", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function QuotePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const found = /^[0-9a-f-]{36}$/.test(id) ? await findQuote(id) : null;
  if (!found) notFound();
  const { quote, from, to, contact, paymentLink, paidAt } = found;
  return (
    <>
      <div className="print:hidden"><Backdrop vivid={0.7} /></div>
      <main className="mx-auto max-w-3xl px-4 py-8 md:py-16">
        <div className="rounded-lg border border-line bg-night p-6 shadow-[0_40px_100px_-30px_rgb(0_0_0/0.5)] md:p-14 print:border-0 print:shadow-none">
          <QuoteView quote={quote} from={from} to={to} />
          <QuoteAnswer quote={quote} from={from} contact={contact} paymentLink={paymentLink} paidAt={paidAt} />
        </div>
      </main>
    </>
  );
}
