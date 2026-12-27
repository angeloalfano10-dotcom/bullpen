// Every private route goes through here: it needs an account, and only ever sees that account's active workspace data.
import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { currentUser, type Account } from "./auth";
import { refundSpend } from "./billing";
import { blobs, commit, getActiveWorkspaceId, hosted, runWithData, WS_COOKIE } from "./data";
import { fail } from "./http";
import { LlmError } from "./llm";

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
          try {
            return await handler(req, user);
          } catch (err) {
            return fail(err);
          }
        },
        wsId
      );
    } catch (err) {
      return fail(err);
    }
  };
}

/** Answers with JSON that takes a while. Commits any pending state (e.g. spend) before streaming so
 *  runWithData's commit never races with work() inside the stream. Sends blank space (ignored by JSON)
 *  every 3 seconds so Netlify never drops an idle connection. */
export async function slowly(work: () => Promise<unknown>): Promise<Response> {
  await commit();
  const encoder = new TextEncoder();
  let timer: ReturnType<typeof setInterval>;
  return new Response(
    new ReadableStream({
      async start(controller) {
        const send = (value: string) => {
          try {
            controller.enqueue(encoder.encode(value));
          } catch {
            // The browser left; still finish and save.
          }
        };
        send(" ");
        timer = setInterval(() => send(" "), 3000);
        let result: unknown;
        try {
          result = await work();
          await commit();
        } catch (err) {
          if (!(err instanceof LlmError)) console.error(err);
          result = { error: err instanceof LlmError ? err.message : "Something went wrong. Please try again." };
        }
        clearInterval(timer);
        send(JSON.stringify(result));
        try {
          controller.close();
        } catch {}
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

/** Fixed-window IP rate limit. Returns true if allowed, false if exceeded. Fails open on storage errors. */
export async function rateLimit(req: Request, bucket: string, max: number, windowSec: number): Promise<boolean> {
  const now = Date.now();
  const win = Math.floor(now / (windowSec * 1000));
  const ipHash = crypto.createHash("sha256").update(clientIp(req)).digest("hex").slice(0, 16);
  const key = `rl/${bucket}/${win}/${ipHash}`;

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
    const raw = await blobs().get(key, { type: "text" });
    const count = (raw ? Number.parseInt(raw, 10) || 0 : 0) + 1;
    if (count > max) return false;
    await blobs().set(key, String(count));
    return true;
  } catch {
    return true;
  }
}
