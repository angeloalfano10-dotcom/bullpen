import { NextResponse } from "next/server";
import { z } from "zod";
import { withUser } from "@/lib/api";
import { spend } from "@/lib/billing";
import { requireKey } from "@/lib/llm";
import { findCustomer } from "@/lib/sales";
import { draftQuote, writeMessage } from "@/lib/write";

const body = z.discriminatedUnion("type", [
  z.object({ type: z.literal("message"), customer: z.string(), wish: z.string().trim().max(600) }),
  z.object({ type: z.literal("quote"), customer: z.string(), job: z.string().trim().min(3).max(2000) }),
]);

/** Writes a draft for one customer. Nothing is sent, and nothing is saved until the owner says so. */
export const POST = withUser(async (req) => {
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Say what it should be about." }, { status: 400 });
  const input = parsed.data;
  const customer = findCustomer(input.customer);
  requireKey();
  await spend();
  return NextResponse.json(input.type === "message" ? await writeMessage(customer, input.wish) : await draftQuote(customer, input.job));
});
