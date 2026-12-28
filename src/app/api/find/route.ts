import { NextResponse } from "next/server";
import { z } from "zod";
import { refundSpend, slowly, withUser } from "@/lib/api";
import { spend } from "@/lib/billing";
import { commit } from "@/lib/data";
import { findProspects } from "@/lib/find";
import { requireKey } from "@/lib/llm";
import { COSTS } from "@/lib/plans";

const body = z.object({
  who: z.string().trim().min(3).max(200),
  where: z.string().trim().max(120).default(""),
});

/** Searches for new ICP-verified operating buyers (costs COSTS.find = 2 actions). */
export const POST = withUser(async (req) => {
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Say who you'd like to work for." }, { status: 400 });
  requireKey();
  await spend(COSTS.find);
  await commit();
  return await slowly(async () => {
    try {
      return { found: await findProspects(parsed.data.who, parsed.data.where, req.signal) };
    } catch (err) {
      await refundSpend(COSTS.find);
      throw err;
    }
  }, req.signal);
});
