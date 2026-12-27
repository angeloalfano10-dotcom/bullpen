import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { generateIdeas } from "@/lib/ideas";
import { LlmError } from "@/lib/llm";

const validateSchema = z.object({
  city: z.string().trim().min(1, "Enter a city name.").max(100),
  country: z.string().trim().min(1, "Enter a country.").max(100).optional().default("United States"),
  budget: z
    .enum(["$0 outreach only", "Under $200", "$500+"])
    .optional()
    .default("$0 outreach only"),
  mode: z.enum(["new", "existing"]).optional().default("new"),
  vibe: z.string().trim().max(120).optional().default("local_service"),
  model: z.string().trim().max(120).optional(),
  existingBusinessSummary: z.string().trim().max(500).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const parsed = validateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please check your location and preferences.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { city, country, budget, mode, vibe, model, existingBusinessSummary } = parsed.data;
    return keepAlive(async () => {
      try {
        const result = await generateIdeas({ city, country, budget, mode, vibe: model || vibe, existingBusinessSummary });
        return { data: result, message: `Ranked 3 fast-cash ideas for ${result.city}, ${result.country}.` };
      } catch (err) {
        return { error: err instanceof LlmError ? err.message : "Failed to validate ideas" };
      }
    });
  } catch {
    return NextResponse.json({ error: "Failed to validate ideas" }, { status: 500 });
  }
}

/**
 * Netlify drops a request that has sent nothing after about 30 seconds, and ranking ideas can
 * take longer. Send blank space (ignored by JSON) until the answer is ready.
 */
function keepAlive(work: () => Promise<unknown>): Response {
  const encoder = new TextEncoder();
  let timer: ReturnType<typeof setInterval>;
  return new Response(
    new ReadableStream({
      async start(controller) {
        controller.enqueue(encoder.encode(" "));
        timer = setInterval(() => controller.enqueue(encoder.encode(" ")), 3000);
        const result = await work();
        clearInterval(timer);
        controller.enqueue(encoder.encode(JSON.stringify(result)));
        controller.close();
      },
      cancel: () => clearInterval(timer),
    }),
    { headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } }
  );
}
