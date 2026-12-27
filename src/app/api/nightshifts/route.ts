import { withData } from "@/lib/data";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { runNightshiftNow } from "@/lib/engine";
import {
  createNightshift,
  deleteNightshift,
  getActiveCompanyId,
  getNightshift,
  listAgents,
  listNightshifts,
  updateNightshift,
} from "@/lib/store";
import { generateId } from "@/lib/utils";
import type { Nightshift } from "@/types/polsia";

const createOrRunSchema = z.object({
  action: z.enum(["run", "create"]).optional(),
  id: z.string().trim().optional(),
  companyId: z.string().trim().optional(),
  agentId: z.string().trim().optional(),
  name: z.string().trim().min(1).max(120).optional(),
  description: z.string().trim().max(500).optional(),
  loopType: z
    .enum(["seo_check", "bug_sweep", "ad_optimization", "email_triage", "conversion_audit", "security_patch"])
    .optional()
    .default("seo_check"),
  cadence: z.enum(["nightly", "weekdays", "twice_daily", "weekly"]).optional().default("nightly"),
  windowStart: z.string().trim().optional().default("01:00"),
  windowEnd: z.string().trim().optional().default("05:00"),
  timezone: z.string().trim().optional().default("UTC"),
  autonomyLevel: z.enum(["supervised", "balanced", "autonomous"]).optional().default("balanced"),
  enabled: z.boolean().optional().default(true),
});

const patchNightshiftSchema = z.object({
  id: z.string().trim().min(1),
  name: z.string().trim().min(1).max(120).optional(),
  description: z.string().trim().max(500).optional(),
  cadence: z.enum(["nightly", "weekdays", "twice_daily", "weekly"]).optional(),
  windowStart: z.string().trim().optional(),
  windowEnd: z.string().trim().optional(),
  timezone: z.string().trim().optional(),
  autonomyLevel: z.enum(["supervised", "balanced", "autonomous"]).optional(),
  enabled: z.boolean().optional(),
});

async function handleGET(req: NextRequest) {
  try {
    const id = req.nextUrl.searchParams.get("id");
    if (id) {
      const ns = getNightshift(id);
      if (!ns) {
        return NextResponse.json({ error: "Nightshift loop not found" }, { status: 404 });
      }
      return NextResponse.json({ data: ns });
    }

    const companyId = req.nextUrl.searchParams.get("companyId");
    const loops = listNightshifts(companyId ? getActiveCompanyId(companyId) : undefined);
    return NextResponse.json({ data: loops });
  } catch (err) {
    return NextResponse.json(
      { error: "Failed to load nightshifts", details: err instanceof Error ? err.message : undefined },
      { status: 500 }
    );
  }
}

async function handlePOST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const parsed = createOrRunSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid nightshift payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    if (parsed.data.action === "run") {
      if (!parsed.data.id) {
        return NextResponse.json({ error: "Missing nightshift id for run action" }, { status: 400 });
      }
      const result = runNightshiftNow(parsed.data.id);
      if (!result) {
        return NextResponse.json({ error: "Nightshift loop not found" }, { status: 404 });
      }
      if ("blocked" in result) {
        return NextResponse.json({ error: result.blocked }, { status: 409 });
      }
      return NextResponse.json({
        data: result.nightshift,
        task: result.task,
        company: result.company,
        message: ` ${result.nightshift.name} started.`,
      });
    }

    const companyId = getActiveCompanyId(parsed.data.companyId);
    const agents = listAgents(companyId);
    const now = new Date().toISOString();

    const nightshift: Nightshift = {
      id: generateId("ns"),
      companyId,
      agentId: parsed.data.agentId || agents[0]?.id || "ag_polsia_ceo",
      name: parsed.data.name || "Custom Nightshift Loop",
      description: parsed.data.description || "Automated overnight check and improvement loop.",
      loopType: parsed.data.loopType,
      cadence: parsed.data.cadence,
      windowStart: parsed.data.windowStart,
      windowEnd: parsed.data.windowEnd,
      timezone: parsed.data.timezone,
      autonomyLevel: parsed.data.autonomyLevel,
      enabled: parsed.data.enabled,
      nextRunAt: new Date(Date.now() + 8 * 3_600_000).toISOString(),
      totalRuns: 0,
      totalCreditsSpent: 0,
      recentRuns: [],
      createdAt: now,
      updatedAt: now,
    };

    const created = createNightshift(nightshift);
    return NextResponse.json({ data: created, message: "Nightshift loop created." }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: "Failed to process nightshift request", details: err instanceof Error ? err.message : undefined },
      { status: 500 }
    );
  }
}

async function handlePATCH(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const parsed = patchNightshiftSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid nightshift update payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { id, ...patch } = parsed.data;
    const updated = updateNightshift(id, patch);
    if (!updated) {
      return NextResponse.json({ error: "Nightshift loop not found" }, { status: 404 });
    }
    return NextResponse.json({ data: updated, message: "Nightshift updated." });
  } catch (err) {
    return NextResponse.json(
      { error: "Failed to update nightshift", details: err instanceof Error ? err.message : undefined },
      { status: 500 }
    );
  }
}

async function handleDELETE(req: NextRequest) {
  try {
    const id = req.nextUrl.searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Missing nightshift id" }, { status: 400 });
    }
    const deleted = deleteNightshift(id);
    if (!deleted) {
      return NextResponse.json({ error: "Nightshift loop not found" }, { status: 404 });
    }
    return NextResponse.json({ data: { id, deleted: true }, message: "Nightshift deleted." });
  } catch (err) {
    return NextResponse.json(
      { error: "Failed to delete nightshift", details: err instanceof Error ? err.message : undefined },
      { status: 500 }
    );
  }
}

export const GET = withData(handleGET);
export const POST = withData(handlePOST);
export const PATCH = withData(handlePATCH);
export const DELETE = withData(handleDELETE);
