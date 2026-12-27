// Every private route goes through here: it needs an account, and only ever sees that account's data.
import { NextRequest, NextResponse } from "next/server";
import { currentUser, type Account } from "./auth";
import { runWithData } from "./data";
import { fail } from "./http";
import { LlmError } from "./llm";

export function withUser(handler: (req: NextRequest, user: Account) => Promise<Response>) {
  return async (req: NextRequest): Promise<Response> => {
    try {
      const user = await currentUser();
      if (!user) return NextResponse.json({ error: "Please log in." }, { status: 401 });
      return await runWithData(user.id, req.nextUrl.origin, async () => {
        try {
          return await handler(req, user);
        } catch (err) {
          return fail(err);
        }
      });
    } catch (err) {
      return fail(err);
    }
  };
}

/** Answers with JSON that takes a while. Netlify drops a request that sends nothing for about
 *  30 seconds, so this sends blank space (ignored by JSON) until the answer is ready. */
export function slowly(work: () => Promise<unknown>): Response {
  const encoder = new TextEncoder();
  let timer: ReturnType<typeof setInterval>;
  return new Response(
    new ReadableStream({
      async start(controller) {
        const send = (value: string) => {
          try {
            controller.enqueue(encoder.encode(value));
          } catch {
            // The browser left; still finish and save.
          }
        };
        send(" ");
        timer = setInterval(() => send(" "), 3000);
        let result: unknown;
        try {
          result = await work();
        } catch (err) {
          if (!(err instanceof LlmError)) console.error(err);
          result = { error: err instanceof LlmError ? err.message : "Something went wrong. Please try again." };
        }
        clearInterval(timer);
        send(JSON.stringify(result));
        try {
          controller.close();
        } catch {}
      },
      cancel: () => clearInterval(timer),
    }),
    { headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } }
  );
}
