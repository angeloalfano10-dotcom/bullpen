"use client";

import * as React from "react";
import {
  Check,
  Copy,
  CreditCard,
  ExternalLink,
  Plus,
  ShieldCheck,
  Sparkles,
  Tag,
  Edit3,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Modal,
  Textarea,
  Toggle,
  useToast,
} from "@/components/ui";
import { formatCurrency } from "@/lib/utils";
import type { Company } from "@/types/polsia";

export interface OfferPackage {
  id: string;
  name: string;
  priceUsd: number;
  billingType: "one_time" | "monthly";
  paymentMode: "full" | "deposit";
  depositPercent: number;
  turnaround: string;
  description: string;
  deliverables: string[];
  active: boolean;
  salesCount: number;
}

export interface OfferPayTabProps {
  company?: Company;
}

function buildInitialPackages(company?: Company): OfferPackage[] {
  const companyName = company?.name ?? "Your Business";
  return [
    {
      id: "pkg_starter",
      name: "Quick-Start Audit & Setup",
      priceUsd: 149,
      billingType: "one_time",
      paymentMode: "full",
      depositPercent: 50,
      turnaround: "48 hours",
      description: `Fast, fixed-price starter package from ${companyName} so new customers can say yes on the spot.`,
      deliverables: [
        "Complete review & action plan",
        "Done-for-you first setup",
        "14-day email follow-up included",
      ],
      active: true,
      salesCount: 6,
    },
    {
      id: "pkg_core",
      name: "Core Monthly Package",
      priceUsd: 390,
      billingType: "monthly",
      paymentMode: "deposit",
      depositPercent: 50,
      turnaround: "Starts same week",
      description:
        "Our flagship recurring package with predictable monthly delivery and automatic check-ins.",
      deliverables: [
        "Weekly hands-off execution",
        "Dedicated customer inbox support",
        "Simple monthly profit & progress recap",
      ],
      active: true,
      salesCount: 11,
    },
    {
      id: "pkg_vip",
      name: "Full-Service Priority",
      priceUsd: 790,
      billingType: "one_time",
      paymentMode: "deposit",
      depositPercent: 50,
      turnaround: "5 business days",
      description:
        "High-touch done-for-you package with a 50% booking deposit so you get paid before work starts.",
      deliverables: [
        "Priority turnaround",
        "Custom deliverables tailored to client",
        "30 days of priority support",
      ],
      active: true,
      salesCount: 4,
    },
  ];
}

export function OfferPayTab({ company }: OfferPayTabProps) {
  const { toast } = useToast();
  const [packages, setPackages] = React.useState<OfferPackage[]>(() =>
    buildInitialPackages(company)
  );
  const [stripeConnected, setStripeConnected] = React.useState(true);
  const [connectingStripe, setConnectingStripe] = React.useState(false);
  const [copiedId, setCopiedId] = React.useState<string | null>(null);

  const [modalOpen, setModalOpen] = React.useState(false);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [formName, setFormName] = React.useState("");
  const [formPrice, setFormPrice] = React.useState("250");
  const [formBillingType, setFormBillingType] = React.useState<"one_time" | "monthly">("one_time");
  const [formPaymentMode, setFormPaymentMode] = React.useState<"full" | "deposit">("full");
  const [formTurnaround, setFormTurnaround] = React.useState("48 hours");
  const [formDesc, setFormDesc] = React.useState("");
  const [formDeliverables, setFormDeliverables] = React.useState("");

  const slug = company?.slug || "your-business";

  const getCheckoutUrl = (pkg: OfferPackage) => {
    const pkgSlug = pkg.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");
    return `https://pay.polsia.app/${slug}/${pkgSlug}`;
  };

  const handleCopyLink = async (pkg: OfferPackage) => {
    const url = getCheckoutUrl(pkg);
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // ignore clipboard restriction
    }
    setCopiedId(pkg.id);
    toast({
      variant: "success",
      title: "Payment link copied",
      description: `${pkg.name} link is ready to paste into replies or social posts.`,
    });
    window.setTimeout(() => setCopiedId(null), 1800);
  };

  const handleConnectStripe = async () => {
    setConnectingStripe(true);
    await new Promise((r) => window.setTimeout(r, 500));
    setStripeConnected(true);
    setConnectingStripe(false);
    toast({
      variant: "success",
      title: "Stripe connected",
      description: "Instant Pay Now and Deposit links are active with 0% revenue share.",
    });
  };

  const openCreateModal = () => {
    setEditingId(null);
    setFormName("");
    setFormPrice("199");
    setFormBillingType("one_time");
    setFormPaymentMode("full");
    setFormTurnaround("48 hours");
    setFormDesc("");
    setFormDeliverables("Clear deliverable 1\nClear deliverable 2\nFast email support");
    setModalOpen(true);
  };

  const openEditModal = (pkg: OfferPackage) => {
    setEditingId(pkg.id);
    setFormName(pkg.name);
    setFormPrice(String(pkg.priceUsd));
    setFormBillingType(pkg.billingType);
    setFormPaymentMode(pkg.paymentMode);
    setFormTurnaround(pkg.turnaround);
    setFormDesc(pkg.description);
    setFormDeliverables(pkg.deliverables.join("\n"));
    setModalOpen(true);
  };

  const handleSavePackage = (e: React.FormEvent) => {
    e.preventDefault();
    const name = formName.trim();
    const price = Math.max(1, Number(formPrice) || 0);
    if (!name) return;

    const deliverables = formDeliverables
      .split(/\n+/)
      .map((l) => l.trim())
      .filter(Boolean);

    if (editingId) {
      setPackages((prev) =>
        prev.map((p) =>
          p.id === editingId
            ? {
                ...p,
                name,
                priceUsd: price,
                billingType: formBillingType,
                paymentMode: formPaymentMode,
                turnaround: formTurnaround.trim() || "48 hours",
                description: formDesc.trim(),
                deliverables,
              }
            : p
        )
      );
      toast({
        variant: "success",
        title: "Package updated",
        description: `${name} (${formatCurrency(price, { decimals: 0 })}) saved.`,
      });
    } else {
      const next: OfferPackage = {
        id: `pkg_${Date.now()}`,
        name,
        priceUsd: price,
        billingType: formBillingType,
        paymentMode: formPaymentMode,
        depositPercent: 50,
        turnaround: formTurnaround.trim() || "48 hours",
        description:
          formDesc.trim() || "Fixed-price package ready for instant customer checkout.",
        deliverables: deliverables.length > 0 ? deliverables : ["Done-for-you delivery"],
        active: true,
        salesCount: 0,
      };
      setPackages((prev) => [next, ...prev]);
      toast({
        variant: "success",
        title: "Offer package created",
        description: `Stripe payment link generated for ${name}.`,
      });
    }
    setModalOpen(false);
  };

  const togglePackageMode = (id: string) => {
    setPackages((prev) =>
      prev.map((p) =>
        p.id === id
          ? { ...p, paymentMode: p.paymentMode === "full" ? "deposit" : "full" }
          : p
      )
    );
  };

  const togglePackageActive = (id: string, active: boolean) => {
    setPackages((prev) =>
      prev.map((p) => (p.id === id ? { ...p, active } : p))
    );
  };

  return (
    <div className="space-y-5">
      {/* Stripe 1-click payment setup & 0% revenue share banner */}
      <Card className="border-[#E6E4E0] bg-white">
        <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <CreditCard className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-semibold text-[#0F0F0E]">
                  Stripe Checkout &amp; Deposit Links
                </h2>
                <Badge variant="success" dot>
                  {stripeConnected ? "Ready to accept cards" : "Setup needed"}
                </Badge>
                <Badge variant="default">0% revenue share</Badge>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[#6F6C66]">
                Every package gets an instant <strong className="text-[#0F0F0E]">Pay Now</strong> or{" "}
                <strong className="text-[#0F0F0E]">Book &amp; Pay Deposit</strong> link. Money goes straight to your bank — we take{" "}
                <strong className="text-emerald-700">0% of your sales</strong> (standard Stripe card fee only).
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {!stripeConnected ? (
              <Button
                variant="primary"
                size="sm"
                loading={connectingStripe}
                onClick={handleConnectStripe}
              >
                Connect Stripe (1 click)
              </Button>
            ) : (
              <Button
                variant="primary"
                size="sm"
                leftIcon={<Plus className="h-3.5 w-3.5" />}
                onClick={openCreateModal}
              >
                Add Package
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Packages grid */}
      <div className="grid gap-4 md:grid-cols-3">
        {packages.map((pkg) => {
          const checkoutUrl = getCheckoutUrl(pkg);
          const depositAmount = Math.round(pkg.priceUsd * (pkg.depositPercent / 100));
          return (
            <Card
              key={pkg.id}
              className={`flex flex-col border-[#E6E4E0] bg-white transition-all ${
                pkg.active ? "" : "opacity-65"
              }`}
            >
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Tag className="h-3.5 w-3.5 text-[#6F6C66]" />
                      <CardTitle className="truncate text-sm text-[#0F0F0E]">
                        {pkg.name}
                      </CardTitle>
                    </div>
                    <div className="mt-2 flex items-baseline gap-1.5">
                      <span className="text-2xl font-semibold tracking-tight text-[#0F0F0E] tabular-nums">
                        {formatCurrency(pkg.priceUsd, { decimals: 0 })}
                      </span>
                      <span className="text-xs text-[#6F6C66]">
                        {pkg.billingType === "monthly" ? "/ month" : "one-time"}
                      </span>
                    </div>
                  </div>
                  <Toggle
                    checked={pkg.active}
                    onChange={(checked) => togglePackageActive(pkg.id, checked)}
                    aria-label={`Toggle ${pkg.name}`}
                  />
                </div>
                <CardDescription className="mt-2 text-xs leading-relaxed text-[#6F6C66]">
                  {pkg.description}
                </CardDescription>
              </CardHeader>

              <CardContent className="flex flex-1 flex-col justify-between space-y-4 pt-0">
                <div>
                  <ul className="space-y-1.5 text-xs text-[#334155]">
                    {pkg.deliverables.map((item) => (
                      <li key={item} className="flex items-start gap-2">
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="space-y-3 border-t border-[#E6E4E0] pt-3.5">
                  {/* Pay Now vs Deposit toggle */}
                  <div className="flex items-center justify-between gap-2 rounded-lg border border-[#E6E4E0] bg-[#FAFAF9] px-3 py-2">
                    <div className="text-[11px]">
                      <p className="font-medium text-[#0F0F0E]">
                        {pkg.paymentMode === "full"
                          ? "Pay Now (Full Price)"
                          : `Book & Pay Deposit (${formatCurrency(depositAmount, { decimals: 0 })})`}
                      </p>
                      <p className="text-[#6F6C66]">
                        Turnaround: {pkg.turnaround}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => togglePackageMode(pkg.id)}
                      className="rounded-md border border-[#E6E4E0] bg-white px-2 py-1 text-[11px] font-medium text-[#0F0F0E] hover:bg-slate-50 cursor-pointer"
                    >
                      Switch
                    </button>
                  </div>

                  {/* Live Stripe checkout link */}
                  <div className="flex items-center justify-between gap-2 rounded-lg border border-[#E6E4E0] bg-white px-2.5 py-1.5">
                    <span className="truncate font-mono text-[11px] text-[#6F6C66]">
                      {checkoutUrl.replace("https://", "")}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleCopyLink(pkg)}
                      className="inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-[#0F0F0E] hover:bg-slate-100 cursor-pointer"
                    >
                      {copiedId === pkg.id ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-600" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3 text-[#6F6C66]" />
                          Copy
                        </>
                      )}
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] text-[#6F6C66] tabular-nums">
                      {pkg.salesCount} paid orders
                    </span>
                    <div className="flex items-center gap-1.5">
                      <Button
                        variant="outline"
                        size="xs"
                        leftIcon={<Edit3 className="h-3 w-3" />}
                        onClick={() => openEditModal(pkg)}
                      >
                        Edit
                      </Button>
                      <Button
                        variant="ghost"
                        size="xs"
                        leftIcon={<ExternalLink className="h-3 w-3" />}
                        onClick={() => void handleCopyLink(pkg)}
                      >
                        Share
                      </Button>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Zero revenue share reassurance footer */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E6E4E0] bg-[#FAFAF9] px-4 py-3 text-xs text-[#475569]">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-emerald-600" />
          <span>
            <strong className="text-[#0F0F0E]">0% Revenue Share Guarantee:</strong>{" "}
            Clara automatically drops these payment links into approved replies so leads can book and pay in 1 tap.
          </span>
        </div>
        <span className="inline-flex items-center gap-1.5 font-medium text-[#0F0F0E]">
          <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
          Synced with your Website &amp; Inbox
        </span>
      </div>

      {/* Create / Edit Package Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? "Edit Offer Package" : "New Offer Package"}
        description="Set a clear fixed price so customers can pay or book a deposit in one click."
        size="md"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" onClick={handleSavePackage}>
              {editingId ? "Save Package" : "Create & Generate Link"}
            </Button>
          </>
        }
      >
        <form onSubmit={handleSavePackage} className="space-y-4">
          <Input
            label="Package name"
            value={formName}
            onChange={(e) => setFormName(e.target.value)}
            placeholder="e.g. Same-Day Tune-Up"
            required
          />
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Price (USD)"
              type="number"
              min={1}
              value={formPrice}
              onChange={(e) => setFormPrice(e.target.value)}
              required
            />
            <Input
              label="Turnaround"
              value={formTurnaround}
              onChange={(e) => setFormTurnaround(e.target.value)}
              placeholder="48 hours"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#334155]">
                Billing style
              </label>
              <select
                value={formBillingType}
                onChange={(e) =>
                  setFormBillingType(e.target.value as "one_time" | "monthly")
                }
                className="h-9 w-full rounded-lg border border-[#E6E4E0] bg-white px-3 text-xs text-[#0F0F0E] focus:border-[#0F0F0E] focus:outline-none"
              >
                <option value="one_time">One-time payment</option>
                <option value="monthly">Monthly recurring</option>
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#334155]">
                Checkout button
              </label>
              <select
                value={formPaymentMode}
                onChange={(e) =>
                  setFormPaymentMode(e.target.value as "full" | "deposit")
                }
                className="h-9 w-full rounded-lg border border-[#E6E4E0] bg-white px-3 text-xs text-[#0F0F0E] focus:border-[#0F0F0E] focus:outline-none"
              >
                <option value="full">Pay Now (100%)</option>
                <option value="deposit">Book &amp; Pay Deposit (50%)</option>
              </select>
            </div>
          </div>
          <Textarea
            label="Short plain-English summary"
            rows={2}
            value={formDesc}
            onChange={(e) => setFormDesc(e.target.value)}
            placeholder="What does the customer get?"
          />
          <Textarea
            label="Included deliverables (one per line)"
            rows={3}
            value={formDeliverables}
            onChange={(e) => setFormDeliverables(e.target.value)}
          />
        </form>
      </Modal>
    </div>
  );
}
