import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { complete, LlmError } from "@/lib/llm";

const body = z.object({
  instruction: z.string().trim().min(1).max(1000),
  business: z.string().max(200).optional().default(""),
  section: z.object({
    heading: z.string().max(300),
    subheading: z.string().max(600).optional().default(""),
    body: z.string().max(4000),
    ctaLabel: z.string().max(80).optional().default(""),
  }),
});

const fields = { heading: { type: "string" }, subheading: { type: "string" }, body: { type: "string" }, ctaLabel: { type: "string" } };

/** Rewrites a website section following a plain-English instruction. */
export async function POST(req: NextRequest) {
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Tell Sam what to change." }, { status: 400 });
  try {
    const { instruction, business, section } = parsed.data;
    const reply = await complete({
      effort: "none",
      schema: { type: "object", properties: fields, required: Object.keys(fields), additionalProperties: false },
      messages: [
        {
          role: "system",
          content:
            "You edit website copy. Apply the instruction and return the whole section. Keep fields the instruction does not touch unchanged. Never invent prices, numbers, reviews or guarantees the owner did not give.",
        },
        { role: "user", content: `Business: ${business}\nSection now: ${JSON.stringify(section)}\nInstruction: ${instruction}` },
      ],
    });
    const next = z
      .object({ heading: z.string().min(1), subheading: z.string(), body: z.string(), ctaLabel: z.string() })
      .parse(JSON.parse(reply.text.slice(reply.text.indexOf("{"), reply.text.lastIndexOf("}") + 1)));
    return NextResponse.json({ data: next });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof LlmError ? err.message : "Sam could not rewrite that. Try again." },
      { status: err instanceof LlmError ? err.status : 502 }
    );
  }
}
