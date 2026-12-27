"use client";

import * as React from "react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import {
  ArrowDownRight,
  ArrowUpRight,
  Check,
  DollarSign,
  Download,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  TrendingUp,
  Wallet,
  Zap,
} from "lucide-react";
import { AppShell, type ShellCompany } from "@/components/layout";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  EmptyState,
  Skeleton,
  Tabs,
} from "@/components/ui";
import { formatCurrency, formatDate, formatNumber } from "@/lib/utils";
import {
  DEFAULT_CREDIT_PACKS,
  SUBSCRIPTION_TIERS,
  type TierPlan,
} from "./constants";
import type {
  AnalyticsPoint,
  Company,
  CreditLedgerEntry,
  CreditPack,
  FeeLedgerEntry,
  SubscriptionTier,
} from "@/types/polsia";

interface AnalyticsPayload {
  analytics?: AnalyticsPoint[];
  series?: AnalyticsPoint[];
  feeLedger?: FeeLedgerEntry[];
  creditLedger?: CreditLedgerEntry[];
  company?: Company;
  summary?: {
    revenueUsd?: number;
    totalGrossSales?: number;
    totalAdSpend?: number;
    totalCreditsUsed?: number;
    totalRefundedCredits?: number;
    creditBalance?: number;
  };
}

type DateRange = "7d" | "14d" | "30d";

interface ChartTooltipProps {
  active?: boolean;
  label?: string;
  payload?: Array<{
    name?: string;
    value?: number;
    color?: string;
  }>;
}

function MoneyChartTooltip({ active, label, payload }: ChartTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="rounded-xl border border-[#E6E4E0] bg-white px-3.5 py-2.5 shadow-lg">
      <p className="mb-1.5 text-[11px] font-semibold text-[#0F0F0E]">{label}</p>
      <div className="space-y-1">
        {payload.map((entry, idx) => (
          <div key={idx} className="flex items-center justify-between gap-4 text-xs">
            <span className="flex items-center gap-1.5 text-[#6F6C66]">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: entry.color ?? "#0F172A" }}
              />
              {entry.name}
            </span>
            <span className="font-semibold text-[#0F0F0E] tabular-nums">
              {formatCurrency(Number(entry.value ?? 0))}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AnalyticsView() {
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [series, setSeries] = React.useState<AnalyticsPoint[]>([]);
  const [feeLedger, setFeeLedger] = React.useState<FeeLedgerEntry[]>([]);
  const [creditLedger, setCreditLedger] = React.useState<CreditLedgerEntry[]>([]);
  const [companies, setCompanies] = React.useState<Company[]>([]);
  const [activeCompanyId, setActiveCompanyId] = React.useState<string>("");
  const [storePacks, setStorePacks] = React.useState<CreditPack[]>([]);
  const [range, setRange] = React.useState<DateRange>("14d");
  const [ledgerTab, setLedgerTab] = React.useState<"credits" | "payouts">("credits");
  const [busyAction, setBusyAction] = React.useState<string | null>(null);

  const fetchData = React.useCallback(async (companyId?: string) => {
    setLoading(true);
    setError(null);
    try {
      const qs = companyId ? `?companyId=${encodeURIComponent(companyId)}` : "";
      const [analyticsRes, companiesRes, billingRes] = await Promise.all([
        fetch(`/api/analytics${qs}`, { cache: "no-store" }),
        fetch("/api/companies", { cache: "no-store" }),
        fetch(`/api/billing${qs}`, { cache: "no-store" }),
      ]);

      if (!analyticsRes.ok) {
        throw new Error(`Could not load money overview (${analyticsRes.status})`);
      }

      const analyticsJson = await analyticsRes.json();
      const raw = (analyticsJson?.data ?? analyticsJson) as AnalyticsPayload;

      setSeries(raw.series ?? raw.analytics ?? []);
      setFeeLedger(raw.feeLedger ?? []);
      setCreditLedger(raw.creditLedger ?? []);

      if (billingRes.ok) {
        const billJson = await billingRes.json();
        const billData = billJson?.data ?? billJson;
        if (Array.isArray(billData?.creditPacks)) {
          setStorePacks(billData.creditPacks);
        }
      }

      if (companiesRes.ok) {
        const compJson = await companiesRes.json();
        const listRaw = compJson?.data ?? compJson?.companies ?? compJson;
        const compList: Company[] = Array.isArray(listRaw)
          ? listRaw
          : Array.isArray(listRaw?.companies)
            ? listRaw.companies
            : [];
        setCompanies(compList);
        if (!companyId && compList.length > 0) {
          setActiveCompanyId(raw.company?.id ?? compList[0].id);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load money view.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void fetchData();
  }, [fetchData]);

  const handleSelectCompany = (id: string) => {
    setActiveCompanyId(id);
    void fetchData(id);
  };

  const currentCompany =
    companies.find((c) => c.id === activeCompanyId) ?? companies[0];
  const currentTierId: SubscriptionTier =
    currentCompany?.subscriptionTier ?? "growth";

  const shellCompanies: ShellCompany[] = companies.map((c) => ({
    id: c.id,
    name: c.name,
    domain: c.customDomain ?? c.domain,
    plan:
      SUBSCRIPTION_TIERS.find((t) => t.id === c.subscriptionTier)?.name ??
      c.subscriptionTier,
    credits: c.creditBalance,
  }));

  const filteredSeries = React.useMemo(() => {
    const count = range === "7d" ? 7 : range === "14d" ? 14 : 30;
    return series.slice(-count);
  }, [series, range]);

  const totals = React.useMemo(() => {
    return filteredSeries.reduce(
      (acc, point) => {
        acc.revenue += point.revenueUsd;
        acc.expenses += point.adSpendUsd;
        acc.netProfit += point.revenueUsd - point.adSpendUsd;
        acc.conversions += point.conversions;
        return acc;
      },
      { revenue: 0, expenses: 0, netProfit: 0, conversions: 0 }
    );
  }, [filteredSeries]);

  const refundedCreditsTotal = React.useMemo(
    () =>
      creditLedger
        .filter((e) => e.type === "refund")
        .reduce((sum, e) => sum + Math.max(0, e.amount), 0),
    [creditLedger]
  );

  const usedCreditsTotal = React.useMemo(
    () =>
      creditLedger
        .filter((e) => e.type === "settle" || e.type === "reserve")
        .reduce((sum, e) => sum + Math.abs(e.amount), 0),
    [creditLedger]
  );

  const profitMarginPct =
    totals.revenue > 0 ? Math.round((totals.netProfit / totals.revenue) * 100) : 0;

  const handleSwitchTier = async (tier: TierPlan) => {
    setBusyAction(tier.id);
    setNotice(null);
    setError(null);
    try {
      const res = await fetch("/api/billing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "switch_tier",
          tier: tier.id,
          companyId: currentCompany?.id,
        }),
      });
      if (!res.ok) throw new Error(`Plan update failed (${res.status})`);
      setNotice(
        `Switched to ${tier.name} ($${tier.priceUsd}/mo · ${tier.includedCredits} credits included · 0% revenue share).`
      );
      await fetchData(currentCompany?.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not switch plan.");
    } finally {
      setBusyAction(null);
    }
  };

  const handleBuyCreditPack = async (pack: CreditPack, index: number) => {
    setBusyAction(pack.id);
    setNotice(null);
    setError(null);
    try {
      const matchedPackId =
        storePacks.find((p) => p.id === pack.id)?.id ??
        storePacks[index]?.id ??
        storePacks[0]?.id ??
        pack.id;
      const res = await fetch("/api/billing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "buy_credits",
          packId: matchedPackId,
          companyId: currentCompany?.id,
        }),
      });
      if (!res.ok) throw new Error(`Top-up failed (${res.status})`);
      setNotice(
        `Added ${pack.credits} credits (${pack.name} · $${pack.priceUsd}). Credits never expire.`
      );
      await fetchData(currentCompany?.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add credits.");
    } finally {
      setBusyAction(null);
    }
  };

  const handleExportCsv = () => {
    const header = ["Date", "Order", "Description", "Customer Paid (USD)", "Your Payout (USD)"];
    const rows = feeLedger.map((entry) => [
      entry.date,
      entry.orderRef,
      `"${entry.description.replace(/"/g, '""')}"`,
      entry.grossSaleUsd.toFixed(2),
      entry.grossSaleUsd.toFixed(2),
    ]);
    const csv = [header.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `money-payouts-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const ledgerBadge = (entry: CreditLedgerEntry) => {
    switch (entry.type) {
      case "refund":
        return (
          <Badge variant="refunded" dot>
            Auto-Refunded
          </Badge>
        );
      case "grant":
        return <Badge variant="verified">Grant</Badge>;
      case "purchase":
        return <Badge variant="verified">Top-Up</Badge>;
      case "reserve":
      case "settle":
      default:
        return <Badge variant="default">Used</Badge>;
    }
  };

  return (
    <AppShell
      title="Money"
      subtitle="Clear profit, transparent credit history, and simple plan controls — prepared by John."
      companies={shellCompanies}
      activeCompanyId={activeCompanyId}
      onSelectCompany={handleSelectCompany}
      credits={currentCompany?.creditBalance}
      pendingApprovals={currentCompany?.pendingApprovalsCount}
      headerActions={
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg border border-[#E6E4E0] bg-white p-0.5">
            {(["7d", "14d", "30d"] as DateRange[]).map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => setRange(opt)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                  range === opt
                    ? "bg-[#0F0F0E] text-white"
                    : "text-[#6F6C66] hover:text-[#0F0F0E]"
                }`}
              >
                {opt.toUpperCase()}
              </button>
            ))}
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void fetchData(activeCompanyId || undefined)}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          >
            Refresh
          </Button>
        </div>
      }
    >
      {error && (
        <div className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
          {error}
        </div>
      )}
      {notice && (
        <div className="mb-5 flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
          <span className="flex items-center gap-2 font-medium">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            {notice}
          </span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-xs font-medium underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* 4 Headline Numbers */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border-[#E6E4E0] bg-white">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#6F6C66]">Revenue</span>
              <DollarSign className="h-4 w-4 text-slate-400" />
            </div>
            {loading ? (
              <Skeleton className="mt-3 h-8 w-28" />
            ) : (
              <p className="mt-2 text-2xl font-semibold tracking-tight text-[#0F0F0E] tabular-nums">
                {formatCurrency(totals.revenue, { decimals: 0 })}
              </p>
            )}
            <p className="mt-1 flex items-center gap-1 text-xs text-emerald-600">
              <ArrowUpRight className="h-3.5 w-3.5" />
              {formatNumber(totals.conversions)} paying customers · 0% share taken
            </p>
          </CardContent>
        </Card>

        <Card className="border-[#E6E4E0] bg-white">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#6F6C66]">Expenses</span>
              <ArrowDownRight className="h-4 w-4 text-slate-400" />
            </div>
            {loading ? (
              <Skeleton className="mt-3 h-8 w-24" />
            ) : (
              <p className="mt-2 text-2xl font-semibold tracking-tight text-[#0F0F0E] tabular-nums">
                {formatCurrency(totals.expenses, { decimals: 0 })}
              </p>
            )}
            <p className="mt-1 text-xs text-[#6F6C66]">
              Ads &amp; operating spend in last {range.replace("d", " days")}
            </p>
          </CardContent>
        </Card>

        <Card className="border-[#E6E4E0] bg-white">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#6F6C66]">Net Profit</span>
              <TrendingUp className="h-4 w-4 text-emerald-600" />
            </div>
            {loading ? (
              <Skeleton className="mt-3 h-8 w-28" />
            ) : (
              <p className="mt-2 text-2xl font-semibold tracking-tight text-emerald-700 tabular-nums">
                {formatCurrency(totals.netProfit, { decimals: 0 })}
              </p>
            )}
            <p className="mt-1 text-xs text-[#6F6C66]">
              {profitMarginPct}% profit margin kept by you
            </p>
          </CardContent>
        </Card>

        <Card className="border-[#E6E4E0] bg-white">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#6F6C66]">Credits Left</span>
              <Zap className="h-4 w-4 text-amber-500" />
            </div>
            {loading ? (
              <Skeleton className="mt-3 h-8 w-20" />
            ) : (
              <p className="mt-2 text-2xl font-semibold tracking-tight text-[#0F0F0E] tabular-nums">
                {formatNumber(currentCompany?.creditBalance ?? 0)}
              </p>
            )}
            <p className="mt-1 text-xs text-rose-600">
              {refundedCreditsTotal > 0
                ? `+${refundedCreditsTotal} credits auto-refunded`
                : "Protected by 100% Auto-Refund"}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* John's Plain-English Weekly Takeaway */}
      <Card className="mt-5 border-[#E6E4E0] bg-white">
        <CardContent className="flex flex-col gap-3 p-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-slate-600" />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-[#0F0F0E]">
                  John&apos;s Weekly Takeaway
                </span>
                <Badge variant="default">John · Finance · Free recap</Badge>
              </div>
              <p className="mt-1.5 text-sm leading-relaxed text-[#334155]">
                You brought in{" "}
                <strong className="text-[#0F0F0E]">
                  {formatCurrency(totals.revenue, { decimals: 0 })}
                </strong>{" "}
                and kept{" "}
                <strong className="text-emerald-700">
                  {formatCurrency(totals.netProfit, { decimals: 0 })} in Net Profit ({profitMarginPct}% margin)
                </strong>{" "}
                over the last {range.replace("d", " days")}. Your team spent{" "}
                <strong className="text-[#0F0F0E]">{usedCreditsTotal} credits</strong>
                {refundedCreditsTotal > 0 ? (
                  <>
                    , and{" "}
                    <strong className="text-rose-600">
                      {refundedCreditsTotal} credits were automatically refunded
                    </strong>{" "}
                    under our No-Burn Guarantee.
                  </>
                ) : (
                  " with zero wasted runs."
                )}
              </p>
            </div>
          </div>
          <Badge variant="verified" className="shrink-0">
            0% Revenue Share
          </Badge>
        </CardContent>
      </Card>

      {/* Simple Revenue & Profit Chart */}
      <Card className="mt-5 border-[#E6E4E0] bg-white">
        <CardHeader className="pb-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-sm text-[#0F0F0E]">
                Revenue &amp; Net Profit
              </CardTitle>
              <CardDescription className="text-xs text-[#6F6C66]">
                Daily sales compared to what you keep after expenses.
              </CardDescription>
            </div>
            <div className="flex items-center gap-4 text-xs text-[#6F6C66]">
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#0F0F0E]" />
                Revenue
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                Net Profit
              </span>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <Skeleton className="h-64 w-full" />
          ) : filteredSeries.length === 0 ? (
            <EmptyState
              icon={<Wallet className="h-5 w-5" />}
              title="No sales recorded yet"
              description="As soon as your first customer pays via Stripe, daily revenue and profit will appear here."
            />
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={filteredSeries.map((pt) => ({
                    ...pt,
                    cleanProfit: Math.max(0, pt.revenueUsd - pt.adSpendUsd),
                  }))}
                  margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="moneyRevGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#0F172A" stopOpacity={0.12} />
                      <stop offset="95%" stopColor="#0F172A" stopOpacity={0.01} />
                    </linearGradient>
                    <linearGradient id="moneyProfitGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10B981" stopOpacity={0.2} />
                      <stop offset="95%" stopColor="#10B981" stopOpacity={0.01} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EAEAEA" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: "#64748B" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: "#64748B" }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => `$${v}`}
                  />
                  <Tooltip content={<MoneyChartTooltip />} />
                  <Area
                    type="monotone"
                    dataKey="revenueUsd"
                    name="Revenue"
                    stroke="#0F172A"
                    strokeWidth={2}
                    fill="url(#moneyRevGrad)"
                  />
                  <Area
                    type="monotone"
                    dataKey="cleanProfit"
                    name="Net Profit"
                    stroke="#10B981"
                    strokeWidth={2}
                    fill="url(#moneyProfitGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Transparent Payouts & Credit Ledger */}
      <Card className="mt-5 border-[#E6E4E0] bg-white">
        <CardHeader className="pb-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <CardTitle className="text-sm text-[#0F0F0E]">
                  Transparent Payouts &amp; Credit Ledger
                </CardTitle>
                <Badge variant="refunded">
                  <RotateCcw className="mr-1 h-3 w-3" />
                  No-Burn Guarantee · 100% Auto-Refund
                </Badge>
              </div>
              <CardDescription className="mt-1 text-xs text-[#6F6C66]">
                Every credit grant, task charge, and automatic refund is logged permanently. Failed tasks cost you $0.
              </CardDescription>
            </div>

            <div className="flex items-center gap-2">
              <Tabs
                value={ledgerTab}
                onChange={(v) => setLedgerTab(v as "credits" | "payouts")}
                items={[
                  { value: "credits", label: "Credit Ledger", count: creditLedger.length },
                  { value: "payouts", label: "Customer Payouts", count: feeLedger.length },
                ]}
              />
              {ledgerTab === "payouts" && (
                <Button
                  variant="outline"
                  size="xs"
                  onClick={handleExportCsv}
                  disabled={feeLedger.length === 0}
                  leftIcon={<Download className="h-3.5 w-3.5" />}
                >
                  CSV
                </Button>
              )}
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {loading ? (
            <div className="space-y-2 p-5">
              <Skeleton className="h-9 w-full" />
              <Skeleton className="h-9 w-full" />
              <Skeleton className="h-9 w-full" />
            </div>
          ) : ledgerTab === "credits" ? (
            creditLedger.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  title="No credit activity yet"
                  description="Credit grants, task usage, and automatic refunds will appear here."
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-y border-[#E6E4E0] bg-[#FAFAF9] text-[11px] font-semibold text-[#6F6C66]">
                    <tr>
                      <th className="px-5 py-2.5">Date</th>
                      <th className="px-5 py-2.5">Type</th>
                      <th className="px-5 py-2.5">What happened</th>
                      <th className="px-5 py-2.5 text-right">Credits</th>
                      <th className="px-5 py-2.5 text-right">Balance After</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E6E4E0]">
                    {creditLedger.map((entry) => {
                      const isRefund = entry.type === "refund";
                      return (
                        <tr
                          key={entry.id}
                          className={
                            isRefund
                              ? "bg-rose-50/45 transition-colors hover:bg-rose-50/70"
                              : "transition-colors hover:bg-[#FAFAF9]"
                          }
                        >
                          <td className="whitespace-nowrap px-5 py-3 text-[#6F6C66] tabular-nums">
                            {formatDate(entry.createdAt)}
                          </td>
                          <td className="whitespace-nowrap px-5 py-3">
                            {ledgerBadge(entry)}
                          </td>
                          <td className="px-5 py-3 font-medium text-[#0F0F0E]">
                            {entry.reason}
                          </td>
                          <td
                            className={`whitespace-nowrap px-5 py-3 text-right font-semibold tabular-nums ${
                              isRefund
                                ? "text-rose-600"
                                : entry.amount > 0
                                  ? "text-emerald-700"
                                  : "text-[#0F0F0E]"
                            }`}
                          >
                            {entry.amount > 0 ? `+${entry.amount}` : entry.amount}
                          </td>
                          <td className="whitespace-nowrap px-5 py-3 text-right text-[#6F6C66] tabular-nums">
                            {formatNumber(entry.balanceAfter)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )
          ) : feeLedger.length === 0 ? (
            <div className="p-6">
              <EmptyState
                title="No customer payouts yet"
                description="When customers pay through your Stripe links, 100% of your payout (0% revenue share) shows up here."
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-y border-[#E6E4E0] bg-[#FAFAF9] text-[11px] font-semibold text-[#6F6C66]">
                  <tr>
                    <th className="px-5 py-2.5">Date</th>
                    <th className="px-5 py-2.5">Order</th>
                    <th className="px-5 py-2.5">Customer &amp; Package</th>
                    <th className="px-5 py-2.5 text-right">Platform Share</th>
                    <th className="px-5 py-2.5 text-right">Your Payout</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E6E4E0]">
                  {feeLedger.map((entry) => (
                    <tr key={entry.id} className="hover:bg-[#FAFAF9]">
                      <td className="whitespace-nowrap px-5 py-3 text-[#6F6C66] tabular-nums">
                        {formatDate(entry.date)}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 font-mono text-[11px] text-[#475569]">
                        {entry.orderRef}
                      </td>
                      <td className="px-5 py-3 font-medium text-[#0F0F0E]">
                        {entry.description}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 text-right text-emerald-700">
                        $0 (0%)
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 text-right font-semibold text-[#0F0F0E] tabular-nums">
                        {formatCurrency(entry.grossSaleUsd)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Plan & Top-Up Controls */}
      <div className="mt-8 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold tracking-tight text-[#0F0F0E]">
              Plan &amp; Credit Top-Ups
            </h2>
            <p className="text-xs text-[#6F6C66]">
              Flat monthly plans with 0% revenue share. Every failed task is automatically refunded.
            </p>
          </div>
          <Badge variant="verified">0% Revenue Share · Keep 100% of sales</Badge>
        </div>

        {/* 3 Plans: Starter $19 / Founder $49 / Studio $149 */}
        <div className="grid gap-4 md:grid-cols-3">
          {SUBSCRIPTION_TIERS.map((tier) => {
            const isCurrent = tier.id === currentTierId;
            return (
              <Card
                key={tier.id}
                className={
                  isCurrent
                    ? "border-[#0F0F0E] bg-white ring-1 ring-[#0F0F0E]"
                    : "border-[#E6E4E0] bg-white"
                }
              >
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-sm text-[#0F0F0E]">{tier.name}</CardTitle>
                    {isCurrent ? (
                      <Badge variant="verified">Current plan</Badge>
                    ) : tier.highlighted ? (
                      <Badge variant="needs_you">Recommended</Badge>
                    ) : null}
                  </div>
                  <div className="mt-2 flex items-baseline gap-1">
                    <span className="text-3xl font-semibold tracking-tight text-[#0F0F0E] tabular-nums">
                      ${tier.priceUsd}
                    </span>
                    <span className="text-xs text-[#6F6C66]">/ month</span>
                  </div>
                  <CardDescription className="mt-1 text-xs text-[#6F6C66]">
                    {tier.includedCredits} credits included · {tier.tagline}
                  </CardDescription>
                </CardHeader>
                <CardContent className="pt-0">
                  <ul className="space-y-1.5 text-xs text-[#334155]">
                    {tier.features.map((feat) => (
                      <li key={feat} className="flex items-center gap-2">
                        <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
                <CardFooter>
                  <Button
                    variant={isCurrent ? "outline" : "primary"}
                    size="sm"
                    className="w-full"
                    disabled={isCurrent || busyAction !== null}
                    loading={busyAction === tier.id}
                    onClick={() => void handleSwitchTier(tier)}
                  >
                    {isCurrent ? "Active Plan" : `Switch to ${tier.name}`}
                  </Button>
                </CardFooter>
              </Card>
            );
          })}
        </div>

        {/* Credit Packs: $15 / $45 / $120 */}
        <div className="grid gap-4 sm:grid-cols-3">
          {DEFAULT_CREDIT_PACKS.map((pack, idx) => (
            <Card key={pack.id} className="border-[#E6E4E0] bg-white">
              <CardContent className="flex items-center justify-between gap-4 p-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-[#0F0F0E]">
                      {pack.name}
                    </span>
                    {pack.popular && <Badge variant="verified">Most popular</Badge>}
                  </div>
                  <p className="mt-1 text-xs text-[#6F6C66] tabular-nums">
                    {pack.credits} credits · ${pack.priceUsd} one-time
                  </p>
                </div>
                <Button
                  variant={pack.popular ? "primary" : "outline"}
                  size="sm"
                  loading={busyAction === pack.id}
                  disabled={busyAction !== null}
                  onClick={() => void handleBuyCreditPack(pack, idx)}
                >
                  Buy ${pack.priceUsd}
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
