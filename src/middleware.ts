import { NextRequest, NextResponse } from "next/server";

// API writes can spend real money, so refuse ones sent by other websites.
export function middleware(req: NextRequest) {
  if (req.method === "GET" || req.method === "HEAD") return NextResponse.next();
  const origin = req.headers.get("origin");
  const host = req.headers.get("host");
  let sameOrigin = true;
  if (origin) {
    try {
      sameOrigin = new URL(origin).host === host;
    } catch {
      sameOrigin = false;
    }
  }
  if (!sameOrigin) return NextResponse.json({ error: "Cross-site request refused." }, { status: 403 });
  return NextResponse.next();
}

export const config = { matcher: "/api/:path*" };
