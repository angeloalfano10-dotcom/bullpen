import { withData } from "@/lib/data";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { purchaseCreditPack, switchSubscriptionTier } from "@/lib/engine";
import {
  getActiveCompanyId,
  getCompany,
  listCreditLedger,
  listCreditPacks,
  listInvoices,
} from "@/lib/store";
import { TIER_CONFIG } from "@/lib/seed";

const billingActionSchema = z.object({
  companyId: z.string().trim().optional(),
  action: z.enum(["buy_credits", "switch_tier"]),
  packId: z.string().trim().optional(),
  tier: z.enum(["starter", "growth", "scale"]).optional(),
});

async function handleGET(req: NextRequest) {
  try {
    const companyIdParam = req.nextUrl.searchParams.get("companyId");
    const companyId = getActiveCompanyId(companyIdParam);
    const company = getCompany(companyId) ?? null;
    const creditPacks = listCreditPacks();
    const invoices = listInvoices(companyId);
    const creditLedger = listCreditLedger(companyId);
    const totalRefundedCredits = creditLedger
      .filter((e) => e.type === "refund")
      .reduce((sum, e) => sum + Math.max(0, e.amount), 0);

    return NextResponse.json({
      data: {
        company,
        tiers: TIER_CONFIG,
        creditPacks,
        invoices,
        creditLedger,
        totalRefundedCredits,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: "Failed to load billing data", details: err instanceof Error ? err.message : undefined },
      { status: 500 }
    );
  }
}

async function handlePOST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const parsed = billingActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid billing request", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const companyId = getActiveCompanyId(parsed.data.companyId);

    if (parsed.data.action === "buy_credits") {
      if (!parsed.data.packId) {
        return NextResponse.json({ error: "packId is required to purchase credits." }, { status: 400 });
      }
      const result = purchaseCreditPack(companyId, parsed.data.packId);
      if (!result) {
        return NextResponse.json({ error: "Company or credit pack not found." }, { status: 404 });
      }
      return NextResponse.json(
        {
          data: result,
          message: `Added credits to ${result.company.name}. Invoice ${result.invoice.number} paid.`,
        },
        { status: 201 }
      );
    }

    if (!parsed.data.tier) {
      return NextResponse.json({ error: "tier is required to switch subscription." }, { status: 400 });
    }
    const result = switchSubscriptionTier(companyId, parsed.data.tier);
    if (!result) {
      return NextResponse.json({ error: "Company not found." }, { status: 404 });
    }
    return NextResponse.json({
      data: result,
      message: `Switched plan to ${TIER_CONFIG[parsed.data.tier].label}.`,
    });
  } catch (err) {
    return NextResponse.json(
      { error: "Billing action failed", details: err instanceof Error ? err.message : undefined },
      { status: 500 }
    );
  }
}

export const GET = withData(handleGET);
export const POST = withData(handlePOST);
