import type { Page } from "@/lib/state";

/** The page visitors see. Also used for the editor's preview. */
export function PageView({ page }: { page: Page }) {
  const contact = page.contact.trim();
  const href = contact.includes("@") ? `mailto:${contact}` : `tel:${contact.replace(/[^\d+]/g, "")}`;
  return (
    <div className="bg-[radial-gradient(50%_60%_at_50%_0%,rgba(226,185,111,0.18),transparent)] px-6 py-14 text-center">
      <h2 className="title text-4xl leading-tight md:text-5xl">{page.headline}</h2>
      <p className="mx-auto mt-3 max-w-md text-muted">{page.subheadline}</p>
      <ul className="mx-auto mt-8 max-w-sm divide-y divide-line border-y border-line text-left">
        {page.points.filter(Boolean).map((point, i) => <li key={i} className="py-3">{point}</li>)}
      </ul>
      {page.price && <p className="font-display mt-8 text-4xl text-gold">{page.price}</p>}
      <a className="btn mt-6" href={contact ? href : undefined}>{page.button || "Get in touch"}</a>
      {contact && <p className="mt-3 text-sm text-muted">{contact}</p>}
    </div>
  );
}
