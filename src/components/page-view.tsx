"use client";

// The page visitors see. With a slug it collects emails; without one it is the editor's preview.
import * as React from "react";
import type { Page } from "@/lib/state";

export function PageView({ page, slug }: { page: Page; slug?: string }) {
  const [email, setEmail] = React.useState("");
  const [trap, setTrap] = React.useState("");
  const [status, setStatus] = React.useState<"idle" | "busy" | "done">("idle");
  const [error, setError] = React.useState("");
  const contact = page.contact.trim();

  const join = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!slug) return;
    setStatus("busy");
    setError("");
    const res = await fetch("/api/waitlist", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ slug, email, company: trap }) }).catch(() => null);
    if (res?.ok) return setStatus("done");
    setError((await res?.json().catch(() => null))?.error || "That didn't work. Try again.");
    setStatus("idle");
  };

  return (
    <div className="px-6 py-14 text-center">
      <h2 className="text-4xl leading-tight md:text-5xl">{page.headline}</h2>
      <p className="mx-auto mt-3 max-w-md text-muted">{page.subheadline}</p>
      <ul className="mx-auto mt-8 max-w-sm divide-y divide-line border-y border-line text-left">
        {page.points.filter(Boolean).map((point, i) => <li key={i} className="py-3">{point}</li>)}
      </ul>
      {page.price && <p className="font-display mt-8 text-4xl">{page.price}</p>}
      {status === "done" ? (
        <p className="mt-8 text-lg">You&rsquo;re on the list.</p>
      ) : (
        <form onSubmit={join} className="mx-auto mt-8 flex max-w-sm flex-wrap gap-2">
          <input type="email" required={Boolean(slug)} aria-label="Your email" placeholder="you@example.com" className="field min-w-0 flex-1" value={email} onChange={(e) => setEmail(e.target.value)} />
          <input tabIndex={-1} autoComplete="off" aria-hidden className="hidden" value={trap} onChange={(e) => setTrap(e.target.value)} />
          <button className="btn" disabled={status === "busy"}>{page.button || "Get a free sample"}</button>
        </form>
      )}
      {error && <p className="bad mx-auto mt-3 max-w-sm">{error}</p>}
      {contact && <p className="mt-4 text-sm text-muted">Questions? {contact}</p>}
    </div>
  );
}
