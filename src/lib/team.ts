import type { AgentId, Mode, State } from "./state";

export const TEAM: { id: AgentId; name: string; role: string; does: string; starters: string[] }[] = [
  {
    id: "elena",
    name: "Elena",
    role: "Strategy",
    does: "Sharpens what you sell and what you charge for it.",
    starters: ["What should I fix first?", "Is my price right?", "Make my offer harder to refuse"],
  },
  {
    id: "marcus",
    name: "Marcus",
    role: "Research",
    does: "Searches the web for your competitors, their prices and your next customers.",
    starters: ["Who am I up against?", "Research what others charge", "Where can I find more customers?"],
  },
  {
    id: "sam",
    name: "Sam",
    role: "Pages",
    does: "Builds you a page that turns visitors into enquiries.",
    starters: ["What's confusing on my website?", "Rewrite my opening line", "What should my page say first?"],
  },
  {
    id: "maya",
    name: "Maya",
    role: "Sales",
    does: "Writes the messages that win people over and bring them back.",
    starters: ["Win back an old customer", "Follow up on a quote", "Handle “it's too expensive”"],
  },
];

export const agent = (id: string) => TEAM.find((a) => a.id === id) ?? TEAM[0];

/** Single canonical mode-aware starter generator shared by UI (View) and backend (State). */
export function startersFor(
  id: AgentId,
  stateOrMode: { mode: Mode; site?: unknown } | Mode,
  hasSiteOverride?: boolean
): string[] {
  const mode: Mode = typeof stateOrMode === "string" ? stateOrMode : stateOrMode.mode;
  const hasSite = typeof stateOrMode === "string" ? Boolean(hasSiteOverride) : Boolean(stateOrMode.site);

  if (mode === "start") {
    switch (id) {
      case "elena":
        return [
          "Package my offer into a clear starter price",
          "Create a starter quote for my first paying client",
          "Sharpen my risk-free opener so buyers say yes",
        ];
      case "marcus":
        return [
          "Find 8 real buyers I can message this week",
          "Who are my main competitors and what do they charge?",
          "Where do my ideal buyers hang out?",
        ];
      case "sam":
        return [
          "Draft sharper copy & packages for my launch website",
          "Make my headline clear in 5 seconds",
          "What proof should I show before I have testimonials?",
        ];
      case "maya":
        return [
          "Write a short cold outreach message",
          "Write a friendly WhatsApp intro",
          "Handle “you're new, why should I trust you?”",
        ];
    }
  }

  switch (id) {
    case "elena":
      return [
        "What should I fix first to grow faster?",
        "Create a draft quote for a higher-value package",
        "Update my latest draft quote pricing",
      ];
    case "marcus":
      return [
        "Find 8 verified prospects I haven't contacted",
        "Research what competitors charge right now",
        "Find referral partners who share my buyers",
      ];
    case "sam":
      return hasSite
        ? [
            "What's hurting conversions on my website?",
            "Draft a stronger headline & packages for my site",
            "Rewrite my opening line to get more enquiries",
          ]
        : [
            "Draft a stronger headline & packages for my site",
            "Rewrite my opening line to get more enquiries",
            "What should my page say first?",
          ];
    case "maya":
      return [
        "Follow up on a quote that went quiet",
        "Win back an old customer",
        "Handle “it's too expensive” without discounting",
      ];
  }
}
