import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { rateLimit, slowly } from "@/lib/api";
import { currentUser } from "@/lib/auth";
import { fail } from "@/lib/http";
import { findIdeas } from "@/lib/ideas";
import { requireKey } from "@/lib/llm";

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
  })
  .refine(
    (d) => {
      if (d.mode === "validate") return Boolean(d.customIdea && d.customIdea.length >= 3);
      return Boolean(d.customIdea?.length || d.location?.length || d.town?.length || d.country?.length || d.interest?.length || d.skills?.length || d.kind);
    },
    { message: "Tell us your location, skills, or business idea first." }
  );

/** Public & authenticated idea generator + validator. Rate-limited per IP and streamed via slowly(). */
export async function POST(req: NextRequest): Promise<Response> {
  try {
    const parsed = body.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Tell us your location, skills, or business idea first." },
        { status: 400 }
      );
    }

    const user = await currentUser();
    const allowed = user
      ? await rateLimit(req, "ideas-auth", 25, 3600)
      : await rateLimit(req, "ideas", 8, 3600);

    if (!allowed) {
      return NextResponse.json(
        {
          error: user
            ? "Too many idea requests right now. Wait a bit and try again."
            : "You've hit the free preview limit for now. Sign up free to keep exploring ideas.",
        },
        { status: 429 }
      );
    }

    requireKey();
    const input = parsed.data;
    const mode = input.mode ?? (input.customIdea && input.customIdea.length >= 6 ? "validate" : "generate");

    return await slowly(async () => ({
      mode,
      ideas: await findIdeas({ ...input, mode }),
    }));
  } catch (err) {
    return fail(err);
  }
}
