import { cache } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageView } from "@/components/page-view";
import { findPage } from "@/lib/public";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

const loadPage = cache((slug: string) => findPage(slug));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const found = await loadPage(slug);
  if (!found) return {};
  const title = `${found.page.headline} | ${found.business}`;
  const description = found.page.subheadline || found.page.points.filter(Boolean).slice(0, 2).join(" · ");
  return {
    title: { absolute: title },
    description,
    openGraph: {
      type: "website",
      title,
      description,
      url: `/s/${slug}`,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

export default async function PublicPage({ params }: Props) {
  const { slug } = await params;
  const found = await loadPage(slug);
  if (!found) notFound();
  return (
    <main className="mx-auto max-w-5xl">
      <PageView page={found.page} business={found.business} slug={slug} showBadge={!found.pro} />
    </main>
  );
}
