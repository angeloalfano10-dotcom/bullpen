import { ImageResponse } from "next/og";
import { getAuditSnapshot } from "@/lib/site-check";

export const dynamic = "force-dynamic";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function AuditOpenGraphImage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const audit = await getAuditSnapshot(id).catch(() => null);

  const host = (audit?.host || "Website Audit").slice(0, 48);
  const scoreText = String(audit?.score ?? 0);
  const wrong = audit ? audit.findings.filter((f) => !f.ok) : [];
  const summaryText = wrong.length
    ? `${wrong.length} concrete ${wrong.length === 1 ? "fix" : "fixes"} holding conversions back`
    : "Passed all measured conversion basics";
  const topFixes = wrong.slice(0, 3).map((f) => `— ${f.title.slice(0, 56)}`);

  const appHost = (() => {
    try {
      return new URL(process.env.URL || process.env.DEPLOY_PRIME_URL || "https://bullpen.app").host;
    } catch {
      return "bullpen.app";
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
          padding: "56px 72px",
          backgroundColor: "#0f0e0d",
          backgroundImage:
            "radial-gradient(circle at 85% 95%, rgba(63, 86, 232, 0.36), transparent 55%), radial-gradient(circle at 12% 10%, rgba(247, 245, 242, 0.08), transparent 45%)",
          color: "#f7f5f2",
          fontFamily: "Georgia, serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", fontSize: 34, letterSpacing: "-0.02em" }}>Bullpen</div>
          <div
            style={{
              display: "flex",
              fontFamily: "sans-serif",
              fontSize: 19,
              color: "#93a7ff",
              border: "1px solid rgba(247, 245, 242, 0.2)",
              borderRadius: 999,
              padding: "8px 20px",
            }}
          >
            Live Conversion Audit
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 48 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <div style={{ display: "flex", fontFamily: "sans-serif", fontSize: 28, color: "#d3d1cf" }}>{host}</div>
            <div style={{ display: "flex", alignItems: "baseline", gap: 16 }}>
              <div style={{ display: "flex", fontSize: 176, lineHeight: 0.9, letterSpacing: "-0.04em" }}>{scoreText}</div>
              <div style={{ display: "flex", fontFamily: "sans-serif", fontSize: 38, color: "#aaa69f" }}>/100</div>
            </div>
            <div style={{ display: "flex", fontFamily: "sans-serif", fontSize: 22, color: "#aaa69f" }}>
              {summaryText}
            </div>
          </div>

          {topFixes.length > 0 ? (
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 14,
                width: 460,
                border: "1px solid rgba(247, 245, 242, 0.16)",
                borderRadius: 16,
                backgroundColor: "rgba(24, 23, 21, 0.9)",
                padding: "26px 28px",
                fontFamily: "sans-serif",
              }}
            >
              <div style={{ display: "flex", fontSize: 16, textTransform: "uppercase", letterSpacing: "0.1em", color: "#93a7ff" }}>
                Top issues found
              </div>
              {topFixes.map((fix, i) => (
                <div
                  key={i}
                  style={{
                    display: "flex",
                    fontSize: 20,
                    lineHeight: 1.3,
                    color: "#f7f5f2",
                    borderTop: "1px solid rgba(247, 245, 242, 0.12)",
                    paddingTop: 12,
                  }}
                >
                  {fix}
                </div>
              ))}
            </div>
          ) : null}
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: "1px solid rgba(247, 245, 242, 0.14)",
            paddingTop: 20,
            fontFamily: "sans-serif",
            fontSize: 20,
            color: "#aaa69f",
          }}
        >
          <span style={{ display: "flex" }}>{`Check your own business free at ${appHost}`}</span>
          <span style={{ display: "flex", color: "#f7f5f2" }}>Start or scale with AI</span>
        </div>
      </div>
    ),
    { ...size },
  );
}
