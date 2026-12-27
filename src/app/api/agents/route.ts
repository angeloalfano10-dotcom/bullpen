import { withData } from "@/lib/data";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getActiveCompanyId, getAgent, listAgents, updateAgent } from "@/lib/store";

const patchAgentSchema = z.object({
  id: z.string().trim().min(1),
  name: z.string().trim().min(1).max(60).optional(),
  title: z.string().trim().min(1).max(80).optional(),
  instructions: z.string().trim().max(1500).optional(),
  dailyCreditCap: z.number().int().min(0).max(500).optional(),
  enabled: z.boolean().optional(),
  status: z.enum(["active", "working", "idle", "sleeping", "paused"]).optional(),
});

async function handleGET(req: NextRequest) {
  try {
    const id = req.nextUrl.searchParams.get("id");
    if (id) {
      const agent = getAgent(id);
      if (!agent) {
        return NextResponse.json({ error: "AI employee not found" }, { status: 404 });
      }
      return NextResponse.json({ data: agent });
    }

    const companyIdParam = req.nextUrl.searchParams.get("companyId");
    const companyId = getActiveCompanyId(companyIdParam);
    const agents = listAgents(companyId);

    return NextResponse.json({ data: agents });
  } catch (err) {
    return NextResponse.json(
      { error: "Failed to load AI team", details: err instanceof Error ? err.message : undefined },
      { status: 500 }
    );
  }
}

async function handlePATCH(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const parsed = patchAgentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid employee update payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { id, ...patch } = parsed.data;
    const updated = updateAgent(id, patch);
    if (!updated) {
      return NextResponse.json({ error: "AI employee not found" }, { status: 404 });
    }

    return NextResponse.json({
      data: updated,
      message: `${updated.name} updated.`,
    });
  } catch (err) {
    return NextResponse.json(
      { error: "Failed to update AI employee", details: err instanceof Error ? err.message : undefined },
      { status: 500 }
    );
  }
}

export const GET = withData(handleGET);
export const PATCH = withData(handlePATCH);
