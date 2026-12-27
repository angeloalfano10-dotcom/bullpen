export type PricingPlanId = "free" | "starter" | "founder" | "studio";

export interface PricingTier {
  id: PricingPlanId;
  name: string;
  priceMonthly: number;
  includedCredits: number;
  companies: number;
  tagline: string;
  description: string;
  ctaLabel: string;
  ctaHref: string;
  recommended?: boolean;
  features: string[];
}

export interface CreditBundle {
  id: string;
  name: string;
  credits: number;
  priceUsd: number;
  pricePerCredit: number;
  savingsPercent: number;
  popular?: boolean;
  description: string;
}

export interface ComparisonRow {
  feature: string;
  free: string | boolean;
  starter: string | boolean;
  founder: string | boolean;
  studio: string | boolean;
  note?: string;
}

export interface ComparisonGroup {
  group: string;
  rows: ComparisonRow[];
}

export interface FaqItem {
  question: string;
  answer: string;
}

export const SUBSCRIPTION_TIERS: PricingTier[] = [
  {
    id: "free",
    name: "Free / Sandbox",
    priceMonthly: 0,
    includedCredits: 10,
    companies: 1,
    tagline: "Test your idea risk-free.",
    description:
      "Validate local business ideas with Marcus, launch a live preview website, and try the 1-tap approval queue.",
    ctaLabel: "Start free",
    ctaHref: "/new",
    features: [
      "10 task credits included",
      "1 business workspace",
      "All 6 named AI employees",
      "Local idea validator & scoring",
      "Live website on Bullpen subdomain",
      "0% revenue share",
      "100% auto-refund on failed tasks",
    ],
  },
  {
    id: "starter",
    name: "Starter",
    priceMonthly: 19,
    includedCredits: 60,
    companies: 1,
    tagline: "Launch your first money-maker.",
    description:
      "Built for solo owners getting their first 5 to 20 paying customers with daily outreach, website updates, and customer replies.",
    ctaLabel: "Choose Starter",
    ctaHref: "/signup?tier=starter",
    features: [
      "60 task credits / month",
      "1 active business",
      "Unlimited free team chat",
      "Live website + lead & payment links",
      "Daily local prospect outreach",
      "Customer inbox & booking replies",
      "0% revenue share · Auto-refund guarantee",
    ],
  },
  {
    id: "founder",
    name: "Founder",
    priceMonthly: 49,
    includedCredits: 200,
    companies: 3,
    tagline: "Run up to 3 businesses at once.",
    description:
      "For hands-on builders scaling real revenue across multiple offers with priority execution, ads management, and overnight routines.",
    ctaLabel: "Choose Founder",
    ctaHref: "/signup?tier=founder",
    recommended: true,
    features: [
      "200 task credits / month",
      "Up to 3 active businesses",
      "Unlimited free team chat",
      "Simple local ad campaigns with John",
      "Overnight progress & morning briefs",
      "Custom spending & approval limits",
      "0% revenue share · Auto-refund guarantee",
    ],
  },
  {
    id: "studio",
    name: "Studio / Agency",
    priceMonthly: 149,
    includedCredits: 750,
    companies: 10,
    tagline: "High-volume portfolio operations.",
    description:
      "For operators and agencies managing up to 10 local or digital businesses with dedicated speed and top-tier support.",
    ctaLabel: "Choose Studio",
    ctaHref: "/signup?tier=studio",
    features: [
      "750 task credits / month",
      "Up to 10 active businesses",
      "Unlimited free team chat",
      "Fastest team execution queue",
      "Twice-daily automated routines",
      "Portfolio revenue & refund reporting",
      "Priority founder support",
    ],
  },
];

export const CREDIT_BUNDLES: CreditBundle[] = [
  {
    id: "pack-boost",
    name: "Boost Pack",
    credits: 40,
    priceUsd: 15,
    pricePerCredit: 0.38,
    savingsPercent: 10,
    description: "Great for a weekend launch push, extra prospect lists, or fresh landing pages.",
  },
  {
    id: "pack-growth",
    name: "Growth Pack",
    credits: 150,
    priceUsd: 45,
    pricePerCredit: 0.30,
    savingsPercent: 28,
    popular: true,
    description: "Our most popular top-up for busy outreach weeks and seasonal campaigns.",
  },
  {
    id: "pack-scale",
    name: "Scale Pack",
    credits: 500,
    priceUsd: 120,
    pricePerCredit: 0.24,
    savingsPercent: 42,
    description: "Lowest cost per credit. Never expires and rolls over month after month.",
  },
];

export const COMPARISON_GROUPS: ComparisonGroup[] = [
  {
    group: "Core Workspace",
    rows: [
      {
        feature: "Included task credits",
        free: "10 (one-time)",
        starter: "60 / mo",
        founder: "200 / mo",
        studio: "750 / mo",
      },
      {
        feature: "Active businesses",
        free: "1",
        starter: "1",
        founder: "3",
        studio: "10",
      },
      {
        feature: "All 6 AI employees (Elena, Marcus, Sam, Maya, Clara, John)",
        free: true,
        starter: true,
        founder: true,
        studio: true,
      },
      {
        feature: "Unlimited chat with your team ($0)",
        free: true,
        starter: true,
        founder: true,
        studio: true,
      },
      {
        feature: "1-tap Approval Cards (Approve / Edit / Skip)",
        free: true,
        starter: true,
        founder: true,
        studio: true,
      },
    ],
  },
  {
    group: "Revenue & Guarantees",
    rows: [
      {
        feature: "Bullpen revenue share on your sales",
        free: "0%",
        starter: "0%",
        founder: "0%",
        studio: "0%",
        note: "You keep 100% of every customer payment",
      },
      {
        feature: "No-Burn Guarantee (100% auto-refund on failed tasks)",
        free: true,
        starter: true,
        founder: true,
        studio: true,
      },
      {
        feature: "One-click Pause Everything safety switch",
        free: true,
        starter: true,
        founder: true,
        studio: true,
      },
      {
        feature: "Add-on credit packs ($15 / $45 / $120)",
        free: true,
        starter: true,
        founder: true,
        studio: true,
      },
    ],
  },
  {
    group: "Growth & Daily Operations",
    rows: [
      {
        feature: "Live website + lead capture & payment link",
        free: true,
        starter: true,
        founder: true,
        studio: true,
      },
      {
        feature: "Local prospect finder & personal outreach drafts",
        free: "Preview",
        starter: true,
        founder: true,
        studio: true,
      },
      {
        feature: "Customer reply assistant & booking follow-ups",
        free: false,
        starter: true,
        founder: true,
        studio: true,
      },
      {
        feature: "Simple local ad campaigns with John",
        free: false,
        starter: false,
        founder: true,
        studio: true,
      },
      {
        feature: "Overnight routines & morning briefing",
        free: false,
        starter: "Nightly",
        founder: "Nightly",
        studio: "Twice daily",
      },
    ],
  },
];

export const PRICING_FAQS: FaqItem[] = [
  {
    question: "How does the 100% Auto-Refund No-Burn Guarantee work?",
    answer:
      "If any AI employee fails to finish a task, hits a dead end, or delivers an incomplete result, our system detects it and puts 100% of those credits straight back into your balance automatically. You can see every refund line-by-line in your Money & Credits ledger.",
  },
  {
    question: "Do you really take 0% revenue share?",
    answer:
      "Yes. Every dollar your customers pay goes directly to your connected payment account. Bullpen takes 0% of your sales — you only pay for your monthly plan and any optional credit packs you choose to buy.",
  },
  {
    question: "What uses a credit — and what is free?",
    answer:
      "Talking with Elena, Marcus, Sam, Maya, Clara, or John is always free ($0). Credits are only used when you approve real work — like building a new website page, finding 10 local prospects, drafting an outreach batch, or launching an ad set. Skipping an approval card always costs $0.",
  },
  {
    question: "Do credit packs expire?",
    answer:
      "Never. Any credits you purchase in the $15, $45, or $120 packs stay in your account until you use them. Your monthly plan credits are always spent first.",
  },
  {
    question: "Can I pause everything or cancel anytime?",
    answer:
      "Yes. Every workspace includes a one-click Pause Everything switch that immediately stops all outreach, website edits, and ad spend. You can also upgrade, downgrade, or cancel your plan anytime in two clicks.",
  },
];

export function formatUsd(amount: number, decimals = 0): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(amount);
}

export function recommendCreditPack(extraCreditsNeeded: number): {
  pack: CreditBundle | null;
  packCount: number;
  totalPackCredits: number;
  totalPackCost: number;
} {
  if (extraCreditsNeeded <= 0) {
    return { pack: null, packCount: 0, totalPackCredits: 0, totalPackCost: 0 };
  }

  const singleFit = CREDIT_BUNDLES.find((b) => b.credits >= extraCreditsNeeded);
  if (singleFit) {
    return {
      pack: singleFit,
      packCount: 1,
      totalPackCredits: singleFit.credits,
      totalPackCost: singleFit.priceUsd,
    };
  }

  const largest = CREDIT_BUNDLES[CREDIT_BUNDLES.length - 1];
  const count = Math.ceil(extraCreditsNeeded / largest.credits);
  return {
    pack: largest,
    packCount: count,
    totalPackCredits: largest.credits * count,
    totalPackCost: largest.priceUsd * count,
  };
}
