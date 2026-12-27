import Link from "next/link";

export function Legal({ title, sections }: { title: string; sections: [string, string][] }) {
  return (
    <main className="mx-auto max-w-2xl px-5 py-10">
      <Link href="/" className="font-display text-3xl">Bullpen</Link>
      <h1 className="mt-10 text-5xl">{title}</h1>
      <p className="mt-2 text-sm text-muted">Last updated 27 December 2026.</p>
      {sections.map(([heading, body]) => (
        <section key={heading} className="mt-8">
          <h2 className="text-2xl">{heading}</h2>
          <p className="mt-2 leading-relaxed text-muted">{body}</p>
        </section>
      ))}
    </main>
  );
}
