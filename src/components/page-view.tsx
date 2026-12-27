import type { Page } from "@/lib/state";

/** The page visitors see. Also used for the editor's preview. */
export function PageView({ page }: { page: Page }) {
  const contact = page.contact.trim();
  const href = contact.includes("@") ? `mailto:${contact}` : `tel:${contact.replace(/[^\d+]/g, "")}`;
  return (
    <div className="bg-white px-6 py-12 text-center">
      <h2 className="text-4xl leading-tight">{page.headline}</h2>
      <p className="mx-auto mt-3 max-w-md text-muted">{page.subheadline}</p>
      <ul className="mx-auto mt-8 max-w-sm divide-y divide-line border-y border-line text-left">
        {page.points.filter(Boolean).map((point, i) => <li key={i} className="py-3">{point}</li>)}
      </ul>
      {page.price && <p className="font-display mt-6 text-3xl">{page.price}</p>}
      <a className="btn mt-6" href={contact ? href : undefined}>{page.button || "Get in touch"}</a>
      {contact && <p className="mt-3 text-sm text-muted">{contact}</p>}
    </div>
  );
}
