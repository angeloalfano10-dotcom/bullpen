"use client";

import * as React from "react";
import {
  Check,
  Copy,
  Lock,
  MapPin,
  Megaphone,
  Pause,
  Play,
  ShieldCheck,
  Sparkles,
  Unlock,
  FileText,
  MessageSquare,
  Globe,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  useToast,
} from "@/components/ui";
import { formatCurrency, formatNumber } from "@/lib/utils";
import type { AdCampaign, Company } from "@/types/polsia";

interface LocalProspect {
  id: string;
  businessName: string;
  neighborhood: string;
  matchReason: string;
  fitScore: number;
  status: "ready" | "drafted";
}

interface MayaAsset {
  id: string;
  kind: "outreach" | "social" | "local_seo";
  title: string;
  channel: string;
  body: string;
}

function buildProspects(city: string): LocalProspect[] {
  return [
    {
      id: "pros_1",
      businessName: "Northside Creative Co.",
      neighborhood: `${city} · Downtown`,
      matchReason: "4.9★ on Maps (84 reviews) but slow quote turnaround & no online deposit link",
      fitScore: 94,
      status: "ready",
    },
    {
      id: "pros_2",
      businessName: "Harbor & Pine Studio",
      neighborhood: `${city} · Eastside`,
      matchReason: "Actively hiring help on local boards; clear fit for our fixed-price starter offer",
      fitScore: 91,
      status: "ready",
    },
    {
      id: "pros_3",
      businessName: "Oakridge Home Services",
      neighborhood: `${city} · South`,
      matchReason: "High weekend demand and missed-call complaints in recent reviews",
      fitScore: 88,
      status: "ready",
    },
    {
      id: "pros_4",
      businessName: "Redwood Boutique Dental",
      neighborhood: `${city} · Midtown`,
      matchReason: "Outdated mobile page; strong budget for a fast 48-hour upgrade",
      fitScore: 85,
      status: "ready",
    },
  ];
}

function buildMayaAssets(companyName: string, city: string): MayaAsset[] {
  return [
    {
      id: "maya_outreach_1",
      kind: "outreach",
      title: "Warm local intro note (Northside Creative Co.)",
      channel: "Direct Email · $0 spend",
      body: `Hi team at Northside Creative — loved your recent reviews in ${city}. Noticed customers still have to wait for a manual quote before booking. We help local studios turn that into a 1-click booking link in 48 hours for $149 flat. Want me to send a 60-second mock-up for your page? — ${companyName}`,
    },
    {
      id: "maya_outreach_2",
      kind: "outreach",
      title: "Follow-up bump (48 hours later)",
      channel: "Direct Email · $0 spend",
      body: `Quick bump in case this got buried — happy to set up a free sample preview for Northside Creative this week so you can see it live before deciding. Zero pressure either way!`,
    },
    {
      id: "maya_social_1",
      kind: "social",
      title: "30-second local proof video script",
      channel: "Instagram Reels / TikTok · $0 spend",
      body: `Hook (0-3s): "Small businesses in ${city} are losing 30% of leads because nobody replies in 5 minutes."\nBody (3-22s): Show a quick before/after of a clean 1-page offer + instant deposit link.\nCTA (22-30s): "Comment '${city.toUpperCase()}' and I'll send you the exact checklist we use."`,
    },
    {
      id: "maya_seo_1",
      kind: "local_seo",
      title: `Best Fast-Turnaround Service in ${city} (2026 Guide)`,
      channel: "Local Search Page · $0 spend",
      body: `Targeted local landing page built to capture high-intent "${city}" searches with transparent pricing, verified local proof, and an instant "Book & Pay Deposit" button.`,
    },
  ];
}

function extractList<T>(payload: unknown): T[] {
  if (Array.isArray(payload)) return payload as T[];
  if (payload && typeof payload === "object" && "data" in payload) {
    const inner = (payload as { data: unknown }).data;
    if (Array.isArray(inner)) return inner as T[];
  }
  return [];
}

export interface GrowthAdsTabProps {
  company?: Company;
}

export function GrowthAdsTab({ company }: GrowthAdsTabProps) {
  const { toast } = useToast();
  const city = company?.city || "Austin";
  const companyName = company?.name || "Your Business";

  const [prospects, setProspects] = React.useState<LocalProspect[]>(() =>
    buildProspects(city)
  );
  const [mayaFilter, setMayaFilter] = React.useState<"outreach" | "social" | "local_seo">("outreach");
  const [copiedId, setCopiedId] = React.useState<string | null>(null);

  // Paid Ads Guard Card state
  const [adsUnlocked, setAdsUnlocked] = React.useState(false);
  const [campaigns, setCampaigns] = React.useState<AdCampaign[]>([]);
  const [loadingAds, setLoadingAds] = React.useState(false);
  const [busyCampaignId, setBusyCampaignId] = React.useState<string | null>(null);

  const mayaAssets = React.useMemo(
    () => buildMayaAssets(companyName, city),
    [companyName, city]
  );

  React.useEffect(() => {
    setProspects(buildProspects(city));
  }, [city]);

  React.useEffect(() => {
    if (!adsUnlocked) return;
    let cancelled = false;
    (async () => {
      setLoadingAds(true);
      try {
        const qs = company?.id ? `?companyId=${encodeURIComponent(company.id)}` : "";
        const res = await fetch(`/api/campaigns${qs}`, { cache: "no-store" });
        if (!res.ok) return;
        const json = await res.json();
        if (!cancelled) {
          setCampaigns(extractList<AdCampaign>(json));
        }
      } finally {
        if (!cancelled) setLoadingAds(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [adsUnlocked, company?.id]);

  const handleDraftForProspect = (prospect: LocalProspect) => {
    setProspects((prev) =>
      prev.map((p) => (p.id === prospect.id ? { ...p, status: "drafted" } : p))
    );
    toast({
      variant: "success",
      title: "Maya drafted outreach",
      description: `Personalized note for ${prospect.businessName} is ready in Today for your 1-tap approval.`,
    });
  };

  const handleCopyAsset = async (asset: MayaAsset) => {
    try {
      await navigator.clipboard.writeText(asset.body);
    } catch {
      // ignore
    }
    setCopiedId(asset.id);
    toast({
      variant: "success",
      title: "Copied to clipboard",
      description: asset.title,
    });
    window.setTimeout(() => setCopiedId(null), 1800);
  };

  const handleToggleCampaign = async (campaign: AdCampaign) => {
    const nextStatus = campaign.status === "active" ? "paused" : "active";
    setBusyCampaignId(campaign.id);
    setCampaigns((prev) =>
      prev.map((c) => (c.id === campaign.id ? { ...c, status: nextStatus } : c))
    );
    try {
      await fetch("/api/campaigns", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: campaign.id, status: nextStatus }),
      });
      toast({
        variant: "info",
        title: nextStatus === "active" ? "Ad campaign resumed" : "Ad campaign paused",
        description: campaign.name,
      });
    } finally {
      setBusyCampaignId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Free Distribution First Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200/80 bg-emerald-50/50 px-4 py-3">
        <div className="flex items-center gap-2.5">
          <Sparkles className="h-4 w-4 text-emerald-600" />
          <p className="text-xs text-[#334155]">
            <strong className="font-semibold text-[#0F0F0E]">Free Distribution First ($0 ad spend):</strong>{" "}
            Marcus finds real buyers in {city}, and Maya writes personalized outreach, social scripts, and local search pages before you ever spend a dollar on ads.
          </p>
        </div>
        <Badge variant="success">Recommended on Day 1</Badge>
      </div>

      {/* Section 1: Marcus's Local Prospect List */}
      <Card className="border-[#E6E4E0] bg-white">
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-sky-500" />
                <CardTitle className="text-sm text-[#0F0F0E]">
                  Marcus&apos;s Local Prospect List ({city})
                </CardTitle>
              </div>
              <CardDescription className="mt-0.5 text-xs text-[#6F6C66]">
                Verified local businesses with clear buying signals and room for your offer.
              </CardDescription>
            </div>
            <Badge variant="default">
              <MapPin className="mr-1 h-3 w-3" />
              {prospects.length} verified leads
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="divide-y divide-[#E6E4E0] border-t border-[#E6E4E0]">
            {prospects.map((prospect) => (
              <div
                key={prospect.id}
                className="flex flex-col gap-3 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-[#0F0F0E]">
                      {prospect.businessName}
                    </span>
                    <span className="text-xs text-[#6F6C66]">
                      {prospect.neighborhood}
                    </span>
                    <Badge variant="success">{prospect.fitScore}/100 match</Badge>
                  </div>
                  <p className="mt-1 text-xs text-[#475569]">{prospect.matchReason}</p>
                </div>
                <div className="shrink-0">
                  {prospect.status === "drafted" ? (
                    <Badge variant="success">
                      <Check className="mr-1 h-3 w-3" />
                      Draft queued
                    </Badge>
                  ) : (
                    <Button
                      variant="outline"
                      size="xs"
                      onClick={() => handleDraftForProspect(prospect)}
                    >
                      Draft Outreach
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Section 2: Maya's Free Growth Assets */}
      <Card className="border-[#E6E4E0] bg-white">
        <CardHeader className="pb-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
                <CardTitle className="text-sm text-[#0F0F0E]">
                  Maya&apos;s Outreach, Social Scripts &amp; Local Pages
                </CardTitle>
              </div>
              <CardDescription className="mt-0.5 text-xs text-[#6F6C66]">
                Ready-to-use free customer acquisition drafts tailored to your offer.
              </CardDescription>
            </div>
            <div className="inline-flex rounded-lg border border-[#E6E4E0] bg-[#FAFAF9] p-0.5">
              {(
                [
                  { id: "outreach", label: "Outreach Drafts", icon: MessageSquare },
                  { id: "social", label: "Social Scripts", icon: FileText },
                  { id: "local_seo", label: "Local Search Pages", icon: Globe },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = mayaFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setMayaFilter(tab.id)}
                    className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? "bg-white text-[#0F0F0E] shadow-xs"
                        : "text-[#6F6C66] hover:text-[#0F0F0E]"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {mayaAssets
            .filter((a) => a.kind === mayaFilter)
            .map((asset) => (
              <div
                key={asset.id}
                className="rounded-xl border border-[#E6E4E0] bg-[#FAFAF9] p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-xs font-semibold text-[#0F0F0E]">
                      {asset.title}
                    </h4>
                    <p className="text-[11px] text-[#6F6C66]">{asset.channel}</p>
                  </div>
                  <Button
                    variant="outline"
                    size="xs"
                    leftIcon={
                      copiedId === asset.id ? (
                        <Check className="h-3 w-3 text-emerald-600" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )
                    }
                    onClick={() => void handleCopyAsset(asset)}
                  >
                    {copiedId === asset.id ? "Copied" : "Copy Draft"}
                  </Button>
                </div>
                <p className="mt-2.5 whitespace-pre-line rounded-lg border border-[#E6E4E0] bg-white p-3 text-xs leading-relaxed text-[#334155]">
                  {asset.body}
                </p>
              </div>
            ))}
        </CardContent>
      </Card>

      {/* Section 3: Paid Ads — Visibly Locked Behind Guard Card */}
      <Card className="border-[#E6E4E0] bg-white">
        <CardContent className="p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-3.5">
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                  adsUnlocked
                    ? "bg-emerald-50 text-emerald-600"
                    : "bg-amber-50 text-amber-600"
                }`}
              >
                {adsUnlocked ? (
                  <Unlock className="h-5 w-5" />
                ) : (
                  <Lock className="h-5 w-5" />
                )}
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-semibold text-[#0F0F0E]">
                    Paid Ads
                  </h3>
                  <Badge variant={adsUnlocked ? "success" : "warning"}>
                    {adsUnlocked ? "Unlocked for validated business" : "Protected on Day 1"}
                  </Badge>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#6F6C66]">
                  Paid Ads unlock once your offer is live &amp; validated — protects your budget on Day 1.
                </p>
                <div className="mt-3 flex flex-wrap gap-2 text-[11px]">
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 font-medium text-emerald-700">
                    <Check className="h-3 w-3" /> Website live
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 font-medium text-emerald-700">
                    <Check className="h-3 w-3" /> Payment link ready
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full border border-[#E6E4E0] bg-[#FAFAF9] px-2.5 py-0.5 font-medium text-[#475569]">
                    <ShieldCheck className="h-3 w-3 text-amber-500" /> First organic customer replies
                  </span>
                </div>
              </div>
            </div>

            <Button
              variant={adsUnlocked ? "outline" : "secondary"}
              size="sm"
              leftIcon={
                adsUnlocked ? (
                  <Lock className="h-3.5 w-3.5" />
                ) : (
                  <Unlock className="h-3.5 w-3.5" />
                )
              }
              onClick={() => setAdsUnlocked((u) => !u)}
            >
              {adsUnlocked ? "Re-lock Guard" : "Unlock / Preview Paid Ads"}
            </Button>
          </div>

          {adsUnlocked && (
            <div className="mt-5 space-y-3 border-t border-[#E6E4E0] pt-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-[#0F0F0E]">
                  Active &amp; Draft Campaigns
                </p>
                <span className="text-[11px] text-[#6F6C66]">
                  Every campaign respects your monthly ad spend cap in Settings.
                </span>
              </div>

              {loadingAds ? (
                <p className="text-xs text-[#6F6C66]">Loading campaigns...</p>
              ) : campaigns.length === 0 ? (
                <div className="rounded-xl border border-[#E6E4E0] bg-[#FAFAF9] p-5 text-center text-xs text-[#6F6C66]">
                  <Megaphone className="mx-auto mb-2 h-4 w-4 text-slate-400" />
                  No paid campaigns running yet. Keep using Marcus &amp; Maya&apos;s free outreach above until you&apos;re ready to scale.
                </div>
              ) : (
                <div className="grid gap-3 md:grid-cols-2">
                  {campaigns.map((camp) => (
                    <div
                      key={camp.id}
                      className="rounded-xl border border-[#E6E4E0] bg-[#FAFAF9] p-4"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold text-[#0F0F0E]">
                              {camp.name}
                            </span>
                            <Badge
                              variant={camp.status === "active" ? "success" : "default"}
                            >
                              {camp.status}
                            </Badge>
                          </div>
                          <p className="mt-0.5 text-xs text-[#6F6C66]">
                            {camp.headline}
                          </p>
                        </div>
                        <Button
                          variant="outline"
                          size="xs"
                          loading={busyCampaignId === camp.id}
                          leftIcon={
                            camp.status === "active" ? (
                              <Pause className="h-3 w-3" />
                            ) : (
                              <Play className="h-3 w-3" />
                            )
                          }
                          onClick={() => void handleToggleCampaign(camp)}
                        >
                          {camp.status === "active" ? "Pause" : "Resume"}
                        </Button>
                      </div>

                      <div className="mt-3 grid grid-cols-3 gap-2 rounded-lg border border-[#E6E4E0] bg-white p-2.5 text-xs">
                        <div>
                          <p className="text-[10px] text-[#6F6C66]">Spent</p>
                          <p className="font-semibold text-[#0F0F0E] tabular-nums">
                            {formatCurrency(camp.spentUsd, { decimals: 0 })}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] text-[#6F6C66]">Clicks</p>
                          <p className="font-semibold text-[#0F0F0E] tabular-nums">
                            {formatNumber(camp.clicks)}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] text-[#6F6C66]">Sales</p>
                          <p className="font-semibold text-emerald-700 tabular-nums">
                            {formatNumber(camp.conversions)}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
