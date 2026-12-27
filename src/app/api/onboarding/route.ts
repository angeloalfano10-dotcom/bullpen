import { withData } from "@/lib/data";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { provisionCompanyPlan } from "@/lib/engine";
import { createApproval, listCompanies, updateCompany } from "@/lib/store";
import { generateId } from "@/lib/utils";

const approvedActionSchema = z.union([
  z.string(),
  z.object({
    title: z.string().trim().min(1),
    agentName: z.string().optional(),
    summary: z.string().optional(),
    type: z.string().optional(),
    proposedAction: z.string().optional(),
    estimatedCreditCost: z.number().optional(),
    decision: z.enum(["approved", "rejected", "edited", "tweaked", "pending"]).optional(),
    userNote: z.string().optional(),
  }),
]);

const onboardingSchema = z.object({
  prompt: z.string().trim().min(3, "Describe your company or goal in at least 3 characters.").max(2000),
  name: z.string().trim().max(120).optional(),
  companyName: z.string().trim().max(120).optional(),
  tagline: z.string().trim().max(240).optional(),
  industry: z.string().trim().max(80).optional(),
  city: z.string().trim().max(80).optional(),
  country: z.string().trim().max(80).optional(),
  autonomyLevel: z.enum(["supervised", "balanced", "autonomous"]).optional(),
  tier: z.enum(["starter", "growth", "scale"]).optional(),
  subscriptionTier: z.enum(["starter", "growth", "scale"]).optional(),
  approvedActions: z.array(approvedActionSchema).optional(),
});

async function handleGET() {
  try {
    const companies = listCompanies();
    return NextResponse.json({
      data: {
        activeCompanies: companies.length,
        latestCompany: companies[0] ?? null,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: "Failed to load onboarding status", details: err instanceof Error ? err.message : undefined },
      { status: 500 }
    );
  }
}

async function handlePOST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const parsed = onboardingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid onboarding payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const companyName = input.companyName ?? input.name;
    const tier = input.subscriptionTier ?? input.tier ?? "starter";

    const result = provisionCompanyPlan({
      prompt: input.prompt,
      name: companyName,
      industry: input.industry,
      city: input.city,
      country: input.country,
      tier,
    });

    // Apply optional tagline / autonomyLevel overrides cleanly.
    const patch: Partial<typeof result.company> = {};
    if (input.tagline?.trim()) patch.tagline = input.tagline.trim();
    if (input.autonomyLevel) patch.autonomyLevel = input.autonomyLevel;
    const finalCompany =
      Object.keys(patch).length > 0
        ? updateCompany(result.company.id, patch) ?? result.company
        : result.company;

    // Turn the idea's first tasks into approval cards; nothing runs until approved.
    const now = new Date().toISOString();
    for (const action of input.approvedActions ?? []) {
      if (typeof action === "string" || action.decision === "rejected") continue;
      const agent = result.agents.find((a) => a.name === action.agentName) ?? result.agents[0];
      const cost = Math.max(1, Math.round(action.estimatedCreditCost ?? 2));
      createApproval({
        id: generateId("apr"),
        companyId: finalCompany.id,
        agentId: agent.id,
        type: "task",
        title: action.title,
        what: action.proposedAction ?? action.title,
        why: action.summary,
        costLabel: `${cost} credits`,
        summary: action.proposedAction ?? action.title,
        rationale: action.summary ?? "",
        proposedAction: action.proposedAction ?? action.title,
        impactLabel: "Draft for your review",
        estimatedCreditCost: cost,
        riskLevel: "low",
        status: "pending",
        verificationStatus: "pending",
        createdAt: now,
      });
    }
    return NextResponse.json(
      {
        data: {
          ...result,
          company: finalCompany,
          tasks: [],
        },
        message: `${finalCompany.name} is set up.`,
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: "Failed to provision company", details: err instanceof Error ? err.message : undefined },
      { status: 500 }
    );
  }
}

export const GET = withData(handleGET);
export const POST = withData(handlePOST);
