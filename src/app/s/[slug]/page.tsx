import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageView } from "@/components/page-view";
import { runWithData } from "@/lib/data";
import { getState } from "@/lib/store";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

async function find(slug: string) {
  const page = await runWithData("", async () => getState().page);
  return page?.published && page.slug === slug ? page : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = await find((await params).slug);
  return page ? { title: page.headline, description: page.subheadline } : {};
}

export default async function PublicPage({ params }: Props) {
  const page = await find((await params).slug);
  if (!page) notFound();
  return (
    <main className="mx-auto max-w-2xl py-8 md:py-16">
      <PageView page={page} />
    </main>
  );
}
