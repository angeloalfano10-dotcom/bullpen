import { withData } from "@/lib/data";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { decideApproval } from "@/lib/engine";
import {
  createApproval,
  deleteApproval,
  getActiveCompanyId,
  getApproval,
  listAgents,
  listApprovals,
} from "@/lib/store";
import { generateId } from "@/lib/utils";
import type { ApprovalCard } from "@/types/polsia";

const createApprovalSchema = z.object({
  companyId: z.string().trim().optional(),
  agentId: z.string().trim().optional(),
  type: z
    .enum([
      "deploy",
      "ad_campaign",
      "email_reply",
      "site_change",
      "budget",
      "task",
      "nightshift",
      "infra",
      "outreach",
      "research",
    ])
    .optional()
    .default("task"),
  title: z.string().trim().min(1).max(180),
  what: z.string().trim().max(500).optional(),
  why: z.string().trim().max(500).optional(),
  costLabel: z.string().trim().max(160).optional(),
  verifyGate: z.string().trim().max(400).optional(),
  summary: z.string().trim().max(1000).optional().default(""),
  rationale: z.string().trim().max(1000).optional().default(""),
  proposedAction: z.string().trim().min(1).max(1000),
  impactLabel: z.string().trim().max(120).optional().default("Ready to execute"),
  estimatedCreditCost: z.number().int().min(1).max(100).optional().default(1),
  estimatedSpendUsd: z.number().min(0).optional(),
  riskLevel: z.enum(["low", "medium", "high"]).optional().default("low"),
  diffPreview: z.string().optional(),
});

const patchApprovalSchema = z.object({
  id: z.string().trim().optional(),
  approvalId: z.string().trim().optional(),
  ids: z.array(z.string().trim().min(1)).optional(),
  action: z.enum(["approve", "reject", "skip", "edit", "tweak", "expire", "batch_approve"]).optional(),
  status: z.enum(["approved", "rejected", "tweaked", "edited", "expired", "pending"]).optional(),
  userNote: z.string().trim().max(1000).optional(),
  proposedAction: z.string().trim().max(1000).optional(),
});

function resolveDecision(
  action?: "approve" | "reject" | "skip" | "edit" | "tweak" | "expire" | "batch_approve",
  status?: "approved" | "rejected" | "tweaked" | "edited" | "expired" | "pending"
): "approved" | "rejected" | "tweaked" | "edited" | "expired" {
  if (action === "approve" || action === "batch_approve" || status === "approved") return "approved";
  if (action === "reject" || action === "skip" || status === "rejected") return "rejected";
  if (action === "expire" || status === "expired") return "expired";
  if (action === "tweak" || status === "tweaked") return "tweaked";
  if (action === "edit" || status === "edited") return "edited";
  return "approved";
}

async function handleGET(req: NextRequest) {
  try {
    const id = req.nextUrl.searchParams.get("id");
    if (id) {
      const card = getApproval(id);
      if (!card) {
        return NextResponse.json({ error: "Approval card not found" }, { status: 404 });
      }
      return NextResponse.json({ data: card });
    }

    const companyId = req.nextUrl.searchParams.get("companyId");
    const statusFilter = req.nextUrl.searchParams.get("status");
    let approvals = listApprovals(companyId ? getActiveCompanyId(companyId) : undefined);

    if (statusFilter && statusFilter !== "all") {
      approvals = approvals.filter((a) => a.status === statusFilter);
    }

    return NextResponse.json({ data: approvals });
  } catch (err) {
    return NextResponse.json(
      { error: "Failed to load approvals", details: err instanceof Error ? err.message : undefined },
      { status: 500 }
    );
  }
}

async function handlePOST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const parsed = createApprovalSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid approval payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const companyId = getActiveCompanyId(parsed.data.companyId);
    const agents = listAgents(companyId);
    const now = new Date().toISOString();

    const credits = parsed.data.estimatedCreditCost;
    const spend = parsed.data.estimatedSpendUsd;

    const card: ApprovalCard = {
      id: generateId("apr"),
      companyId,
      agentId: parsed.data.agentId || agents[0]?.id || "ag_elena",
      type: parsed.data.type,
      title: parsed.data.title,
      what: parsed.data.what || parsed.data.summary || parsed.data.proposedAction,
      why: parsed.data.why || parsed.data.rationale || parsed.data.impactLabel,
      costLabel:
        parsed.data.costLabel ||
        `${credits} ${credits === 1 ? "credit" : "credits"} · ${spend ? `$${spend} max spend` : "$0 external spend"}`,
      verifyGate:
        parsed.data.verifyGate ||
        "Auto-verifies outcome before settling credits; 100% credit refund if check fails.",
      summary: parsed.data.summary || parsed.data.what || parsed.data.proposedAction,
      rationale: parsed.data.rationale || parsed.data.why || "",
      proposedAction: parsed.data.proposedAction,
      impactLabel: parsed.data.impactLabel,
      estimatedCreditCost: credits,
      estimatedSpendUsd: spend,
      riskLevel: parsed.data.riskLevel,
      status: "pending",
      verificationStatus: "pending",
      diffPreview: parsed.data.diffPreview,
      createdAt: now,
    };

    const created = createApproval(card);
    return NextResponse.json({ data: created, message: "Approval card created." }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: "Failed to create approval card", details: err instanceof Error ? err.message : undefined },
      { status: 500 }
    );
  }
}

async function handlePATCH(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const parsed = patchApprovalSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid approval decision payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { id, approvalId, ids, action, status, userNote, proposedAction } = parsed.data;

    if (action === "batch_approve" || (ids && ids.length > 0)) {
      const targetIds = ids ?? [];
      if (targetIds.length === 0) {
        return NextResponse.json({ error: "No approval ids provided" }, { status: 400 });
      }
      const results = targetIds
        .map((targetId) => decideApproval(targetId, "approved", { userNote }))
        .filter((r): r is NonNullable<typeof r> => r !== null && !r.blocked);
      return NextResponse.json({
        data: results.map((r) => r.approval),
        tasks: results.map((r) => r.task).filter(Boolean),
        message: `Approved ${results.length} item(s).`,
      });
    }

    const targetId = id || approvalId;
    if (!targetId) {
      return NextResponse.json({ error: "Missing approval id" }, { status: 400 });
    }

    const decision = resolveDecision(action, status);
    const result = decideApproval(targetId, decision, { userNote, proposedAction });
    if (!result) {
      return NextResponse.json({ error: "Approval card not found" }, { status: 404 });
    }

    if (result.blocked) {
      return NextResponse.json({ error: result.message, message: result.message }, { status: 409 });
    }

    return NextResponse.json({
      data: result.approval,
      task: result.task,
      company: result.company,
      idempotent: result.idempotent ?? false,
      message: result.message,
    });
  } catch (err) {
    return NextResponse.json(
      { error: "Failed to process approval", details: err instanceof Error ? err.message : undefined },
      { status: 500 }
    );
  }
}

async function handleDELETE(req: NextRequest) {
  try {
    const id = req.nextUrl.searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Missing approval id" }, { status: 400 });
    }
    const deleted = deleteApproval(id);
    if (!deleted) {
      return NextResponse.json({ error: "Approval card not found" }, { status: 404 });
    }
    return NextResponse.json({ data: { id, deleted: true }, message: "Approval card removed." });
  } catch (err) {
    return NextResponse.json(
      { error: "Failed to delete approval card", details: err instanceof Error ? err.message : undefined },
      { status: 500 }
    );
  }
}

export const GET = withData(handleGET);
export const POST = withData(handlePOST);
export const PATCH = withData(handlePATCH);
export const DELETE = withData(handleDELETE);
