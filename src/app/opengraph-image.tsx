import { ImageResponse } from "next/og";

export const alt = "Bullpen — Start or scale your business with AI";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 76px",
          backgroundColor: "#0f0e0d",
          backgroundImage:
            "radial-gradient(circle at 80% 100%, rgba(63, 86, 232, 0.42), transparent 55%), radial-gradient(circle at 10% 10%, rgba(247, 245, 242, 0.08), transparent 45%)",
          color: "#f7f5f2",
          fontFamily: "Georgia, serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ fontSize: 38, letterSpacing: "-0.02em" }}>Bullpen</div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              fontFamily: "sans-serif",
              fontSize: 20,
              color: "#93a7ff",
              border: "1px solid rgba(247, 245, 242, 0.22)",
              borderRadius: 999,
              padding: "8px 20px",
            }}
          >
            Start a business · Scale a business
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 24, maxWidth: 980 }}>
          <div style={{ fontSize: 82, lineHeight: 0.96, letterSpacing: "-0.035em" }}>
            Start from zero, or make your business 10x better.
          </div>
          <div style={{ fontFamily: "sans-serif", fontSize: 28, lineHeight: 1.35, color: "#d3d1cf", maxWidth: 880 }}>
            AI strategy, verified leads, a live offer page, outreach, and online quotes — finished work, not advice.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: "1px solid rgba(247, 245, 242, 0.16)",
            paddingTop: 24,
            fontFamily: "sans-serif",
            fontSize: 21,
            color: "#aaa69f",
          }}
        >
          <span>Free site audit or business blueprint — no account needed</span>
          <span style={{ color: "#f7f5f2" }}>4 AI specialists · 1 workspace</span>
        </div>
      </div>
    ),
    { ...size },
  );
}
