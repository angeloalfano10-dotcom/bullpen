import { NextResponse } from "next/server";
import { z } from "zod";
import { refundSpend, slowly, withUser } from "@/lib/api";
import { spend } from "@/lib/billing";
import { commit } from "@/lib/data";
import { requireKey } from "@/lib/llm";
import { COSTS } from "@/lib/plans";
import { findCustomer } from "@/lib/sales";
import { CHANNELS, draftQuote, INTENTS, writeMessage } from "@/lib/write";

const body = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("message"),
    customer: z.string(),
    wish: z.string().trim().max(600).default(""),
    channel: z.enum(CHANNELS).optional(),
    intent: z.enum(INTENTS).optional(),
  }),
  z.object({
    type: z.literal("quote"),
    customer: z.string(),
    job: z.string().trim().min(3).max(2000),
  }),
]);

/** Writes a draft for one customer. Nothing is sent, and nothing is saved until the owner says so. */
export const POST = withUser(async (req) => {
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Say what it should be about." }, { status: 400 });
  const input = parsed.data;
  const customer = findCustomer(input.customer);
  requireKey();
  await spend(COSTS.write);
  await commit();

  return await slowly(async () => {
    try {
      return input.type === "message"
        ? await writeMessage(customer, input.wish, { channel: input.channel, intent: input.intent, signal: req.signal })
        : await draftQuote(customer, input.job, req.signal);
    } catch (err) {
      await refundSpend(COSTS.write);
      throw err;
    }
  }, req.signal);
});
