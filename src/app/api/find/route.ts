import { NextResponse } from "next/server";
import { z } from "zod";
import { refundSpend, slowly, withUser } from "@/lib/api";
import { spend } from "@/lib/billing";
import { commit } from "@/lib/data";
import { findProspects } from "@/lib/find";
import { requireKey } from "@/lib/llm";

const body = z.object({
  who: z.string().trim().min(3).max(200),
  where: z.string().trim().max(120).default(""),
});

/** Searches for new customers. They are only saved when the owner picks them. */
export const POST = withUser(async (req) => {
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Say who you'd like to work for." }, { status: 400 });
  requireKey();
  await spend();
  await commit();
  return await slowly(async () => {
    try {
      return { found: await findProspects(parsed.data.who, parsed.data.where) };
    } catch (err) {
      await refundSpend();
      throw err;
    }
  });
});
