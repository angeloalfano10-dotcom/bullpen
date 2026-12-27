import { NextRequest, NextResponse } from "next/server";

// Accounts are checked inside each private route. This only refuses writes sent by other websites.
export function middleware(req: NextRequest) {
  const origin = req.headers.get("origin");
  if (req.method !== "GET" && req.method !== "HEAD" && origin) {
    let host = "";
    try {
      host = new URL(origin).host;
    } catch {}
    if (host !== req.headers.get("host")) {
      return NextResponse.json({ error: "Cross-site request refused." }, { status: 403 });
    }
  }
  return NextResponse.next();
}

export const config = { matcher: "/api/:path*" };
