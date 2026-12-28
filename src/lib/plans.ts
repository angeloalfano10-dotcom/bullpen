// What people pay, what they get, and how much each AI action costs. Change the numbers here.
export const PLANS = {
  free: { name: "Free", cents: 0, actions: 25 },
  pro: { name: "Pro", cents: 2900, actions: 600 },
} as const;

export const COSTS = {
  sprint: 4,
  find: 2,
  nightshift: 3,
  plan: 2,
  ideas: 1,
  chat: 1,
  write: 1,
  rewrite: 1,
  task: 1,
} as const;

export type ActionCostKey = keyof typeof COSTS;

export const ACTION_WEIGHT_NOTE =
  "Simple drafts & chat use 1 action; buyer search & plans use 2; Nightshift uses 3; a full 4-department sprint uses 4.";
