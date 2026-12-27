import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageView } from "@/components/page-view";
import { findPage } from "@/lib/public";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = await findPage((await params).slug);
  return page ? { title: page.headline, description: page.subheadline } : {};
}

export default async function PublicPage({ params }: Props) {
  const { slug } = await params;
  const page = await findPage(slug);
  if (!page) notFound();
  return (
    <main className="mx-auto max-w-2xl py-8 md:py-16">
      <PageView page={page} slug={slug} />
    </main>
  );
}
