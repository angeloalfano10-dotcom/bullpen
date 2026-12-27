import type { AdCampaign, AdCampaignStatus, AdPlatform } from "@/types/polsia";
import type { BadgeVariant } from "@/components/ui";

export const POLSIA_AD_MARKUP_RATE = 0.2;

export interface BudgetBreakdown {
  mediaBudgetUsd: number;
  markupRate: number;
  managedFeeUsd: number;
  totalBudgetUsd: number;
}

export function calculateAdBudgetBreakdown(
  mediaBudgetUsd: number,
  markupRate = POLSIA_AD_MARKUP_RATE
): BudgetBreakdown {
  const safeMedia = Math.max(0, Number.isFinite(mediaBudgetUsd) ? mediaBudgetUsd : 0);
  const managedFeeUsd = Number((safeMedia * markupRate).toFixed(2));
  const totalBudgetUsd = Number((safeMedia + managedFeeUsd).toFixed(2));
  return {
    mediaBudgetUsd: safeMedia,
    markupRate,
    managedFeeUsd,
    totalBudgetUsd,
  };
}

export const PLATFORM_META: Record<
  AdPlatform,
  {
    label: string;
    short: string;
    networkNote: string;
    avgCtr: number;
    avgCpm: number;
  }
> = {
  meta: {
    label: "Meta Ads",
    short: "META",
    networkNote: "Instagram & Facebook Feed",
    avgCtr: 2.4,
    avgCpm: 14,
  },
  google: {
    label: "Google Ads",
    short: "GOOG",
    networkNote: "Search & Shopping",
    avgCtr: 4.1,
    avgCpm: 28,
  },
  tiktok: {
    label: "TikTok Ads",
    short: "TT",
    networkNote: "In-Feed Video",
    avgCtr: 1.9,
    avgCpm: 9.5,
  },
  x: {
    label: "X Ads",
    short: "X",
    networkNote: "Promoted Timeline Posts",
    avgCtr: 1.7,
    avgCpm: 8,
  },
  linkedin: {
    label: "LinkedIn Ads",
    short: "LI",
    networkNote: "Sponsored B2B Feed",
    avgCtr: 1.2,
    avgCpm: 38,
  },
};

export const OBJECTIVE_LABELS: Record<AdCampaign["objective"], string> = {
  conversions: "Conversions",
  leads: "Lead Gen",
  traffic: "Traffic",
  awareness: "Awareness",
};

export const STATUS_META: Record<
  AdCampaignStatus,
  {
    label: string;
    variant: BadgeVariant;
    dot: boolean;
    pulse: boolean;
  }
> = {
  active: {
    label: "Active",
    variant: "live",
    dot: true,
    pulse: true,
  },
  paused: {
    label: "Paused",
    variant: "neutral",
    dot: true,
    pulse: false,
  },
  pending_approval: {
    label: "Needs approval",
    variant: "warning",
    dot: true,
    pulse: false,
  },
  draft: {
    label: "Draft",
    variant: "outline",
    dot: false,
    pulse: false,
  },
  completed: {
    label: "Completed",
    variant: "success",
    dot: true,
    pulse: false,
  },
};

export const SUGGESTED_AUDIENCE_TAGS = [
  "SaaS Founders",
  "Indie Hackers",
  "Solo Operators",
  "Product Designers",
  "Freelancers",
  "Small Business",
  "B2B Buyers",
  "Design Agencies",
  "E-commerce Brands",
  "US / Canada",
  "EU / UK",
  "Ages 25-45",
];

export const BUDGET_PRESETS = [250, 500, 1000, 2500];

export function estimatePerformance(
  mediaBudgetUsd: number,
  platform: AdPlatform,
  objective: AdCampaign["objective"]
) {
  const meta = PLATFORM_META[platform];
  const objectiveMultiplier: Record<AdCampaign["objective"], number> = {
    awareness: 1.35,
    traffic: 1.15,
    leads: 0.95,
    conversions: 0.85,
  };
  const mult = objectiveMultiplier[objective];
  const estImpressions = Math.max(
    0,
    Math.round((mediaBudgetUsd / meta.avgCpm) * 1000 * mult)
  );
  const estCtr = Number((meta.avgCtr * (objective === "traffic" ? 1.1 : 1)).toFixed(2));
  const estClicks = Math.round(estImpressions * (estCtr / 100));
  const convRate =
    objective === "conversions" ? 0.038 : objective === "leads" ? 0.065 : 0.015;
  const estConversions = Math.max(0, Math.round(estClicks * convRate));

  return {
    impressions: estImpressions,
    clicks: estClicks,
    ctr: estCtr,
    conversions: estConversions,
  };
}

export function generateAiCreativeCopy(input: {
  name: string;
  platform: AdPlatform;
  objective: AdCampaign["objective"];
  audienceTags: string[];
  companyName?: string;
}): { headline: string; bodyCopy: string; ctaText: string } {
  const brand = input.companyName?.trim() || "your company";
  const audience =
    input.audienceTags[0]?.toLowerCase() || "founders and operators";
  const campaignTopic = input.name.trim() || `${brand} autonomous launch`;

  const templates: Record<
    AdCampaign["objective"],
    Array<{ headline: string; bodyCopy: string; ctaText: string }>
  > = {
    conversions: [
      {
        headline: `Stop busywork. Ship ${campaignTopic} today.`,
        bodyCopy: `Built for ${audience}. Launch, automate follow-ups, and track real revenue in one clean workspace—no duct tape required.`,
        ctaText: "Start free",
      },
      {
        headline: `${brand}: live in minutes, compounding nightly.`,
        bodyCopy: `Join ${audience} replacing five tools with one autonomous operator. Clear pricing, real metrics, and full approval control.`,
        ctaText: "Try it now",
      },
    ],
    leads: [
      {
        headline: `A faster playbook for ${audience}`,
        bodyCopy: `See how ${campaignTopic} cuts manual hours every week. Grab the quick teardown and launch your first workflow in under 5 minutes.`,
        ctaText: "Get the guide",
      },
      {
        headline: `Book fewer calls. Close more work.`,
        bodyCopy: `Designed specifically for ${audience}. Request early access to ${brand} and automate your outbound and follow-up loops.`,
        ctaText: "Request access",
      },
    ],
    traffic: [
      {
        headline: `Inside ${brand}: built while you slept`,
        bodyCopy: `We automated the repetitive parts of ${campaignTopic} for ${audience}. Read the breakdown and inspect the live numbers.`,
        ctaText: "Read breakdown",
      },
      {
        headline: `Why ${audience} are switching to ${brand}`,
        bodyCopy: `One calm workspace. Zero fluff. Explore the live demo and see every approval card, metric, and nightly run in action.`,
        ctaText: "Explore demo",
      },
    ],
    awareness: [
      {
        headline: `Meet ${brand}. Just say yes.`,
        bodyCopy: `Autonomous execution with human-in-the-loop approvals—purpose-built for ${audience} who prefer shipping over managing.`,
        ctaText: "Learn more",
      },
      {
        headline: `Run more with less overhead.`,
        bodyCopy: `${campaignTopic} helps ${audience} stay lean, move fast, and keep full control over every deploy, reply, and ad dollar.`,
        ctaText: "See how it works",
      },
    ],
  };

  const options = templates[input.objective];
  const pick = options[Math.floor(Math.random() * options.length)];
  return pick;
}
