import { withData } from "@/lib/data";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  createCompany,
  deleteCompany,
  getCompany,
  getMorningNote,
  listAgents,
  listApprovals,
  listCompanies,
  listCreditLedger,
  listMilestones,
  listPivotCards,
  listTasks,
  updateCompany,
  updatePivotCard,
} from "@/lib/store";
import { generateId, slugify } from "@/lib/utils";
import { AD_MARKUP_RATE, PLATFORM_FEE_RATE, TIER_CONFIG } from "@/lib/seed";
import type { Company } from "@/types/polsia";

const createCompanySchema = z.object({
  name: z.string().trim().min(1).max(120),
  tagline: z.string().trim().max(240).optional().default(""),
  description: z.string().trim().max(1000).optional().default(""),
  industry: z.string().trim().max(80).optional().default("Local Business & Services"),
  city: z.string().trim().max(80).optional(),
  country: z.string().trim().max(80).optional(),
  domain: z.string().trim().max(160).optional(),
  customDomain: z.string().trim().max(160).optional(),
  autonomyLevel: z.enum(["supervised", "balanced", "autonomous"]).optional().default("balanced"),
  subscriptionTier: z.enum(["starter", "growth", "scale"]).optional().default("starter"),
});

const patchCompanySchema = z.object({
  id: z.string().trim().min(1),
  name: z.string().trim().min(1).max(120).optional(),
  tagline: z.string().trim().max(240).optional(),
  description: z.string().trim().max(1000).optional(),
  industry: z.string().trim().max(80).optional(),
  city: z.string().trim().max(80).optional(),
  country: z.string().trim().max(80).optional(),
  customDomain: z.string().trim().max(160).optional(),
  stage: z.enum(["idea", "building", "live", "scaling"]).optional(),
  status: z.enum(["provisioning", "active", "paused"]).optional(),
  autonomyLevel: z.enum(["supervised", "balanced", "autonomous"]).optional(),
  subscriptionTier: z.enum(["starter", "growth", "scale"]).optional(),
  creditBalance: z.number().int().min(0).optional(),
  pivotCardId: z.string().trim().optional(),
  pivotStatus: z.enum(["suggested", "accepted", "dismissed"]).optional(),
});

async function handleGET(req: NextRequest) {
  try {
    const id = req.nextUrl.searchParams.get("id");
    const includeDetails = req.nextUrl.searchParams.get("include") === "details";

    if (id) {
      const company = getCompany(id);
      if (!company) {
        return NextResponse.json({ error: "Company not found" }, { status: 404 });
      }
      if (includeDetails) {
        return NextResponse.json({
          data: {
            ...company,
            agents: listAgents(company.id),
            tasks: listTasks(company.id),
            approvals: listApprovals(company.id),
            milestones: listMilestones(company.id),
            morningNote: getMorningNote(company.id),
            pivotCards: listPivotCards(company.id),
            creditLedger: listCreditLedger(company.id),
          },
        });
      }
      return NextResponse.json({ data: company });
    }

    const companies = listCompanies();
    return NextResponse.json({ data: companies });
  } catch (err) {
    return NextResponse.json(
      { error: "Failed to load companies", details: err instanceof Error ? err.message : undefined },
      { status: 500 }
    );
  }
}

async function handlePOST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const parsed = createCompanySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid company payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const now = new Date().toISOString();
    const {
      name,
      tagline,
      description,
      industry,
      city,
      country,
      domain,
      customDomain,
      autonomyLevel,
      subscriptionTier,
    } = parsed.data;
    const slug = `${slugify(name) || "company"}-${Math.random().toString(36).slice(2, 5)}`;
    const tierCfg = TIER_CONFIG[subscriptionTier];
    const initials = name
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? "P")
      .join("");

    const company: Company = {
      id: generateId("comp"),
      name,
      slug,
      tagline,
      description,
      industry,
      city,
      country,
      domain: domain || `${slug}.polsia.app`,
      customDomain,
      logoInitials: initials || "PO",
      stage: "building",
      status: "active",
      autonomyLevel,
      subscriptionTier,
      monthlyPriceUsd: tierCfg.monthlyPriceUsd,
      creditBalance: tierCfg.includedCredits,
      creditsUsedThisMonth: 0,
      monthlyRevenueUsd: 0,
      monthlyOrdersCount: 0,
      platformFeeRate: PLATFORM_FEE_RATE,
      adMarkupRate: AD_MARKUP_RATE,
      activeAgentsCount: 0,
      pendingApprovalsCount: 0,
      nextNightshiftAt: new Date(Date.now() + 8 * 3_600_000).toISOString(),
      createdAt: now,
      updatedAt: now,
    };

    const created = createCompany(company);
    return NextResponse.json({ data: created, message: "Company created." }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: "Failed to create company", details: err instanceof Error ? err.message : undefined },
      { status: 500 }
    );
  }
}

async function handlePATCH(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const parsed = patchCompanySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid company update payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { id, pivotCardId, pivotStatus, ...patch } = parsed.data;
    if (pivotCardId && pivotStatus) {
      updatePivotCard(pivotCardId, { status: pivotStatus });
    }

    const updated = updateCompany(id, patch);
    if (!updated) {
      return NextResponse.json({ error: "Company not found" }, { status: 404 });
    }
    return NextResponse.json({ data: updated, message: "Company updated." });
  } catch (err) {
    return NextResponse.json(
      { error: "Failed to update company", details: err instanceof Error ? err.message : undefined },
      { status: 500 }
    );
  }
}

async function handleDELETE(req: NextRequest) {
  try {
    const id = req.nextUrl.searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Missing company id" }, { status: 400 });
    }
    const deleted = deleteCompany(id);
    if (!deleted) {
      return NextResponse.json({ error: "Company not found" }, { status: 404 });
    }
    return NextResponse.json({ data: { id, deleted: true }, message: "Company deleted." });
  } catch (err) {
    return NextResponse.json(
      { error: "Failed to delete company", details: err instanceof Error ? err.message : undefined },
      { status: 500 }
    );
  }
}

export const GET = withData(handleGET);
export const POST = withData(handlePOST);
export const PATCH = withData(handlePATCH);
export const DELETE = withData(handleDELETE);
