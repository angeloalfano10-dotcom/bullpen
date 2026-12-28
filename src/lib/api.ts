// Every private route goes through here: it needs an account, and only ever sees that account's active workspace data.
import { AsyncLocalStorage } from "node:async_hooks";
import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { currentUser, type Account } from "./auth";
import { refundSpend } from "./billing";
import { blobs, commit, getActiveWorkspaceId, hosted, runWithData, setRequestUnlimited, WS_COOKIE } from "./data";
import { fail } from "./http";
import { LlmError } from "./llm";
import { day } from "./money";
import { reportError } from "./telemetry";

export { getActiveWorkspaceId, refundSpend, WS_COOKIE };

export function withUser(handler: (req: NextRequest, user: Account) => Promise<Response>) {
  return async (req: NextRequest): Promise<Response> => {
    try {
      const user = await currentUser();
      if (!user) return NextResponse.json({ error: "Please log in." }, { status: 401 });
      const wsId = getActiveWorkspaceId(req);
      return await runWithData(
        user.id,
        req.nextUrl.origin,
        async () => {
          setRequestUnlimited(Boolean(user.unlimited));
          try {
            return await handler(req, user);
          } catch (err) {
            if (!(err instanceof LlmError)) reportError(err, { path: req.nextUrl.pathname, userId: user.id });
            return fail(err);
          }
        },
        wsId
      );
    } catch (err) {
      if (!(err instanceof LlmError)) reportError(err, { path: req.nextUrl.pathname });
      return fail(err);
    }
  };
}

/** Answers with JSON that takes a while. Commits any pending state (e.g. spend) before streaming,
 *  captures AsyncLocalStorage context via AsyncLocalStorage.snapshot(), and emits { error, status } on error. */
export async function slowly(work: () => Promise<unknown>, signal?: AbortSignal): Promise<Response> {
  await commit();
  const runInContext: (fn: () => Promise<void>) => Promise<void> =
    typeof AsyncLocalStorage.snapshot === "function"
      ? AsyncLocalStorage.snapshot()
      : (fn) => fn();
  const encoder = new TextEncoder();
  let timer: ReturnType<typeof setInterval>;
  return new Response(
    new ReadableStream({
      start(controller) {
        return runInContext(async () => {
          let closed = false;
          const send = (value: string) => {
            if (closed || signal?.aborted) return;
            try {
              controller.enqueue(encoder.encode(value));
            } catch {
              closed = true;
            }
          };
          send(" ");
          timer = setInterval(() => send(" "), 3000);
          let result: unknown;
          try {
            result = await work();
            await commit();
          } catch (err) {
            if (!(err instanceof LlmError)) reportError(err, { phase: "slowly" });
            result = {
              error: err instanceof LlmError ? err.message : "Something went wrong. Please try again.",
              status: err instanceof LlmError ? err.status : 500,
            };
          }
          clearInterval(timer);
          send(JSON.stringify(result));
          if (!closed) {
            try {
              controller.close();
            } catch {}
          }
        });
      },
      cancel: () => clearInterval(timer),
    }),
    { headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } }
  );
}

const rlGlobals = globalThis as { __rl?: Map<string, { count: number; exp: number }> };
const memLimit = (rlGlobals.__rl ??= new Map());

function clientIp(req: Request): string {
  return (
    req.headers.get("x-nf-client-connection-ip")?.trim() ||
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip")?.trim() ||
    "local"
  );
}

/** Fixed-window IP rate limit using bounded day-prefixed keys and atomic ETag CAS when hosted. */
export async function rateLimit(req: Request, bucket: string, max: number, windowSec: number): Promise<boolean> {
  const now = Date.now();
  const win = Math.floor(now / (windowSec * 1000));
  const ipHash = crypto.createHash("sha256").update(clientIp(req)).digest("hex").slice(0, 16);
  const key = `rl/${day()}/${bucket}/${ipHash}-${win}`;

  if (!hosted()) {
    if (memLimit.size > 2000) {
      for (const [k, v] of memLimit) if (v.exp <= now) memLimit.delete(k);
    }
    const entry = memLimit.get(key);
    const next = (entry && entry.exp > now ? entry.count : 0) + 1;
    memLimit.set(key, { count: next, exp: (win + 1) * windowSec * 1000 });
    return next <= max;
  }

  try {
    for (let attempt = 0; attempt < 3; attempt++) {
      const entry = await blobs().getWithMetadata(key, { type: "text" });
      const prev = entry ? Number.parseInt(entry.data, 10) || 0 : 0;
      if (prev >= max) return false;
      const res = await blobs().set(
        key,
        String(prev + 1),
        entry?.etag ? { onlyIfMatch: entry.etag } : { onlyIfNew: true }
      );
      if (res.modified) return true;
    }
    return false;
  } catch {
    return true;
  }
}

/** Optional Cloudflare Turnstile verification. Passes automatically when TURNSTILE_SECRET_KEY is unset. */
export async function verifyTurnstile(req: Request, token?: string): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY?.trim();
  if (!secret) return true;
  const response = token?.trim();
  if (!response) return false;
  try {
    const form = new URLSearchParams({ secret, response, remoteip: clientIp(req) });
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: form.toString(),
      signal: AbortSignal.timeout(5_000),
    });
    const data = (await res.json().catch(() => null)) as { success?: boolean } | null;
    return Boolean(data?.success);
  } catch {
    return false;
  }
}
