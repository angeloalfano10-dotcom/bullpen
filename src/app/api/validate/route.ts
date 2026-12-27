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
    const result = await generateIdeas({
      city,
      country,
      budget,
      mode,
      vibe: model || vibe,
      existingBusinessSummary,
    });

    return NextResponse.json({
      data: result,
      message: `Ranked 3 fast-cash ideas for ${result.city}, ${result.country}.`,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof LlmError ? err.message : "Failed to validate ideas", debug: (globalThis as any).__ideasDebug },
      { status: err instanceof LlmError ? err.status : 500 }
    );
  }
}
