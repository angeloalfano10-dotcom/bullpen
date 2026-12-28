import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = (process.env.URL || process.env.DEPLOY_PRIME_URL || "https://bullpen.app").replace(/\/$/, "");
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/app/", "/api/", "/q/"],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
