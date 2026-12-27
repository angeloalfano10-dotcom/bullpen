"use client";

import * as React from "react";
import {
  Check,
  Zap,
  Receipt,
  ShieldCheck,
  RotateCcw,
  RefreshCw,
} from "lucide-react";
import { AppShell, type ShellCompany } from "@/components/layout";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
  Badge,
  Button,
  Modal,
  Skeleton,
  EmptyState,
} from "@/components/ui";
import { formatCurrency, formatDate, formatNumber } from "@/lib/utils";
import {
  DEFAULT_CREDIT_PACKS,
  SUBSCRIPTION_TIERS,
  type TierPlan,
} from "./constants";
import type {
  Company,
  CreditPack,
  Invoice,
  SubscriptionTier,
} from "@/types/polsia";

interface BillingPayload {
  company?: Company;
  creditPacks?: CreditPack[];
  invoices?: Invoice[];
  totalRefundedCredits?: number;
}

export function BillingView() {
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [companies, setCompanies] = React.useState<Company[]>([]);
  const [activeCompanyId, setActiveCompanyId] = React.useState<string>("");
  const [storePacks, setStorePacks] = React.useState<CreditPack[]>([]);
  const [invoices, setInvoices] = React.useState<Invoice[]>([]);
  const [refundedCredits, setRefundedCredits] = React.useState(0);
  const [busyAction, setBusyAction] = React.useState<string | null>(null);
  const [pendingTier, setPendingTier] = React.useState<TierPlan | null>(null);

  const fetchBilling = React.useCallback(async (companyId?: string) => {
    setLoading(true);
    setError(null);
    try {
      const qs = companyId ? `?companyId=${encodeURIComponent(companyId)}` : "";
      const [billRes, compRes] = await Promise.all([
        fetch(`/api/billing${qs}`, { cache: "no-store" }),
        fetch("/api/companies", { cache: "no-store" }),
      ]);

      if (!billRes.ok) {
        throw new Error(`Could not load billing (${billRes.status})`);
      }

      const billJson = await billRes.json();
      const raw = (billJson?.data ?? billJson) as BillingPayload;
      if (Array.isArray(raw.creditPacks)) setStorePacks(raw.creditPacks);
      setInvoices(Array.isArray(raw.invoices) ? raw.invoices : []);
      setRefundedCredits(raw.totalRefundedCredits ?? 0);

      if (compRes.ok) {
        const compJson = await compRes.json();
        const listRaw = compJson?.data ?? compJson?.companies ?? compJson;
        const compList: Company[] = Array.isArray(listRaw)
          ? listRaw
          : Array.isArray(listRaw?.companies)
            ? listRaw.companies
            : raw.company
              ? [raw.company]
              : [];
        setCompanies(compList);
        if (!companyId && compList.length > 0) {
          setActiveCompanyId(raw.company?.id ?? compList[0].id);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load billing.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void fetchBilling();
  }, [fetchBilling]);

  const currentCompany =
    companies.find((c) => c.id === activeCompanyId) ?? companies[0];
  const currentTierId: SubscriptionTier =
    currentCompany?.subscriptionTier ?? "growth";
  const currentTierMeta =
    SUBSCRIPTION_TIERS.find((t) => t.id === currentTierId) ??
    SUBSCRIPTION_TIERS[1];

  const shellCompanies: ShellCompany[] = companies.map((c) => ({
    id: c.id,
    name: c.name,
    domain: c.customDomain ?? c.domain,
    plan:
      SUBSCRIPTION_TIERS.find((t) => t.id === c.subscriptionTier)?.name ??
      c.subscriptionTier,
    credits: c.creditBalance,
  }));

  const handleSelectCompany = (id: string) => {
    setActiveCompanyId(id);
    void fetchBilling(id);
  };

  const handlePurchasePack = async (pack: CreditPack, index: number) => {
    setBusyAction(pack.id);
    setError(null);
    setNotice(null);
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
        `Added ${formatNumber(pack.credits)} credits (${pack.name} · $${pack.priceUsd}).`
      );
      await fetchBilling(currentCompany?.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Credit top-up failed.");
    } finally {
      setBusyAction(null);
    }
  };

  const handleSwitchTier = async (tier: TierPlan) => {
    setBusyAction(tier.id);
    setError(null);
    setNotice(null);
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
      if (!res.ok) throw new Error(`Plan switch failed (${res.status})`);
      setNotice(
        `Plan updated to ${tier.name} ($${tier.priceUsd}/mo · ${tier.includedCredits} credits).`
      );
      setPendingTier(null);
      await fetchBilling(currentCompany?.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not change plan.");
    } finally {
      setBusyAction(null);
    }
  };

  const balance = currentCompany?.creditBalance ?? 0;
  const usedThisMonth = currentCompany?.creditsUsedThisMonth ?? 0;
  const included = currentTierMeta.includedCredits;
  const usagePct = Math.min(100, Math.round((usedThisMonth / Math.max(included, 1)) * 100));

  return (
    <AppShell
      title="Billing & Credits"
      subtitle="Simple monthly plans, one-click credit top-ups, 0% revenue share, and 100% automatic refunds on failed tasks."
      companies={shellCompanies}
      activeCompanyId={activeCompanyId}
      onSelectCompany={handleSelectCompany}
      credits={currentCompany?.creditBalance}
      pendingApprovals={currentCompany?.pendingApprovalsCount}
      headerActions={
        <Button
          variant="outline"
          size="sm"
          onClick={() => void fetchBilling(activeCompanyId || undefined)}
          leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
        >
          Refresh
        </Button>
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

      {/* Credit Balance + Guarantees */}
      <div className="grid gap-4 lg:grid-cols-12">
        <Card className="border-[#E6E4E0] bg-white lg:col-span-8">
          <CardContent className="p-6">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="verified" dot>
                    {currentTierMeta.name} Plan
                  </Badge>
                  <span className="text-xs text-[#6F6C66]">
                    ${currentTierMeta.priceUsd}/mo · 0% revenue share
                  </span>
                </div>
                <p className="mt-3 text-xs font-medium text-[#6F6C66]">
                  Available Credits
                </p>
                {loading ? (
                  <Skeleton className="mt-2 h-10 w-32" />
                ) : (
                  <div className="mt-1 flex items-baseline gap-2">
                    <span className="text-4xl font-semibold tracking-tight text-[#0F0F0E] tabular-nums">
                      {formatNumber(balance)}
                    </span>
                    <span className="text-sm text-[#6F6C66]">credits left</span>
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-[#E6E4E0] bg-[#FAFAF9] px-4 py-3 text-right">
                <p className="text-[11px] font-medium text-[#6F6C66]">
                  Used This Month
                </p>
                <p className="mt-1 text-xl font-semibold text-[#0F0F0E] tabular-nums">
                  {formatNumber(usedThisMonth)}{" "}
                  <span className="text-xs font-normal text-[#6F6C66]">
                    / {formatNumber(included)}
                  </span>
                </p>
              </div>
            </div>

            <div className="mt-5">
              <div className="mb-1.5 flex items-center justify-between text-xs text-[#6F6C66]">
                <span>Monthly included credits used</span>
                <span className="tabular-nums">{usagePct}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-[#0F0F0E] transition-all"
                  style={{ width: `${usagePct}%` }}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-[#E6E4E0] bg-white lg:col-span-4">
          <CardContent className="flex h-full flex-col justify-between p-6">
            <div className="space-y-3">
              <p className="text-xs font-semibold text-[#0F0F0E]">
                Built-in Protections
              </p>
              <div className="flex items-start gap-2.5 text-xs text-[#475569]">
                <RotateCcw className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
                <span>
                  <strong className="text-[#0F0F0E]">No-Burn Guarantee:</strong>{" "}
                  Failed or cancelled tasks are 100% auto-refunded.
                  {refundedCredits > 0 ? ` (${refundedCredits} credits refunded so far)` : ""}
                </span>
              </div>
              <div className="flex items-start gap-2.5 text-xs text-[#475569]">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span>
                  <strong className="text-[#0F0F0E]">0% Revenue Share:</strong>{" "}
                  You keep 100% of every customer payment.
                </span>
              </div>
            </div>
            <p className="mt-4 text-[11px] text-[#6F6C66]">
              Daily morning briefings from Elena &amp; weekly recaps from John are always free.
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Plans */}
      <div className="mt-8">
        <h2 className="text-base font-semibold tracking-tight text-[#0F0F0E]">
          Monthly Plans
        </h2>
        <p className="mt-0.5 text-xs text-[#6F6C66]">
          Change or cancel anytime. Unused top-up credits never expire.
        </p>

        <div className="mt-4 grid gap-4 md:grid-cols-3">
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
                    <span className="text-3xl font-semibold text-[#0F0F0E] tabular-nums">
                      ${tier.priceUsd}
                    </span>
                    <span className="text-xs text-[#6F6C66]">/ month</span>
                  </div>
                  <CardDescription className="mt-1 text-xs text-[#6F6C66]">
                    {tier.tagline}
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
                    onClick={() => setPendingTier(tier)}
                  >
                    {isCurrent ? "Active Plan" : `Switch to ${tier.name}`}
                  </Button>
                </CardFooter>
              </Card>
            );
          })}
        </div>
      </div>

      {/* Credit Packs: $15 / $45 / $120 */}
      <div className="mt-8">
        <h2 className="text-base font-semibold tracking-tight text-[#0F0F0E]">
          One-Time Credit Packs
        </h2>
        <p className="mt-0.5 text-xs text-[#6F6C66]">
          Need extra credits for a launch week? Top up anytime with no commitment.
        </p>

        <div className="mt-4 grid gap-4 md:grid-cols-3">
          {DEFAULT_CREDIT_PACKS.map((pack, idx) => (
            <Card key={pack.id} className="border-[#E6E4E0] bg-white">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm text-[#0F0F0E]">{pack.name}</CardTitle>
                  {pack.popular && <Badge variant="verified">Best value</Badge>}
                </div>
                <div className="mt-2 text-2xl font-semibold text-[#0F0F0E] tabular-nums">
                  ${pack.priceUsd}
                </div>
                <p className="text-xs text-[#6F6C66] tabular-nums">
                  {pack.credits} credits · ${pack.pricePerCredit.toFixed(2)} per credit
                </p>
              </CardHeader>
              <CardContent className="pt-0">
                <p className="text-xs text-[#6F6C66]">{pack.description}</p>
              </CardContent>
              <CardFooter>
                <Button
                  variant={pack.popular ? "primary" : "outline"}
                  size="sm"
                  className="w-full"
                  loading={busyAction === pack.id}
                  disabled={busyAction !== null}
                  onClick={() => void handlePurchasePack(pack, idx)}
                  leftIcon={<Zap className="h-3.5 w-3.5" />}
                >
                  Buy {pack.credits} Credits (${pack.priceUsd})
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      </div>

      {/* Receipts */}
      <Card className="mt-8 border-[#E6E4E0] bg-white">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-sm text-[#0F0F0E]">Receipts &amp; Billing History</CardTitle>
              <CardDescription className="text-xs text-[#6F6C66]">
                Monthly plan charges and one-time credit packs.
              </CardDescription>
            </div>
            <Receipt className="h-4 w-4 text-slate-400" />
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="space-y-2 p-5">
              <Skeleton className="h-8 w-full" />
              <Skeleton className="h-8 w-full" />
            </div>
          ) : invoices.length === 0 ? (
            <div className="p-6">
              <EmptyState
                title="No receipts yet"
                description="Your plan and credit pack receipts will appear here."
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-y border-[#E6E4E0] bg-[#FAFAF9] text-[11px] font-semibold text-[#6F6C66]">
                  <tr>
                    <th className="px-5 py-2.5">Receipt</th>
                    <th className="px-5 py-2.5">Date</th>
                    <th className="px-5 py-2.5">Description</th>
                    <th className="px-5 py-2.5">Status</th>
                    <th className="px-5 py-2.5 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E6E4E0]">
                  {invoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-[#FAFAF9]">
                      <td className="whitespace-nowrap px-5 py-3 font-mono text-[11px] text-[#0F0F0E]">
                        {inv.number}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 text-[#6F6C66] tabular-nums">
                        {formatDate(inv.issuedAt)}
                      </td>
                      <td className="px-5 py-3 font-medium text-[#0F0F0E]">
                        {inv.description}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3">
                        <Badge variant={inv.status === "paid" ? "verified" : "default"}>
                          {inv.status}
                        </Badge>
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 text-right font-semibold text-[#0F0F0E] tabular-nums">
                        {formatCurrency(inv.amountUsd)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Modal
        open={Boolean(pendingTier)}
        onClose={() => setPendingTier(null)}
        title={pendingTier ? `Switch to ${pendingTier.name}` : ""}
        description={
          pendingTier
            ? `$${pendingTier.priceUsd}/month with ${pendingTier.includedCredits} credits included and 0% revenue share.`
            : undefined
        }
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setPendingTier(null)}>
              Cancel
            </Button>
            {pendingTier && (
              <Button
                variant="primary"
                size="sm"
                loading={busyAction === pendingTier.id}
                onClick={() => void handleSwitchTier(pendingTier)}
              >
                Confirm Plan
              </Button>
            )}
          </>
        }
      >
        {pendingTier && (
          <p className="text-xs leading-relaxed text-[#475569]">
            Your existing credit balance stays untouched, and your new monthly allowance takes effect immediately.
          </p>
        )}
      </Modal>
    </AppShell>
  );
}
