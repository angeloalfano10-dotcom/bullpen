import { commit, withData } from "@/lib/data";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { chatTurn } from "@/lib/ai";
import { LlmError, requireKey } from "@/lib/llm";
import {
  getActiveCompanyId,
  getApproval,
  getSettings,
  listAgents,
  listChatMessages,
  markChatRead,
} from "@/lib/store";

const sendChatSchema = z.object({
  companyId: z.string().trim().optional(),
  agentId: z.string().trim().optional(),
  channel: z.enum(["web", "sms", "whatsapp", "telegram", "email"]).optional().default("web"),
  content: z.string().trim().min(1, "Message cannot be empty.").max(4000),
  stream: z.boolean().optional(),
});

const patchChatSchema = z.object({
  companyId: z.string().trim().optional(),
  channel: z.enum(["web", "sms", "whatsapp", "telegram", "email"]).optional(),
  action: z.enum(["mark_read"]).optional().default("mark_read"),
});

async function handleGET(req: NextRequest) {
  try {
    const companyIdParam = req.nextUrl.searchParams.get("companyId");
    const channelParam = req.nextUrl.searchParams.get("channel") ?? undefined;
    const companyId = getActiveCompanyId(companyIdParam);

    const messages = listChatMessages(companyId, channelParam).map((msg) => {
      if (!msg.proposalCardId) return msg;
      const fresh = getApproval(msg.proposalCardId);
      return fresh ? { ...msg, proposalCard: fresh } : msg;
    });

    const agents = listAgents(companyId);
    const settings = getSettings(companyId);

    return NextResponse.json({
      data: {
        messages,
        agents,
        channels: settings?.channels ?? [],
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: "Failed to load chat history", details: err instanceof Error ? err.message : undefined },
      { status: 500 }
    );
  }
}

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : "Failed to send chat message";
}

async function handlePOST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const parsed = sendChatSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid chat message payload", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { content, channel, agentId, stream } = parsed.data;
  const companyId = getActiveCompanyId(parsed.data.companyId);
  const fail = (err: unknown) =>
    NextResponse.json({ error: errorMessage(err) }, { status: err instanceof LlmError ? err.status : 500 });

  try {
    requireKey();
    if (!stream) {
      const result = await chatTurn({ companyId, content, channel, agentId });
      return NextResponse.json({ data: result, message: "Message sent." }, { status: 201 });
    }
  } catch (err) {
    return fail(err);
  }

  // Newline-delimited JSON: {delta} lines, then {done} or {error}.
  const encoder = new TextEncoder();
  return new Response(
    new ReadableStream({
      async start(controller) {
        const send = (value: unknown) => {
          try {
            controller.enqueue(encoder.encode(`${JSON.stringify(value)}\n`));
          } catch {
            // Browser went away; the turn still finishes and is saved.
          }
        };
        try {
          await chatTurn({ companyId, content, channel, agentId, onDelta: (delta) => send({ delta }) });
          await commit(); // the reply arrived after the request wrapper had already saved
          send({ done: true });
        } catch (err) {
          send({ error: errorMessage(err) });
        }
        try {
          controller.close();
        } catch {
          // Already closed by a disconnect.
        }
      },
    }),
    { headers: { "Content-Type": "application/x-ndjson", "Cache-Control": "no-store" } }
  );
}

async function handlePATCH(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const parsed = patchChatSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid chat update payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const companyId = getActiveCompanyId(parsed.data.companyId);
    const count = markChatRead(companyId, parsed.data.channel);
    return NextResponse.json({ data: { markedRead: count } });
  } catch (err) {
    return NextResponse.json(
      { error: "Failed to mark messages read", details: errorMessage(err) },
      { status: 500 }
    );
  }
}

export const GET = withData(handleGET);
export const POST = withData(handlePOST);
export const PATCH = withData(handlePATCH);
