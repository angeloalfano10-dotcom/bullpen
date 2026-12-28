import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { rateLimit } from "@/lib/api";
import { blobs, hosted } from "@/lib/data";
import { cleanUrl } from "@/lib/fetch-site";
import { fail } from "@/lib/http";
import { checkSite, saveAuditSnapshot, type SiteCheck } from "@/lib/site-check";

const body = z.object({ url: z.string().trim().min(3).max(300) });
const TTL_MS = 10 * 60_000;

const cacheGlobals = globalThis as { __checkCache?: Map<string, { check: SiteCheck; exp: number }> };
const memCache = (cacheGlobals.__checkCache ??= new Map());

async function getCached(key: string): Promise<SiteCheck | null> {
  const now = Date.now();
  if (!hosted()) {
    const hit = memCache.get(key);
    if (hit && hit.exp > now) return hit.check;
    if (hit) memCache.delete(key);
    return null;
  }
  try {
    const hit = (await blobs().get(key, { type: "json" })) as { check: SiteCheck; exp: number } | null;
    return hit && hit.exp > now ? hit.check : null;
  } catch {
    return null;
  }
}

async function setCached(key: string, check: SiteCheck): Promise<void> {
  const exp = Date.now() + TTL_MS;
  if (!hosted()) {
    if (memCache.size > 500) {
      const now = Date.now();
      for (const [k, v] of memCache) if (v.exp <= now) memCache.delete(k);
    }
    memCache.set(key, { check, exp });
    return;
  }
  try {
    await blobs().set(key, JSON.stringify({ check, exp }));
  } catch {
    // Best-effort cache.
  }
}

/** Public: the free check on the front page. Rate-limited, cached 10m, and saved as a shareable /audit/[id] snapshot. */
export async function POST(req: NextRequest) {
  try {
    if (!(await rateLimit(req, "check", 20, 600))) {
      return NextResponse.json({ error: "Too many website checks right now. Wait a few minutes and try again." }, { status: 429 });
    }
    const parsed = body.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: "Type your website address." }, { status: 400 });

    const normalized = cleanUrl(parsed.data.url).href;
    const cacheKey = `cache/check/${crypto.createHash("sha256").update(normalized).digest("hex").slice(0, 24)}`;
    const cached = await getCached(cacheKey);
    if (cached) return NextResponse.json(cached);

    const { check } = await checkSite(normalized);
    const auditId = await saveAuditSnapshot(check);
    const withId: SiteCheck = { ...check, auditId };
    await setCached(cacheKey, withId);
    return NextResponse.json(withId);
  } catch (err) {
    return fail(err);
  }
}
