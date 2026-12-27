import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageView } from "@/components/page-view";
import { findPage } from "@/lib/public";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const found = await findPage((await params).slug);
  return found ? { title: `${found.page.headline} | ${found.business}`, description: found.page.subheadline } : {};
}

export default async function PublicPage({ params }: Props) {
  const { slug } = await params;
  const found = await findPage(slug);
  if (!found) notFound();
  return (
    <main className="mx-auto max-w-5xl">
      <PageView page={found.page} business={found.business} slug={slug} />
    </main>
  );
}
