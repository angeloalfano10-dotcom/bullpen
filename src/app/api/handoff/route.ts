// Short-lived pre-signup handoff store so checked sites / picked ideas survive cross-device signup & email verification.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { rateLimit } from "@/lib/api";
import { blobs, hosted } from "@/lib/data";

export const dynamic = "force-dynamic";

const TTL_MS = 24 * 60 * 60 * 1000;
const payloadSchema = z.object({
  mode: z.enum(["start", "scale"]),
  site: z.string().trim().max(300).optional(),
  idea: z.record(z.unknown()).optional(),
});

const localHandoffFile = () => path.join(process.cwd(), ".data", "handoffs.json");

interface StoredHandoff {
  mode: "start" | "scale";
  site?: string;
  idea?: Record<string, unknown>;
  exp: number;
}

function readLocal(): Record<string, StoredHandoff> {
  const file = localHandoffFile();
  if (!fs.existsSync(file)) return {};
  try {
    return JSON.parse(fs.readFileSync(file, "utf8")) as Record<string, StoredHandoff>;
  } catch {
    return {};
  }
}

export async function POST(req: NextRequest) {
  if (!(await rateLimit(req, "handoff-set", 30, 600))) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }
  const parsed = payloadSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid handoff data." }, { status: 400 });

  const id = crypto.randomBytes(8).toString("hex");
  const record: StoredHandoff = { ...parsed.data, exp: Date.now() + TTL_MS };

  if (!hosted()) {
    const map = readLocal();
    const now = Date.now();
    for (const [k, v] of Object.entries(map)) if (v.exp <= now) delete map[k];
    map[id] = record;
    const file = localHandoffFile();
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(map, null, 2));
  } else {
    try {
      await blobs().set(`handoff/${id}`, JSON.stringify(record));
    } catch {
      return NextResponse.json({ error: "Could not store handoff." }, { status: 500 });
    }
  }
  return NextResponse.json({ id });
}

export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id")?.trim() ?? "";
  if (!/^[a-f0-9]{12,32}$/i.test(id)) return NextResponse.json({ error: "Not found." }, { status: 404 });

  let found: StoredHandoff | null = null;
  if (!hosted()) {
    found = readLocal()[id] ?? null;
  } else {
    try {
      found = (await blobs().get(`handoff/${id}`, { type: "json" })) as StoredHandoff | null;
    } catch {
      found = null;
    }
  }
  if (!found || found.exp <= Date.now()) return NextResponse.json({ error: "Expired." }, { status: 404 });
  return NextResponse.json({ mode: found.mode, site: found.site, idea: found.idea }, { headers: { "Cache-Control": "no-store" } });
}
