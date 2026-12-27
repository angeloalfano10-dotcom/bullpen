import { withData } from "@/lib/data";
import { NextRequest, NextResponse } from "next/server";
import {
  getActiveCompanyId,
  getAnalytics,
  getCompany,
  getMorningNote,
  listAgents,
  listApprovals,
  listCampaigns,
  listCreditLedger,
  listFeeLedger,
  listMilestones,
  listPivotCards,
  listTasks,
} from "@/lib/store";

async function handleGET(req: NextRequest) {
  try {
    const companyIdParam = req.nextUrl.searchParams.get("companyId");
    const companyId = getActiveCompanyId(companyIdParam);

    const company = getCompany(companyId) ?? null;
    const series = getAnalytics();
    const feeLedger = listFeeLedger(companyId);
    const creditLedger = listCreditLedger(companyId);
    const milestones = listMilestones(companyId);
    const morningNote = getMorningNote(companyId);
    const pivotCards = listPivotCards(companyId);
    const tasks = listTasks(companyId);
    const approvals = listApprovals(companyId);
    const agents = listAgents(companyId);
    const campaigns = listCampaigns(companyId);

    const totalGrossSales = feeLedger.reduce((sum, e) => sum + e.grossSaleUsd, 0);
    const totalPlatformFees = feeLedger.reduce((sum, e) => sum + e.feeAmountUsd, 0);
    const totalNetSales = feeLedger.reduce((sum, e) => sum + e.netAmountUsd, 0);
    const totalAdSpend = campaigns.reduce((sum, c) => sum + c.spentUsd, 0);
    const totalCreditsUsed = tasks
      .filter((t) => !t.refunded)
      .reduce((sum, t) => sum + t.creditCost, 0);
    const totalRefundedCredits = creditLedger
      .filter((e) => e.type === "refund")
      .reduce((sum, e) => sum + Math.max(0, e.amount), 0);

    return NextResponse.json({
      data: {
        company,
        series,
        feeLedger,
        creditLedger,
        milestones,
        morningNote,
        pivotCards,
        summary: {
          revenueUsd: company?.monthlyRevenueUsd ?? totalGrossSales,
          totalGrossSales: Number(totalGrossSales.toFixed(2)),
          totalPlatformFees: Number(totalPlatformFees.toFixed(2)),
          totalNetSales: Number(totalNetSales.toFixed(2)),
          totalAdSpend: Number(totalAdSpend.toFixed(2)),
          totalCreditsUsed,
          totalRefundedCredits,
          activeTasks: tasks.filter((t) => t.status === "running" || t.status === "queued").length,
          completedTasks: tasks.filter((t) => t.status === "completed").length,
          refundedTasks: tasks.filter((t) => Boolean(t.refunded)).length,
          pendingApprovals: approvals.filter((a) => a.status === "pending").length,
          activeAgents: agents.filter(
            (a) => a.enabled !== false && (a.status === "active" || a.status === "working")
          ).length,
          creditBalance: company?.creditBalance ?? 0,
        },
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: "Failed to load analytics", details: err instanceof Error ? err.message : undefined },
      { status: 500 }
    );
  }
}

export const GET = withData(handleGET);
