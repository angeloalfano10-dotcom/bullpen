import { ImageResponse } from "next/og";
import { findPage } from "@/lib/public";
import type { PageTheme } from "@/lib/state";

export const dynamic = "force-dynamic";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const OG_PALETTES: Record<PageTheme, { bg: string; surface: string; ink: string; body: string; muted: string; line: string; accent: string }> = {
  "editorial-dark": { bg: "#0c0c0b", surface: "#151412", ink: "#f5f2eb", body: "#cbc6bc", muted: "#918c82", line: "rgba(245,242,235,0.16)", accent: "#93a7ff" },
  "editorial-light": { bg: "#faf8f4", surface: "#ffffff", ink: "#141311", body: "#3f3c36", muted: "#706c63", line: "rgba(20,19,17,0.14)", accent: "#2b41d8" },
  "warm-studio": { bg: "#f6f1e9", surface: "#fffdf9", ink: "#1f1914", body: "#4c4137", muted: "#7c6e62", line: "rgba(31,25,20,0.14)", accent: "#c2592b" },
  "crisp-minimal": { bg: "#ffffff", surface: "#f8fafc", ink: "#0f172a", body: "#334155", muted: "#64748b", line: "rgba(15,23,42,0.12)", accent: "#2563eb" },
  "bold-slate": { bg: "#0b1120", surface: "#111827", ink: "#f8fafc", body: "#cbd5e1", muted: "#94a3b8", line: "rgba(248,250,252,0.14)", accent: "#10b981" },
};

export default async function SiteOpenGraphImage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const found = await findPage(slug).catch(() => null);

  const page = found?.page;
  const business = (found?.business || page?.headline || "Business Website").slice(0, 60);
  const headline = (page?.headline || business).slice(0, 110);
  const subheadline = (page?.subheadline || page?.points?.filter(Boolean)[0] || "").slice(0, 150);
  const badge = (page?.badge || page?.location || "").slice(0, 56);
  const price = (page?.price || page?.packages?.[0]?.price || "").slice(0, 48);
  const base = OG_PALETTES[page?.theme ?? "editorial-dark"] ?? OG_PALETTES["editorial-dark"];
  const accent = page?.accent && /^#[0-9a-fA-F]{6}$/.test(page.accent.trim()) ? page.accent.trim() : base.accent;
  const font = page?.theme === "crisp-minimal" || page?.theme === "bold-slate" ? "sans-serif" : "Georgia, serif";

  const siteHost = (() => {
    const custom = page?.customDomain?.trim();
    if (custom) return custom.replace(/^https?:\/\//i, "").replace(/\/.*$/, "");
    try {
      return `${new URL(process.env.URL || process.env.DEPLOY_PRIME_URL || "https://bullpen.app").host}/s/${slug}`;
    } catch {
      return `/s/${slug}`;
    }
  })();

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "60px 72px",
          backgroundColor: base.bg,
          color: base.ink,
          fontFamily: font,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 24 }}>
          <div style={{ display: "flex", fontSize: 34, letterSpacing: "-0.02em" }}>{business}</div>
          {badge ? (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                fontFamily: "sans-serif",
                fontSize: 19,
                color: base.body,
                border: `1px solid ${base.line}`,
                backgroundColor: base.surface,
                borderRadius: 999,
                padding: "8px 20px",
              }}
            >
              <span style={{ width: 9, height: 9, borderRadius: 999, backgroundColor: accent, display: "flex" }} />
              <span style={{ display: "flex" }}>{badge}</span>
            </div>
          ) : null}
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 20, maxWidth: 1020 }}>
          <div style={{ display: "flex", fontSize: headline.length > 54 ? 62 : 76, lineHeight: 0.98, letterSpacing: "-0.03em" }}>
            {headline}
          </div>
          {subheadline ? (
            <div style={{ display: "flex", fontFamily: "sans-serif", fontSize: 26, lineHeight: 1.38, color: base.body, maxWidth: 920 }}>
              {subheadline}
            </div>
          ) : null}
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: `1px solid ${base.line}`,
            paddingTop: 22,
            fontFamily: "sans-serif",
            fontSize: 22,
          }}
        >
          <span style={{ display: "flex", color: accent, fontWeight: 600 }}>{price || page?.button || "Enquire online"}</span>
          <span style={{ display: "flex", color: base.muted }}>{page?.location || siteHost}</span>
        </div>
      </div>
    ),
    { ...size },
  );
}
