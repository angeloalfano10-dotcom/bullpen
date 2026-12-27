import { NextResponse } from "next/server";
import { z } from "zod";
import { withUser } from "@/lib/api";
import { spend } from "@/lib/billing";
import { findIdeas } from "@/lib/ideas";

const body = z.object({ likes: z.string().trim().max(400).default("") });

export const POST = withUser(async (req) => {
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Keep it under 400 characters." }, { status: 400 });
  await spend();

  // Netlify drops a request that sends nothing for about 30 seconds, so send blank space
  // (ignored by JSON) until the answer is ready.
  const encoder = new TextEncoder();
  let timer: ReturnType<typeof setInterval>;
  return new Response(
    new ReadableStream({
      async start(controller) {
        controller.enqueue(encoder.encode(" "));
        timer = setInterval(() => controller.enqueue(encoder.encode(" ")), 3000);
        let result: unknown;
        try {
          result = { ideas: await findIdeas(parsed.data) };
        } catch (err) {
          result = { error: err instanceof Error ? err.message : "Could not find ideas." };
        }
        clearInterval(timer);
        controller.enqueue(encoder.encode(JSON.stringify(result)));
        controller.close();
      },
      cancel: () => clearInterval(timer),
    }),
    { headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } }
  );
});
