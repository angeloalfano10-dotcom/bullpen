import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { chat } from "@/lib/ai";
import { commit, withData } from "@/lib/data";
import { fail } from "@/lib/http";
import { requireKey } from "@/lib/llm";

const body = z.object({ agent: z.enum(["elena", "marcus", "sam", "maya"]), text: z.string().trim().min(1).max(4000) });

/** Streams newline-delimited JSON: {delta} lines, then {done} or {error}. */
async function handle(req: NextRequest) {
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Type a message first." }, { status: 400 });
  try {
    requireKey();
  } catch (err) {
    return fail(err);
  }
  const encoder = new TextEncoder();
  return new Response(
    new ReadableStream({
      async start(controller) {
        const send = (value: unknown) => {
          try {
            controller.enqueue(encoder.encode(`${JSON.stringify(value)}\n`));
          } catch {
            // The browser left; still finish and save.
          }
        };
        try {
          await chat(parsed.data.agent, parsed.data.text, (delta) => send({ delta }));
          await commit();
          send({ done: true });
        } catch (err) {
          send({ error: err instanceof Error ? err.message : "Something went wrong." });
        }
        try {
          controller.close();
        } catch {}
      },
    }),
    { headers: { "Content-Type": "application/x-ndjson", "Cache-Control": "no-store" } }
  );
}

export const POST = withData(handle);
