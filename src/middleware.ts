import { NextRequest, NextResponse } from "next/server";

// Anyone who gets in can spend the owner's OpenRouter credit, so the app is locked.
export function middleware(req: NextRequest) {
  const password = process.env.APP_PASSWORD;
  if (!password) {
    // Open on your own computer; closed on a live site until a password is set.
    if (process.env.NODE_ENV === "production") {
      return new NextResponse("Set APP_PASSWORD in your host's environment variables, then redeploy.", { status: 503 });
    }
  } else if (!passwordMatches(req.headers.get("authorization"), password)) {
    return new NextResponse("Password required.", {
      status: 401,
      headers: { "WWW-Authenticate": 'Basic realm="Bullpen", charset="UTF-8"' },
    });
  }

  // Refuse writes sent by other websites.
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

/** Any user name works; only the password is checked. */
function passwordMatches(header: string | null, password: string): boolean {
  if (!header?.startsWith("Basic ")) return false;
  try {
    const bytes = Uint8Array.from(atob(header.slice(6)), (c) => c.charCodeAt(0));
    const decoded = new TextDecoder().decode(bytes);
    return decoded.slice(decoded.indexOf(":") + 1) === password;
  } catch {
    return false;
  }
}

// Published pages (/s/...) are public on purpose.
export const config = { matcher: "/((?!s/|welcome|_next/static|_next/image|\\.netlify|icon.svg|favicon.ico).*)" };
