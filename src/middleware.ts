import { NextRequest, NextResponse } from "next/server";

const APP_HOST_SUFFIXES = [".netlify.app", ".netlify.live"];

function isAppHost(host: string): boolean {
  const bare = host.toLowerCase().replace(/:\d+$/, "");
  if (!bare || bare === "localhost" || bare === "127.0.0.1" || bare === "[::1]") return true;
  if (APP_HOST_SUFFIXES.some((s) => bare.endsWith(s))) return true;
  const envUrl = process.env.URL?.trim();
  if (envUrl) {
    try {
      const envHost = new URL(envUrl).hostname.toLowerCase().replace(/^www\./, "");
      if (bare.replace(/^www\./, "") === envHost) return true;
    } catch {}
  }
  return false;
}

// 1. CSRF / origin hardening on state-changing /api/* routes (exempting webhooks & RFC 8058 one-click unsubscribe).
// 2. Pro custom-domain host routing for non-app hostnames -> /s/[slug].
export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (pathname.startsWith("/api/")) {
    if (pathname.startsWith("/api/webhooks/") || pathname === "/api/unsubscribe") {
      return NextResponse.next();
    }
    if (req.method !== "GET" && req.method !== "HEAD") {
      const reqHost = req.headers.get("host")?.toLowerCase() ?? "";
      const origin = req.headers.get("origin");
      if (origin) {
        let originHost = "";
        try {
          originHost = new URL(origin).host.toLowerCase();
        } catch {}
        if (!originHost || originHost !== reqHost) {
          return NextResponse.json({ error: "Cross-site request refused." }, { status: 403 });
        }
      } else {
        const secFetchSite = req.headers.get("sec-fetch-site")?.toLowerCase();
        const referer = req.headers.get("referer");
        if (secFetchSite && secFetchSite !== "same-origin" && secFetchSite !== "none") {
          return NextResponse.json({ error: "Cross-site request refused." }, { status: 403 });
        }
        if (referer) {
          let refHost = "";
          try {
            refHost = new URL(referer).host.toLowerCase();
          } catch {}
          if (refHost && refHost !== reqHost) {
            return NextResponse.json({ error: "Cross-site request refused." }, { status: 403 });
          }
        }
      }
    }
    return NextResponse.next();
  }

  // Custom-domain routing for Pro hosted websites (only on root or non-internal paths).
  const host = req.headers.get("host") ?? "";
  if (
    host &&
    !isAppHost(host) &&
    !pathname.startsWith("/_next") &&
    !pathname.startsWith("/s/") &&
    !pathname.startsWith("/q/") &&
    !pathname.startsWith("/app") &&
    !pathname.includes(".")
  ) {
    const bare = host.toLowerCase().replace(/:\d+$/, "").replace(/^www\./, "");
    try {
      const origin = process.env.URL?.trim() || req.nextUrl.origin;
      const res = await fetch(`${origin.replace(/\/$/, "")}/api/public?domain=${encodeURIComponent(bare)}`, {
        cache: "no-store",
        signal: AbortSignal.timeout(2_500),
      });
      if (res.ok) {
        const data = (await res.json()) as { slug?: string };
        if (data.slug && /^[a-z0-9-]{1,60}$/.test(data.slug)) {
          const rewritten = req.nextUrl.clone();
          rewritten.pathname = `/s/${data.slug}`;
          return NextResponse.rewrite(rewritten);
        }
      }
    } catch {}
  }

  return NextResponse.next();
}

export const config = { matcher: ["/api/:path*", "/((?!_next/static|_next/image|favicon.ico|icon.svg).*)"] };
