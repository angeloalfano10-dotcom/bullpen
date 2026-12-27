import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { withUser } from "@/lib/api";
import { spend } from "@/lib/billing";
import { fail } from "@/lib/http";
import { complete } from "@/lib/llm";

const page = z.object({ headline: z.string(), subheadline: z.string(), points: z.array(z.string()), price: z.string(), button: z.string() });
const body = z.object({ instruction: z.string().trim().min(1).max(600), page });
const str = { type: "string" };
const schema = {
  type: "object",
  properties: { headline: str, subheadline: str, points: { type: "array", items: str }, price: str, button: str },
  required: ["headline", "subheadline", "points", "price", "button"],
  additionalProperties: false,
};

/** Sam rewrites the page text. Nothing is saved until you press Save. */
export const POST = withUser(async (req: NextRequest) => {
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Tell Sam what to change." }, { status: 400 });
  await spend();
  try {
    const reply = await complete({
      effort: "none",
      maxTokens: 1500,
      schema,
      messages: [
        { role: "system", content: "You edit web page copy. Apply the instruction, keep everything else. Never invent prices, numbers, reviews or guarantees." },
        { role: "user", content: `Page: ${JSON.stringify(parsed.data.page)}\nInstruction: ${parsed.data.instruction}` },
      ],
    });
    const json = reply.text.slice(reply.text.indexOf("{"), reply.text.lastIndexOf("}") + 1);
    return NextResponse.json(page.parse(JSON.parse(json)));
  } catch (err) {
    return fail(err);
  }
});
