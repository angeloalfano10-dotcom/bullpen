import { cache } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageView } from "@/components/page-view";
import { findPage } from "@/lib/public";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

const loadPage = cache((slug: string) => findPage(slug));

function canonicalUrlFor(slug: string, customDomain?: string): string {
  const baseUrl = (process.env.URL || process.env.DEPLOY_PRIME_URL || "https://bullpen.app").replace(/\/$/, "");
  const cleanDomain = (customDomain ?? "").trim().replace(/^https?:\/\//i, "").replace(/\/.*$/, "");
  if (cleanDomain && /^[a-z0-9.-]+\.[a-z]{2,}$/i.test(cleanDomain)) return `https://${cleanDomain}`;
  return `${baseUrl}/s/${slug}`;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const found = await loadPage(slug);
  if (!found) return {};
  const title = `${found.page.headline} | ${found.business}`;
  const description = found.page.subheadline || found.page.points.filter(Boolean).slice(0, 2).join(" · ");
  const canonical = canonicalUrlFor(slug, found.page.customDomain);
  return {
    title: { absolute: title },
    description,
    alternates: { canonical },
    openGraph: {
      type: "website",
      title,
      description,
      url: canonical,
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

  const { page, business, pro } = found;
  const baseUrl = (process.env.URL || process.env.DEPLOY_PRIME_URL || "https://bullpen.app").replace(/\/$/, "");
  const pageUrl = canonicalUrlFor(slug, page.customDomain);
  const ogImageUrl = `${baseUrl}/s/${slug}/opengraph-image`;
  const packages = (page.packages ?? []).filter((p) => p.name?.trim());
  const faqs = (page.faqs ?? []).filter((f) => f.q?.trim() && f.a?.trim());

  const serviceSchema: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": page.location ? "LocalBusiness" : "ProfessionalService",
    name: business || page.headline,
    description: page.subheadline || page.headline,
    url: pageUrl,
    image: page.heroImageUrl && /^https?:\/\//i.test(page.heroImageUrl) ? page.heroImageUrl : ogImageUrl,
    ...(page.email || page.contact ? { email: page.email || page.contact } : {}),
    ...(page.phone ? { telephone: page.phone } : {}),
    ...(page.location ? { areaServed: page.location } : {}),
    ...(packages.length
      ? {
          hasOfferCatalog: {
            "@type": "OfferCatalog",
            name: `${business} Packages`,
            itemListElement: packages.map((pkg) => ({
              "@type": "Offer",
              name: pkg.name,
              description: pkg.summary || pkg.deliverables?.join(", "),
              ...(pkg.price ? { priceSpecification: { "@type": "PriceSpecification", description: pkg.price } } : {}),
            })),
          },
        }
      : {}),
  };

  const faqSchema = faqs.length
    ? {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: faqs.map((faq) => ({
          "@type": "Question",
          name: faq.q,
          acceptedAnswer: { "@type": "Answer", text: faq.a },
        })),
      }
    : null;

  const jsonLd = JSON.stringify(faqSchema ? [serviceSchema, faqSchema] : serviceSchema).replace(/</g, "\\u003c");

  return (
    <main className="min-h-dvh w-full">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
      <PageView page={page} business={business} slug={slug} showBadge={!pro} />
    </main>
  );
}
