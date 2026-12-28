import { cache } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Check, Minus } from "lucide-react";
import { Backdrop } from "@/components/backdrop";
import { ThemeToggle } from "@/components/theme";
import { getAuditSnapshot } from "@/lib/site-check";
import { AuditShareBar } from "./share-bar";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

const loadAudit = cache((id: string) => getAuditSnapshot(id));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const audit = await loadAudit(id);
  if (!audit) return { title: "Website audit" };
  const wrong = audit.findings.filter((f) => !f.ok).length;
  const title = `${audit.host} scored ${audit.score}/100`;
  const description = wrong
    ? `${audit.host} scored ${audit.score}/100 with ${wrong} concrete conversion and speed ${wrong === 1 ? "fix" : "fixes"} found.`
    : `${audit.host} scored ${audit.score}/100 on Bullpen's live website conversion audit.`;
  return {
    title,
    description,
    openGraph: {
      type: "website",
      title: `${title} · Bullpen`,
      description,
      url: `/audit/${id}`,
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} · Bullpen`,
      description,
    },
  };
}

export default async function AuditPage({ params }: Props) {
  const { id } = await params;
  const audit = await loadAudit(id);
  if (!audit) notFound();

  const wrong = audit.findings.filter((f) => !f.ok);
  const right = audit.findings.filter((f) => f.ok);
  const fixHref = `/signup?mode=scale&site=${encodeURIComponent(audit.url)}`;

  return (
    <>
      <Backdrop vivid={0.8} />
      <div className="min-h-dvh">
        <header className="mx-auto flex max-w-[88rem] items-center justify-between gap-2 px-5 py-6 md:px-10">
          <Link href="/" className="font-display text-3xl">Bullpen</Link>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link className="btn btn-quiet !px-3 sm:!px-[1.15rem]" href="/">Audit another site</Link>
            <Link className="btn btn-accent !px-3.5 sm:!px-[1.15rem]" href={fixHref}>Fix with Bullpen</Link>
          </div>
        </header>

        <main className="mx-auto grid max-w-[88rem] grid-cols-1 gap-10 px-5 pb-24 pt-6 md:grid-cols-[1fr_1.15fr] md:gap-16 md:px-10 md:pt-10">
          <div className="md:sticky md:top-10 md:self-start">
            <p className="text-sm text-label">Website conversion audit</p>
            <h1 className="mt-2 break-words text-3xl md:text-5xl">{audit.host}</h1>
            <p className="font-display mt-3 text-[clamp(7.5rem,18vw,15rem)] leading-none tabular-nums">{audit.score}</p>
            <p className="mt-3 text-lg text-label">out of 100, from {audit.findings.length} live checks on this page.</p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link href={fixHref} className="btn btn-accent !px-7 !py-4 !text-base">
                Fix these with Bullpen <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href="/" className="btn btn-quiet !py-3.5">Check your own site</Link>
            </div>
            <AuditShareBar host={audit.host} score={audit.score} wrongCount={wrong.length} auditId={id} />
          </div>

          <div className="card p-5 md:p-8">
            <h2 className="text-3xl">{wrong.length ? `${wrong.length} ${wrong.length === 1 ? "thing" : "things"} to fix` : "Nothing broken here"}</h2>
            {!wrong.length && <p className="mt-2 text-muted">The technical basics are solid. Next step is sharpening offer, pricing, and follow-up.</p>}
            <ul className="mt-4">
              {wrong.map((f) => (
                <li key={f.id} className="flex gap-4 border-t border-line py-4">
                  <Minus className="mt-1 h-4 w-4 shrink-0" aria-label="To fix" />
                  <div>
                    <p className="font-medium">{f.title}</p>
                    <p className="mt-0.5 text-sm text-muted">{f.why}</p>
                  </div>
                </li>
              ))}
            </ul>
            {right.length > 0 && (
              <div className="border-t border-line pt-4">
                <p className="text-sm text-muted">Already right</p>
                <ul className="mt-2 grid gap-x-6 gap-y-1.5 text-sm sm:grid-cols-2">
                  {right.map((f) => (
                    <li key={f.id} className="flex gap-2">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden />
                      <span className="min-w-0 break-words">{f.title}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {audit.partial && (
              <p className="mt-4 text-sm text-muted">This page builds itself inside the browser, so some copy checks were left out.</p>
            )}
          </div>
        </main>
      </div>
    </>
  );
}
