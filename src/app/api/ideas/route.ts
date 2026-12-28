import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { rateLimit, refundSpend, slowly, verifyTurnstile } from "@/lib/api";
import { currentUser } from "@/lib/auth";
import { spend } from "@/lib/billing";
import { blobs, commit, getActiveWorkspaceId, hosted, runWithData, setRequestUnlimited } from "@/lib/data";
import { fail } from "@/lib/http";
import { findIdeas } from "@/lib/ideas";
import { isDailyBudgetExceeded, requireKey } from "@/lib/llm";
import { COSTS } from "@/lib/plans";
import type { BusinessIdea } from "@/lib/state";

const body = z
  .object({
    mode: z.enum(["generate", "validate"]).optional(),
    location: z.string().trim().max(120).optional(),
    town: z.string().trim().max(120).optional(),
    country: z.string().trim().max(80).optional(),
    interest: z.string().trim().max(400).optional(),
    skills: z.string().trim().max(400).optional(),
    kind: z.enum(["local", "online", "either"]).optional(),
    customIdea: z.string().trim().max(1500).optional(),
    avoid: z.array(z.string().trim().max(100)).max(100).optional(),
    turnstileToken: z.string().trim().max(2048).optional(),
  })
  .refine(
    (d) => {
      if (d.mode === "validate") return Boolean(d.customIdea && d.customIdea.length >= 3);
      return Boolean(
        d.customIdea?.length ||
          d.location?.length ||
          d.town?.length ||
          d.country?.length ||
          d.interest?.length ||
          d.skills?.length ||
          d.kind
      );
    },
    { message: "Tell us your location, skills, or business idea first." }
  );

// 1-hour normalized prompt cache for unauthenticated viral hero bursts.
const CACHE_TTL_MS = 60 * 60 * 1000;
const cacheGlobals = globalThis as { __ideaCache?: Map<string, { exp: number; ideas: BusinessIdea[] }> };
const memIdeaCache = (cacheGlobals.__ideaCache ??= new Map());

function cacheKeyOf(input: {
  mode: string;
  location?: string;
  town?: string;
  country?: string;
  interest?: string;
  skills?: string;
  kind?: string;
  customIdea?: string;
  avoid?: string[];
}): string {
  const avoidNorm = (input.avoid ?? [])
    .map((a) => a.trim().toLowerCase())
    .filter(Boolean)
    .slice(0, 10)
    .sort()
    .join(",");
  const norm = [
    input.mode,
    (input.location ?? input.town ?? "").trim().toLowerCase(),
    (input.country ?? "").trim().toLowerCase(),
    (input.interest ?? input.skills ?? "").trim().toLowerCase(),
    (input.kind ?? "either").toLowerCase(),
    (input.customIdea ?? "").trim().toLowerCase(),
    avoidNorm,
  ].join("|");
  return `cache/ideas/${crypto.createHash("sha256").update(norm).digest("hex").slice(0, 24)}`;
}

async function readIdeaCache(key: string): Promise<BusinessIdea[] | null> {
  const now = Date.now();
  if (!hosted()) {
    const hit = memIdeaCache.get(key);
    if (hit && hit.exp > now) return hit.ideas;
    if (hit) memIdeaCache.delete(key);
    return null;
  }
  try {
    const hit = (await blobs().get(key, { type: "json" })) as { exp?: number; ideas?: BusinessIdea[] } | null;
    if (hit?.exp && hit.exp > now && Array.isArray(hit.ideas) && hit.ideas.length) return hit.ideas;
  } catch {}
  return null;
}

async function writeIdeaCache(key: string, ideas: BusinessIdea[]): Promise<void> {
  const payload = { exp: Date.now() + CACHE_TTL_MS, ideas };
  if (!hosted()) {
    if (memIdeaCache.size > 300) {
      const now = Date.now();
      for (const [k, v] of memIdeaCache) if (v.exp <= now) memIdeaCache.delete(k);
    }
    memIdeaCache.set(key, payload);
    return;
  }
  try {
    await blobs().set(key, JSON.stringify(payload));
  } catch {}
}

/** Public & authenticated idea generator + validator.
 *  - Public: Turnstile-verified (when configured), 3/24h per IP, 1-hour normalized prompt cache.
 *  - Authenticated: deducts COSTS.ideas (1) against account quota (refunding on error). */
export async function POST(req: NextRequest): Promise<Response> {
  try {
    const parsed = body.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Tell us your location, skills, or business idea first." },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const mode = input.mode ?? (input.customIdea && input.customIdea.length >= 6 ? "validate" : "generate");
    const user = await currentUser();

    if (user) {
      if (!user.unlimited) {
        const allowed = await rateLimit(req, "ideas-auth", 25, 3600);
        if (!allowed) {
          return NextResponse.json({ error: "Too many idea requests right now. Wait a bit and try again." }, { status: 429 });
        }
      }
      const wsId = getActiveWorkspaceId(req);
      return await runWithData(
        user.id,
        req.nextUrl.origin,
        async () => {
          setRequestUnlimited(Boolean(user.unlimited));
          requireKey();
          await spend(COSTS.ideas);
          await commit();
          return await slowly(async () => {
            try {
              return { mode, ideas: await findIdeas({ ...input, mode }, req.signal) };
            } catch (err) {
              await refundSpend(COSTS.ideas);
              throw err;
            }
          }, req.signal);
        },
        wsId
      );
    }

    // Unauthenticated public preview path: Turnstile + daily budget circuit breaker + 1h cache (including avoid hash) + 3/24h IP cap (#10, #48).
    const humanOk = await verifyTurnstile(req, input.turnstileToken);
    if (!humanOk) {
      return NextResponse.json({ error: "Please complete the human check and try again." }, { status: 403 });
    }

    const key = cacheKeyOf({ ...input, mode });
    const cached = await readIdeaCache(key);
    if (cached) return NextResponse.json({ mode, ideas: cached, cached: true });

    if (await isDailyBudgetExceeded()) {
      return NextResponse.json(
        { error: "Free public previews are paused for today due to high demand. Sign up free to continue." },
        { status: 503 }
      );
    }

    const allowed = await rateLimit(req, "ideas-pub", 3, 86_400);
    if (!allowed) {
      return NextResponse.json(
        { error: "You've hit today's free preview limit (3/day). Sign up free to generate unlimited business blueprints." },
        { status: 429 }
      );
    }

    requireKey();
    return await slowly(async () => {
      const ideas = await findIdeas({ ...input, mode }, req.signal);
      if (ideas.length) await writeIdeaCache(key, ideas);
      return { mode, ideas };
    }, req.signal);
  } catch (err) {
    return fail(err);
  }
}
