export const START_GOALS = [
  "Get my first paying customers",
  "Validate this idea this week",
  "Build a clear offer & launch page",
  "Send my first 10 outreach messages",
] as const;

export const SCALE_GOALS = [
  "More new customers",
  "Bigger sales",
  "Customers who come back",
  "Fix website conversion",
] as const;

export const GOALS = SCALE_GOALS;
export const ALL_GOALS = [...START_GOALS, ...SCALE_GOALS] as const;

/** LocalStorage keys shared between the front page, auth, and onboarding. */
export const SAVED_SITE = "bullpen-site";
export const SAVED_MODE = "bullpen-mode";
export const SAVED_IDEA = "bullpen-idea";
