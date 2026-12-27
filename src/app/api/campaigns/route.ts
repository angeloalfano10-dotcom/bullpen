import { withData } from "@/lib/data";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AD_MARKUP_RATE } from "@/lib/seed";
import {
  createCampaign,
  deleteCampaign,
  getActiveCompanyId,
  getCampaign,
  listCampaigns,
  updateCampaign,
} from "@/lib/store";
import { generateId } from "@/lib/utils";
import type { AdCampaign } from "@/types/polsia";

const createCampaignSchema = z.object({
  companyId: z.string().trim().optional(),
  name: z.string().trim().min(1, "Campaign name is required.").max(160),
  platform: z.enum(["meta", "google", "tiktok", "x", "linkedin"]).optional().default("meta"),
  objective: z.enum(["traffic", "leads", "conversions", "awareness"]).optional().default("conversions"),
  status: z
    .enum(["draft", "pending_approval", "active", "paused", "completed"])
    .optional()
    .default("active"),
  mediaBudgetUsd: z.number().min(10).max(1_000_000),
  headline: z.string().trim().min(1).max(160).optional().default("Ship faster with autonomous AI."),
  bodyCopy: z.string().trim().max(1000).optional().default("Just say yes. Bullpen builds, deploys, and optimizes while you sleep."),
  ctaText: z.string().trim().max(60).optional().default("Learn more"),
  landingPath: z.string().trim().max(160).optional().default("/"),
  audienceTags: z.array(z.string().trim().min(1)).optional().default(["Founders", "SaaS"]),
});

const patchCampaignSchema = z.object({
  id: z.string().trim().min(1),
  name: z.string().trim().min(1).max(160).optional(),
  status: z.enum(["draft", "pending_approval", "active", "paused", "completed"]).optional(),
  mediaBudgetUsd: z.number().min(10).max(1_000_000).optional(),
  headline: z.string().trim().optional(),
  bodyCopy: z.string().trim().optional(),
  ctaText: z.string().trim().optional(),
  audienceTags: z.array(z.string().trim()).optional(),
});

async function handleGET(req: NextRequest) {
  try {
    const id = req.nextUrl.searchParams.get("id");
    if (id) {
      const campaign = getCampaign(id);
      if (!campaign) {
        return NextResponse.json({ error: "Campaign not found" }, { status: 404 });
      }
      return NextResponse.json({ data: campaign });
    }

    const companyId = req.nextUrl.searchParams.get("companyId");
    const campaigns = listCampaigns(companyId ? getActiveCompanyId(companyId) : undefined);
    return NextResponse.json({ data: campaigns });
  } catch (err) {
    return NextResponse.json(
      { error: "Failed to load campaigns", details: err instanceof Error ? err.message : undefined },
      { status: 500 }
    );
  }
}

async function handlePOST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const parsed = createCampaignSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid campaign payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const now = new Date().toISOString();
    const companyId = getActiveCompanyId(parsed.data.companyId);
    const mediaBudgetUsd = Number(parsed.data.mediaBudgetUsd.toFixed(2));
    const managedFeeUsd = Number((mediaBudgetUsd * AD_MARKUP_RATE).toFixed(2));
    const totalBudgetUsd = Number((mediaBudgetUsd + managedFeeUsd).toFixed(2));

    const campaign: AdCampaign = {
      id: generateId("cmp"),
      companyId,
      name: parsed.data.name,
      platform: parsed.data.platform,
      objective: parsed.data.objective,
      status: parsed.data.status,
      mediaBudgetUsd,
      markupRate: AD_MARKUP_RATE,
      managedFeeUsd,
      totalBudgetUsd,
      spentUsd: 0,
      impressions: 0,
      clicks: 0,
      conversions: 0,
      ctr: 0,
      roas: 0,
      headline: parsed.data.headline,
      bodyCopy: parsed.data.bodyCopy,
      ctaText: parsed.data.ctaText,
      landingPath: parsed.data.landingPath,
      audienceTags: parsed.data.audienceTags,
      startDate: now,
      createdAt: now,
      updatedAt: now,
    };

    const created = createCampaign(campaign);
    return NextResponse.json(
      { data: created, message: `Campaign ${created.status === "active" ? "launched" : "saved as draft"}.` },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: "Failed to create campaign", details: err instanceof Error ? err.message : undefined },
      { status: 500 }
    );
  }
}

async function handlePATCH(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const parsed = patchCampaignSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid campaign update payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { id, mediaBudgetUsd, ...rest } = parsed.data;
    const patch: Partial<AdCampaign> = { ...rest };
    if (typeof mediaBudgetUsd === "number") {
      patch.mediaBudgetUsd = Number(mediaBudgetUsd.toFixed(2));
      patch.managedFeeUsd = Number((mediaBudgetUsd * AD_MARKUP_RATE).toFixed(2));
      patch.totalBudgetUsd = Number((patch.mediaBudgetUsd + patch.managedFeeUsd).toFixed(2));
    }

    const updated = updateCampaign(id, patch);
    if (!updated) {
      return NextResponse.json({ error: "Campaign not found" }, { status: 404 });
    }
    return NextResponse.json({ data: updated, message: "Campaign updated." });
  } catch (err) {
    return NextResponse.json(
      { error: "Failed to update campaign", details: err instanceof Error ? err.message : undefined },
      { status: 500 }
    );
  }
}

async function handleDELETE(req: NextRequest) {
  try {
    const id = req.nextUrl.searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Missing campaign id" }, { status: 400 });
    }
    const deleted = deleteCampaign(id);
    if (!deleted) {
      return NextResponse.json({ error: "Campaign not found" }, { status: 404 });
    }
    return NextResponse.json({ data: { id, deleted: true }, message: "Campaign deleted." });
  } catch (err) {
    return NextResponse.json(
      { error: "Failed to delete campaign", details: err instanceof Error ? err.message : undefined },
      { status: 500 }
    );
  }
}

export const GET = withData(handleGET);
export const POST = withData(handlePOST);
export const PATCH = withData(handlePATCH);
export const DELETE = withData(handleDELETE);
