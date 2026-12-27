import { withData } from "@/lib/data";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { toggleWorkspaceKillSwitch } from "@/lib/engine";
import { getActiveCompanyId, getCompany } from "@/lib/store";

const killSwitchSchema = z.object({
  companyId: z.string().trim().optional(),
  paused: z.boolean().optional(),
});

async function handleGET(req: NextRequest) {
  try {
    const companyId = getActiveCompanyId(req.nextUrl.searchParams.get("companyId"));
    const company = getCompany(companyId);
    if (!company) {
      return NextResponse.json({ error: "Workspace not found" }, { status: 404 });
    }
    return NextResponse.json({
      data: {
        companyId: company.id,
        paused: company.status === "paused",
        status: company.status,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: "Failed to load kill switch state", details: err instanceof Error ? err.message : undefined },
      { status: 500 }
    );
  }
}

async function handlePOST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const parsed = killSwitchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid kill switch payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const companyId = getActiveCompanyId(parsed.data.companyId);
    const result = toggleWorkspaceKillSwitch(companyId, parsed.data.paused);
    if (!result) {
      return NextResponse.json({ error: "Workspace not found" }, { status: 404 });
    }

    return NextResponse.json({
      data: result,
      message: result.paused
        ? `All AI employees paused.${result.refundedTasksCount > 0 ? ` ${result.refundedTasksCount} running task(s) auto-refunded.` : ""}`
        : "Workspace resumed. Your AI employees are active again.",
    });
  } catch (err) {
    return NextResponse.json(
      { error: "Failed to toggle Pause All", details: err instanceof Error ? err.message : undefined },
      { status: 500 }
    );
  }
}

export const GET = withData(handleGET);
export const POST = withData(handlePOST);
