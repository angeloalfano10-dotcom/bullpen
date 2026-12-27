"use client";

// The page visitors see. With a slug it sends enquiries; without one it is the editor's preview.
import * as React from "react";
import type { Page } from "@/lib/state";

const post = (body: unknown) => fetch("/api/public", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), keepalive: true }).catch(() => null);

export function PageView({ page, business, slug }: { page: Page; business: string; slug?: string }) {
  const [form, setForm] = React.useState({ name: "", email: "", phone: "", message: "", company: "" });
  const [status, setStatus] = React.useState<"idle" | "busy" | "done">("idle");
  const [error, setError] = React.useState("");
  const contact = page.contact.trim();
  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [key]: e.target.value });

  // One visit per browser session.
  React.useEffect(() => {
    if (!slug || sessionStorage.getItem(`seen-${slug}`)) return;
    sessionStorage.setItem(`seen-${slug}`, "1");
    void post({ type: "visit", slug });
  }, [slug]);

  const send = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!slug) return;
    setStatus("busy");
    setError("");
    const res = await post({ type: "enquiry", slug, ...form });
    if (res?.ok) return setStatus("done");
    setError((await res?.json().catch(() => null))?.error || "That didn't work. Try again.");
    setStatus("idle");
  };

  return (
    <div className="@container">
      <div className="px-6 py-10 @2xl:px-12 @2xl:py-20">
        <p className="font-medium">{business}</p>
        <h2 className="mt-8 text-4xl leading-[0.98] @2xl:mt-14 @2xl:text-7xl">{page.headline}</h2>
        <p className="mt-5 max-w-xl text-lg text-label">{page.subheadline}</p>
        <div className="mt-10 grid gap-10 @2xl:mt-16 @2xl:grid-cols-2">
          <div>
            <ul className="border-t border-strong">{page.points.filter(Boolean).map((point, i) => <li key={i} className="border-b border-line py-4">{point}</li>)}</ul>
            {page.price && <p className="font-display mt-6 text-4xl">{page.price}</p>}
          </div>
          <div className="card self-start p-6">
            {status === "done" ? (
              <p className="font-display text-3xl">Thanks, {form.name.split(" ")[0]}. Your message is with {business}.</p>
            ) : (
              <form onSubmit={send} className="space-y-3">
                <input required={Boolean(slug)} maxLength={120} autoComplete="name" aria-label="Your name" placeholder="Your name" className="field" value={form.name} onChange={set("name")} />
                <input required={Boolean(slug)} type="email" maxLength={200} autoComplete="email" aria-label="Your email" placeholder="Your email" className="field" value={form.email} onChange={set("email")} />
                <input type="tel" maxLength={40} autoComplete="tel" aria-label="Phone (optional)" placeholder="Phone (optional)" className="field" value={form.phone} onChange={set("phone")} />
                <textarea rows={3} maxLength={2000} aria-label="What do you need?" placeholder="What do you need?" className="field" value={form.message} onChange={set("message")} />
                <input tabIndex={-1} autoComplete="off" aria-hidden className="hidden" value={form.company} onChange={set("company")} />
                <button className="btn w-full !py-3.5" disabled={status === "busy"}>{page.button || "Get in touch"}</button>
              </form>
            )}
            {error && <p className="bad mt-3" role="alert">{error}</p>}
            {contact && <p className="mt-4 text-sm text-muted">Or write to {contact}</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
