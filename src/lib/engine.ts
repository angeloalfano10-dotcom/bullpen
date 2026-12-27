import type {
  Agent,
  ApprovalCard,
  ApprovalStatus,
  ApprovalType,
  Company,
  CreditLedgerEntry,
  CreditLedgerType,
  ID,
  InfraService,
  Invoice,
  MorningNote,
  Nightshift,
  PivotCard,
  SitePage,
  SubscriptionTier,
  Task,
  TaskCategory,
} from "@/types/polsia";
import {
  AD_MARKUP_RATE,
  createDefaultMilestones,
  createDefaultTeam,
  PLATFORM_FEE_RATE,
  TIER_CONFIG,
} from "./seed";
import { blockedReason, rerunTask, startTask } from "./ai";
import {
  appendCreditLedger,
  createApproval,
  createCompany,
  createInvoice,
  createNightshift,
  createPage,
  createTask,
  getApproval,
  getCompany,
  getNightshift,
  getStore,
  getTask,
  listAgents,
  listCreditPacks,
  listTasks,
  saveStore,
  setMorningNote,
  updateAgent,
  updateApproval,
  updateCompany,
  updateNightshift,
  updateSettings,
  updateTask,
} from "./store";
import { generateId, slugify } from "./utils";

function mapApprovalToCategory(type: ApprovalType): TaskCategory {
  switch (type) {
    case "deploy":
      return "engineering";
    case "ad_campaign":
    case "budget":
    case "outreach":
      return "marketing";
    case "email_reply":
      return "support";
    case "site_change":
      return "design";
    case "nightshift":
      return "nightshift";
    case "infra":
      return "infra";
    case "research":
      return "research";
    default:
      return "engineering";
  }
}

// ---------------------------------------------------------------------------
// Append-Only Credit Ledger & 100% Auto-Refund Engine
// ---------------------------------------------------------------------------

export function recordCreditLedger(
  companyId: ID,
  type: CreditLedgerType,
  delta: number,
  reason: string,
  refs?: { taskId?: ID; approvalId?: ID; agentId?: ID }
): { company: Company | null; entry: CreditLedgerEntry | null } {
  const company = getCompany(companyId);
  if (!company) return { company: null, entry: null };

  const rounded = Math.round(delta);
  const nextBalance = Math.max(0, company.creditBalance + rounded);
  const nextUsed =
    rounded < 0
      ? company.creditsUsedThisMonth + Math.abs(rounded)
      : type === "refund"
        ? Math.max(0, company.creditsUsedThisMonth - rounded)
        : company.creditsUsedThisMonth;

  const updatedCompany = updateCompany(companyId, {
    creditBalance: nextBalance,
    creditsUsedThisMonth: nextUsed,
  });

  const entry = appendCreditLedger({
    id: generateId("cled"),
    companyId,
    type,
    amount: rounded,
    balanceAfter: nextBalance,
    reason,
    taskId: refs?.taskId,
    approvalId: refs?.approvalId,
    agentId: refs?.agentId,
    createdAt: new Date().toISOString(),
  });

  return { company: updatedCompany, entry };
}

export function deductCredits(
  companyId: ID,
  amount: number,
  reason = "Task credit settlement",
  refs?: { taskId?: ID; approvalId?: ID; agentId?: ID }
): Company | null {
  const safeAmount = Math.max(0, Math.round(amount));
  if (safeAmount === 0) return getCompany(companyId) ?? null;
  const { company } = recordCreditLedger(companyId, "settle", -safeAmount, reason, refs);
  return company;
}

export function refundTaskCredits(
  taskId: ID,
  reason?: string
): { task: Task; company: Company | null; ledgerEntry: CreditLedgerEntry | null; alreadyRefunded: boolean } | null {
  const existing = getTask(taskId);
  if (!existing) return null;

  if (existing.refunded || existing.creditCost <= 0) {
    return {
      task: existing,
      company: getCompany(existing.companyId) ?? null,
      ledgerEntry: null,
      alreadyRefunded: true,
    };
  }

  const now = new Date().toISOString();
  const refundAmount = Math.max(0, Math.round(existing.creditCost));
  const refundReason =
    reason ?? `100% Auto-Refund: "${existing.title}" did not complete cleanly.`;

  const { company, entry } = recordCreditLedger(
    existing.companyId,
    "refund",
    refundAmount,
    refundReason,
    { taskId: existing.id, approvalId: existing.approvalId, agentId: existing.agentId }
  );

  const updatedTask =
    updateTask(taskId, {
      refunded: true,
      refundAmount,
      verificationStatus: existing.verificationStatus === "verified" ? "verified" : "failed",
      verificationNote: refundReason,
      logs: [
        ...existing.logs,
        {
          id: generateId("lg"),
          timestamp: now,
          level: "success",
          message: `100% Auto-Refund issued: +${refundAmount} credit(s) returned to your balance.`,
        },
      ],
    }) ?? existing;

  return {
    task: updatedTask,
    company,
    ledgerEntry: entry,
    alreadyRefunded: false,
  };
}

// ---------------------------------------------------------------------------
// Deterministic Verification Gate & Idempotent Approval Execution
// ---------------------------------------------------------------------------

export interface ApprovalDecisionResult {
  approval: ApprovalCard;
  task: Task | null;
  company: Company | null;
  message: string;
  idempotent?: boolean;
  blocked?: boolean;
}

export function decideApproval(
  approvalId: ID,
  decision: "approved" | "rejected" | "edited" | "tweaked" | "expired",
  options?: { userNote?: string; proposedAction?: string }
): ApprovalDecisionResult | null {
  const approval = getApproval(approvalId);
  if (!approval) return null;

  const now = new Date().toISOString();

  if (decision !== "approved" && approval.status === "approved") {
    return {
      approval,
      task: null,
      company: getCompany(approval.companyId) ?? null,
      message: "This is already approved and running.",
      blocked: true,
    };
  }

  // Idempotency guard: never double-execute or double-charge an already-approved card
  if (decision === "approved" && approval.status === "approved") {
    return {
      approval,
      task: approval.taskId ? getTask(approval.taskId) ?? null : null,
      company: getCompany(approval.companyId) ?? null,
      message: "Already approved and executed. No additional credits charged.",
      idempotent: true,
    };
  }

  if (decision === "rejected" || decision === "expired") {
    const updated = updateApproval(approvalId, {
      status: decision,
      userNote: options?.userNote,
      decidedAt: now,
    });
    return {
      approval: updated ?? approval,
      task: null,
      company: getCompany(approval.companyId) ?? null,
      message:
        decision === "expired"
          ? "Approval expired. No credits deducted."
          : "Skipped. No credits deducted.",
    };
  }

  if (decision === "edited" || decision === "tweaked") {
    const nextAction = options?.proposedAction ?? approval.proposedAction;
    const updated = updateApproval(approvalId, {
      status: decision,
      userNote: options?.userNote,
      proposedAction: nextAction,
      what: options?.proposedAction ?? approval.what,
      decidedAt: now,
    });
    return {
      approval: updated ?? approval,
      task: null,
      company: getCompany(approval.companyId) ?? null,
      message: "Updated with your tweak. Tap Approve whenever you're ready.",
    };
  }

  const blocked = blockedReason(
    approval.companyId,
    approval.agentId,
    Math.max(1, approval.estimatedCreditCost || 1)
  );
  if (blocked) {
    return {
      approval,
      task: null,
      company: getCompany(approval.companyId) ?? null,
      message: blocked,
      blocked: true,
    };
  }

  const task = startTask({
    companyId: approval.companyId,
    agentId: approval.agentId,
    approvalId: approval.id,
    title: approval.title,
    description: options?.proposedAction ?? approval.proposedAction,
    category: mapApprovalToCategory(approval.type),
    priority: approval.riskLevel === "high" ? "high" : "medium",
    creditCost: Math.max(1, approval.estimatedCreditCost || 1),
  });

  const updatedApproval = updateApproval(approvalId, {
    status: "approved",
    taskId: task.id,
    userNote: options?.userNote,
    proposedAction: options?.proposedAction ?? approval.proposedAction,
    decidedAt: now,
  });

  return {
    approval: updatedApproval ?? approval,
    task,
    company: getCompany(approval.companyId) ?? null,
    message: "Approved. Working on it now.",
  };
}
// ---------------------------------------------------------------------------
// Workspace Kill Switch (Global Pause All / Resume All)
// ---------------------------------------------------------------------------

export function toggleWorkspaceKillSwitch(
  companyId: ID,
  forcePaused?: boolean
): {
  company: Company;
  paused: boolean;
  agentsAffected: number;
  refundedTasksCount: number;
} | null {
  const company = getCompany(companyId);
  if (!company) return null;

  const nextPaused =
    typeof forcePaused === "boolean" ? forcePaused : company.status !== "paused";
  const nextStatus: Company["status"] = nextPaused ? "paused" : "active";

  const updatedCompany = updateCompany(companyId, { status: nextStatus }) ?? company;
  const agents = listAgents(companyId);
  let agentsAffected = 0;

  for (const agent of agents) {
    if (nextPaused) {
      if (agent.status !== "paused") {
        updateAgent(agent.id, { status: "paused" });
        agentsAffected += 1;
      }
    } else if (agent.enabled !== false) {
      updateAgent(agent.id, { status: "active" });
      agentsAffected += 1;
    }
  }

  let refundedTasksCount = 0;
  if (nextPaused) {
    const runningTasks = listTasks(companyId).filter((t) => t.status === "running");
    for (const task of runningTasks) {
      updateTask(task.id, {
        status: "cancelled",
        summary: "Paused via global Pause All switch. Credits auto-refunded.",
        completedAt: new Date().toISOString(),
      });
      const res = refundTaskCredits(
        task.id,
        `100% Auto-Refund: "${task.title}" cancelled by Pause All kill switch.`
      );
      if (res && !res.alreadyRefunded) {
        refundedTasksCount += 1;
      }
    }
  }

  return {
    company: getCompany(companyId) ?? updatedCompany,
    paused: nextPaused,
    agentsAffected,
    refundedTasksCount,
  };
}

export function retryTask(taskId: ID): { task: Task; company: Company | null; message: string } | null {
  const existing = getTask(taskId);
  if (!existing) return null;
  const blocked = blockedReason(existing.companyId, existing.agentId, existing.creditCost);
  const task = blocked ? existing : rerunTask(taskId);
  if (!task) return null;
  return { task, company: getCompany(existing.companyId) ?? null, message: blocked ?? "Retrying now." };
}

export function runNightshiftNow(
  nightshiftId: ID
): { nightshift: Nightshift; task: Task; company: Company | null } | { blocked: string } | null {
  const ns = getNightshift(nightshiftId);
  if (!ns) return null;
  const creditCost = ns.loopType === "bug_sweep" ? 2 : 1;
  const blocked = blockedReason(ns.companyId, ns.agentId, creditCost);
  if (blocked) return { blocked };

  const task = startTask({
    companyId: ns.companyId,
    agentId: ns.agentId,
    nightshiftId: ns.id,
    title: ns.name,
    description: `Scheduled check "${ns.name}": ${ns.description}\nYou have no live access to the site, inbox, ad account or logs. Produce the most useful checklist, drafts or recommendations you can from the business context, and say plainly what you could not check.`,
    category: "nightshift",
    priority: "low",
    creditCost,
  });

  const updated = updateNightshift(ns.id, {
    lastRunAt: task.createdAt,
    totalRuns: ns.totalRuns + 1,
    totalCreditsSpent: ns.totalCreditsSpent + creditCost,
  });

  return { nightshift: updated ?? ns, task, company: getCompany(ns.companyId) ?? null };
}
// ---------------------------------------------------------------------------
// Company Provisioning, Credit Packs & Tier Switching
// ---------------------------------------------------------------------------

export interface ProvisionCompanyInput {
  prompt: string;
  name?: string;
  industry?: string;
  city?: string;
  country?: string;
  tier?: SubscriptionTier;
  approvedActions?: string[];
}

export function provisionCompanyPlan(input: ProvisionCompanyInput): {
  company: Company;
  agents: Agent[];
  approvals: ApprovalCard[];
  page: SitePage;
} {
  const now = new Date().toISOString();
  const cleanPrompt = input.prompt.trim() || "Autonomous local business launched with Bullpen";
  const inferredName =
    input.name?.trim() ||
    cleanPrompt
      .split(/\s+/)
      .slice(0, 3)
      .map((w) => w.replace(/[^a-zA-Z0-9]/g, ""))
      .filter(Boolean)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
      .join(" ") ||
    "Bullpen Venture";

  const slug = `${slugify(inferredName) || "venture"}-${Math.random().toString(36).slice(2, 5)}`;
  const companyId = generateId("comp");
  const tier: SubscriptionTier = input.tier ?? "starter";
  const tierCfg = TIER_CONFIG[tier];

  const initials = inferredName
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "P")
    .join("");

  const company: Company = {
    id: companyId,
    name: inferredName,
    slug,
    tagline: cleanPrompt.slice(0, 120),
    description: `Provisioned autonomously from prompt: "${cleanPrompt}".`,
    industry: input.industry?.trim() || "Local Business & Services",
    city: input.city?.trim() || "Austin",
    country: input.country?.trim() || "United States",
    domain: `${slug}.polsia.app`,
    logoInitials: initials || "PV",
    stage: "building",
    status: "active",
    autonomyLevel: "balanced",
    subscriptionTier: tier,
    monthlyPriceUsd: tierCfg.monthlyPriceUsd,
    creditBalance: tierCfg.includedCredits,
    creditsUsedThisMonth: 0,
    monthlyRevenueUsd: 0,
    monthlyOrdersCount: 0,
    platformFeeRate: PLATFORM_FEE_RATE,
    adMarkupRate: AD_MARKUP_RATE,
    activeAgentsCount: 6,
    pendingApprovalsCount: 2,
    nextNightshiftAt: new Date(Date.now() + 8 * 3_600_000).toISOString(),
    createdAt: now,
    updatedAt: now,
  };

  createCompany(company);

  const store = getStore();
  const teamPrefix = `ag_${companyId.slice(-4)}`;
  const newAgents = createDefaultTeam(companyId, teamPrefix, now);
  store.agents.push(...newAgents);
  store.milestones.push(...createDefaultMilestones(companyId, 1));

  const note: MorningNote = {
    id: generateId("mn"),
    companyId,
    authorAgentId: newAgents[0].id,
    authorName: newAgents[0].name,
    headline: `Welcome — ${inferredName} is set up. Your 6 AI employees are ready.`,
    body: "Approve a first task below, or open Team and ask anyone for a draft.",
    updatedAt: now,
  };
  setMorningNote(companyId, note);

  const pivot: PivotCard = {
    id: generateId("piv"),
    companyId,
    title: "Fast-Cash Trial Offer",
    reason: "A low-friction flat-rate starter package converts first-time buyers 2x faster.",
    suggestedOffer: "Introductory flat-rate starter session with 100% satisfaction guarantee",
    estimatedDaysToFirstDollar: 5,
    confidenceScore: 84,
    status: "suggested",
    createdAt: now,
  };
  store.pivotCards.unshift(pivot);

  const infra: InfraService = {
    id: generateId("svc"),
    companyId,
    name: "Live Website",
    type: "web",
    region: "us-east",
    provider: "Managed Edge",
    status: "healthy",
    cpuPercent: 10,
    memoryPercent: 22,
    uptimePercent: 100,
    requestsPerMin: 12,
    latencyMs: 34,
    version: "v1.0.0",
    endpointUrl: `https://${company.domain}`,
    lastRestartAt: now,
    updatedAt: now,
  };
  store.infraServices.push(infra);
  saveStore(store);

  appendCreditLedger({
    id: generateId("cled"),
    companyId,
    type: "grant",
    amount: tierCfg.includedCredits,
    balanceAfter: tierCfg.includedCredits,
    reason: `${tierCfg.label} Plan starting credit grant`,
    createdAt: now,
  });

  const page: SitePage = {
    id: generateId("pg"),
    companyId,
    title: "Home",
    slug: "home",
    path: "/",
    seoTitle: `${inferredName} — Built with Bullpen`,
    seoDescription: cleanPrompt.slice(0, 150),
    status: "live",
    isHome: true,
    views30d: 0,
    conversionRate: 0,
    lastPublishedAt: now,
    createdAt: now,
    updatedAt: now,
    sections: [
      {
        id: generateId("sec"),
        type: "hero",
        heading: inferredName,
        subheading: cleanPrompt,
        body: "Live offer page built and verified by Sam.",
        ctaLabel: "Book Now",
        ctaHref: "/signup",
        visible: true,
      },
    ],
    deployments: [
      {
        id: generateId("dep"),
        version: "v1.0.0",
        status: "success",
        note: "Initial live launch by Sam",
        deployedAt: now,
      },
    ],
  };
  createPage(page);

  const sam = newAgents.find((a) => a.role === "engineering") ?? newAgents[0];
  const marcus = newAgents.find((a) => a.role === "research") ?? newAgents[1];

  const nightshift: Nightshift = {
    id: generateId("ns"),
    companyId,
    agentId: sam.id,
    name: "Overnight Site & Link Check",
    description: "Checks uptime, mobile layout, and booking links every night.",
    loopType: "seo_check",
    cadence: "nightly",
    windowStart: "02:00",
    windowEnd: "03:00",
    timezone: "UTC",
    autonomyLevel: "balanced",
    enabled: true,
    nextRunAt: company.nextNightshiftAt,
    totalRuns: 0,
    totalCreditsSpent: 0,
    recentRuns: [],
    createdAt: now,
    updatedAt: now,
  };
  createNightshift(nightshift);

  const approval1 = createApproval({
    id: generateId("apr"),
    companyId,
    agentId: marcus.id,
    type: "research",
    title: `Find your first 25 warm buyers in ${company.city ?? "your city"}`,
    what: `Marcus will compile 25 verified local buyers in ${company.city ?? "your city"} who need ${inferredName}.`,
    why: "Gives Maya a ready-to-reach list for $0-spend outreach tomorrow morning.",
    costLabel: "2 credits · $0 external spend",
    verifyGate: "Auto-verifies active business listings & reachable contacts; 100% credit refund on fail.",
    summary: `Compile 25 verified buyers in ${company.city ?? "your area"}.`,
    rationale: "Fastest path to your first 5 conversations.",
    proposedAction: `Research and verify 25 local prospects in ${company.city ?? "your city"}.`,
    impactLabel: "25 verified local leads",
    estimatedCreditCost: 2,
    riskLevel: "low",
    status: "pending",
    verificationStatus: "pending",
    createdAt: now,
  });

  const approval2 = createApproval({
    id: generateId("apr"),
    companyId,
    agentId: sam.id,
    type: "site_change",
    title: "Add instant booking & Stripe checkout link",
    what: `Sam will add a mobile-friendly booking form and payment link to ${company.domain}.`,
    why: "So your very first interested buyer can pay in under 60 seconds.",
    costLabel: "4 credits · $0 external spend",
    verifyGate: "Auto-verifies HTTP 200 & live checkout button; 100% credit refund on fail.",
    summary: `Wire instant booking and payment link on ${company.domain}.`,
    rationale: "Removes friction to your First Real Dollar milestone.",
    proposedAction: `Add Stripe checkout & booking form to ${company.domain}.`,
    impactLabel: "Ready to take payment",
    estimatedCreditCost: 4,
    riskLevel: "low",
    status: "pending",
    verificationStatus: "pending",
    createdAt: now,
  });

  updateSettings(companyId, {
    companyName: company.name,
    tagline: company.tagline,
    supportEmail: `hello@${slug}.polsia.app`,
  });

  return { company, agents: newAgents, approvals: [approval1, approval2], page };
}

export function purchaseCreditPack(
  companyId: ID,
  packId: ID
): { company: Company; invoice: Invoice } | null {
  const company = getCompany(companyId);
  const pack = listCreditPacks().find((p) => p.id === packId);
  if (!company || !pack) return null;

  const now = new Date().toISOString();
  const { company: updatedCompany } = recordCreditLedger(
    companyId,
    "purchase",
    pack.credits,
    `Purchased ${pack.name} (${pack.credits} credits)`
  );

  const invoice: Invoice = {
    id: generateId("inv"),
    companyId,
    number: `POL-2026-${Math.floor(1300 + Math.random() * 8600)}`,
    description: `${pack.name} (${pack.credits} credits)`,
    category: "credits",
    amountUsd: pack.priceUsd,
    status: "paid",
    issuedAt: now,
    paidAt: now,
  };
  createInvoice(invoice);

  return { company: updatedCompany ?? company, invoice };
}

export function switchSubscriptionTier(
  companyId: ID,
  tier: SubscriptionTier
): { company: Company; invoice: Invoice } | null {
  const company = getCompany(companyId);
  if (!company) return null;

  const next = TIER_CONFIG[tier];
  const prev = TIER_CONFIG[company.subscriptionTier];
  const creditBonus = Math.max(0, next.includedCredits - prev.includedCredits);
  const now = new Date().toISOString();

  let updatedCompany = updateCompany(companyId, {
    subscriptionTier: tier,
    monthlyPriceUsd: next.monthlyPriceUsd,
  });

  if (creditBonus > 0) {
    const res = recordCreditLedger(
      companyId,
      "grant",
      creditBonus,
      `Upgraded to ${next.label} Plan (+${creditBonus} bonus credits)`
    );
    if (res.company) updatedCompany = res.company;
  }

  const invoice: Invoice = {
    id: generateId("inv"),
    companyId,
    number: `POL-2026-${Math.floor(1300 + Math.random() * 8600)}`,
    description: `${next.label} Plan Subscription ($${next.monthlyPriceUsd}/mo)`,
    category: "subscription",
    amountUsd: next.monthlyPriceUsd,
    status: "paid",
    issuedAt: now,
    paidAt: now,
  };
  createInvoice(invoice);

  return { company: updatedCompany ?? company, invoice };
}
