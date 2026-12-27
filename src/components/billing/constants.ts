import type { CreditPack, SubscriptionTier } from "@/types/polsia";

export interface TierPlan {
  id: SubscriptionTier;
  name: string;
  priceUsd: number;
  includedCredits: number;
  companiesLimit: number;
  tagline: string;
  features: string[];
  highlighted?: boolean;
}

export const SUBSCRIPTION_TIERS: TierPlan[] = [
  {
    id: "starter",
    name: "Starter",
    priceUsd: 19,
    includedCredits: 60,
    companiesLimit: 1,
    tagline: "Launch your first business with all 6 AI employees.",
    features: [
      "60 credits / month",
      "1 live business & website",
      "0% revenue share on sales",
      "100% auto-refund on failed tasks",
      "Free daily morning briefing from Elena",
    ],
  },
  {
    id: "growth",
    name: "Founder",
    priceUsd: 49,
    includedCredits: 200,
    companiesLimit: 3,
    tagline: "Run daily outreach, follow-ups, and multi-offer growth.",
    highlighted: true,
    features: [
      "200 credits / month",
      "Up to 3 active businesses",
      "0% revenue share on sales",
      "100% auto-refund on failed tasks",
      "Free weekly profit recap from John",
    ],
  },
  {
    id: "scale",
    name: "Studio",
    priceUsd: 149,
    includedCredits: 750,
    companiesLimit: 10,
    tagline: "High-volume execution across a portfolio of businesses.",
    features: [
      "750 credits / month",
      "Up to 10 active businesses",
      "0% revenue share on sales",
      "100% auto-refund on failed tasks",
      "Priority execution & custom guardrails",
    ],
  },
];

export const DEFAULT_CREDIT_PACKS: CreditPack[] = [
  {
    id: "pack_spark",
    name: "Boost",
    credits: 50,
    priceUsd: 15,
    pricePerCredit: 0.3,
    savingsPercent: 0,
    description: "Quick top-up for extra website edits, leads, or replies.",
  },
  {
    id: "pack_builder",
    name: "Growth Pack",
    credits: 180,
    priceUsd: 45,
    pricePerCredit: 0.25,
    savingsPercent: 17,
    popular: true,
    description: "Best value for active weekly outreach and customer follow-up.",
  },
  {
    id: "pack_operator",
    name: "Scale Pack",
    credits: 600,
    priceUsd: 120,
    pricePerCredit: 0.2,
    savingsPercent: 33,
    description: "Deep credit reserve for busy launch weeks. Never expires.",
  },
];

export const TIMEZONE_OPTIONS = [
  "UTC",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "Europe/London",
  "Europe/Berlin",
  "Asia/Tokyo",
  "Asia/Singapore",
  "Australia/Sydney",
];
