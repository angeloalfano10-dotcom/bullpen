// Shared domain contract for the Autonomous AI Company OS (Polsia).

export type ID = string;
export type ISODateString = string;

export type SubscriptionTier = "starter" | "growth" | "scale";
export type AutonomyLevel = "supervised" | "balanced" | "autonomous";
export type ChannelType = "web" | "sms" | "whatsapp" | "telegram" | "email";

// ---------------------------------------------------------------------------
// Core Entities
// ---------------------------------------------------------------------------

export interface Company {
  id: ID;
  name: string;
  slug: string;
  tagline: string;
  description: string;
  industry: string;
  city?: string;
  country?: string;
  domain: string;
  customDomain?: string;
  logoInitials: string;
  stage: "idea" | "building" | "live" | "scaling";
  status: "provisioning" | "active" | "paused";
  autonomyLevel: AutonomyLevel;
  subscriptionTier: SubscriptionTier;
  monthlyPriceUsd: number;
  creditBalance: number;
  creditsUsedThisMonth: number;
  monthlyRevenueUsd: number;
  monthlyOrdersCount: number;
  platformFeeRate: number; // 0.03 (3% transaction fee)
  adMarkupRate: number; // 0.20 (20% managed ad spend markup)
  activeAgentsCount: number;
  pendingApprovalsCount: number;
  nextNightshiftAt: ISODateString;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

export type AgentRole =
  | "cofounder"
  | "research"
  | "engineering"
  | "growth"
  | "support"
  | "finance"
  | "design"
  | "ops"
  | "analytics";

export type AgentStatus = "active" | "working" | "idle" | "sleeping" | "paused";
export type AgentModelTier = "frontier" | "cheap" | "coding" | "cheap_sql";
export type AgentDotColor = "indigo" | "sky" | "violet" | "amber" | "emerald" | "slate";

export interface Agent {
  id: ID;
  companyId: ID;
  name: string;
  handle: string;
  role: AgentRole;
  title: string;
  description: string;
  avatarInitials: string;
  accentColor: string;
  dotColor?: AgentDotColor;
  modelTier?: AgentModelTier;
  maxSteps?: number;
  maxCostUsd?: number;
  creditCost?: number;
  freePerk?: string;
  instructions?: string;
  dailyCreditCap?: number;
  creditsUsedToday?: number;
  enabled?: boolean;
  status: AgentStatus;
  currentTaskId?: ID;
  currentActivity: string;
  tasksCompleted: number;
  creditsConsumed: number;
  successRate: number; // 0..100
  lastActiveAt: ISODateString;
}

export type TaskStatus = "queued" | "running" | "completed" | "failed" | "cancelled";
export type TaskPriority = "low" | "medium" | "high" | "urgent";
export type TaskCategory =
  | "engineering"
  | "marketing"
  | "design"
  | "support"
  | "nightshift"
  | "infra"
  | "analytics"
  | "billing"
  | "research"
  | "finance";

export type VerificationStatus = "pending" | "verified" | "failed";

export interface TaskLogEntry {
  id: ID;
  timestamp: ISODateString;
  level: "info" | "success" | "warn" | "error";
  message: string;
}

export interface Task {
  id: ID;
  companyId: ID;
  agentId: ID;
  approvalId?: ID;
  nightshiftId?: ID;
  title: string;
  description: string;
  category: TaskCategory;
  priority: TaskPriority;
  status: TaskStatus;
  progress: number; // 0..100
  creditCost: number;
  summary?: string;
  /** Markdown deliverable written by the model. */
  result?: string;
  /** True for tasks executed by the model (not seeded demo data). */
  aiRun?: boolean;
  diffPreview?: string;
  resultUrl?: string;
  verificationStatus?: VerificationStatus;
  verificationNote?: string;
  refunded?: boolean;
  refundAmount?: number;
  logs: TaskLogEntry[];
  startedAt?: ISODateString;
  completedAt?: ISODateString;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

export type ApprovalType =
  | "deploy"
  | "ad_campaign"
  | "email_reply"
  | "site_change"
  | "budget"
  | "task"
  | "nightshift"
  | "infra"
  | "outreach"
  | "research";

export type ApprovalStatus =
  | "pending"
  | "approved"
  | "tweaked"
  | "rejected"
  | "expired"
  | "edited";

export interface ApprovalCard {
  id: ID;
  companyId: ID;
  agentId: ID;
  taskId?: ID;
  type: ApprovalType;
  title: string;
  /** 4-line card contract */
  what?: string;
  why?: string;
  costLabel?: string;
  verifyGate?: string;
  /** Backwards-compatible summary fields */
  summary: string;
  rationale: string;
  proposedAction: string;
  impactLabel: string;
  estimatedCreditCost: number;
  estimatedSpendUsd?: number;
  riskLevel: "low" | "medium" | "high";
  status: ApprovalStatus;
  verificationStatus?: VerificationStatus;
  verificationNote?: string;
  diffPreview?: string;
  metadata?: Record<string, string | number | boolean>;
  userNote?: string;
  expiresAt?: ISODateString;
  decidedAt?: ISODateString;
  createdAt: ISODateString;
}

// ---------------------------------------------------------------------------
// Credit Ledger (Append-Only) + Milestones + Morning Note + Pivot Card
// ---------------------------------------------------------------------------

export type CreditLedgerType = "grant" | "purchase" | "reserve" | "settle" | "refund";

export interface CreditLedgerEntry {
  id: ID;
  companyId: ID;
  type: CreditLedgerType;
  amount: number; // positive for grant/purchase/refund, negative for reserve/settle
  balanceAfter: number;
  reason: string;
  taskId?: ID;
  approvalId?: ID;
  agentId?: ID;
  createdAt: ISODateString;
}

export type FirstDollarMilestoneTitle =
  | "Go Live"
  | "Get In Front of People"
  | "First Conversation"
  | "First Real Dollar"
  | "Autopilot & Scale";

export interface FirstDollarMilestone {
  id: ID;
  companyId: ID;
  step: 1 | 2 | 3 | 4 | 5;
  title: FirstDollarMilestoneTitle;
  description: string;
  status: "completed" | "current" | "upcoming";
  completedAt?: ISODateString;
}

export interface MorningNote {
  id: ID;
  companyId: ID;
  authorAgentId: ID;
  authorName: string;
  headline: string;
  body: string;
  updatedAt: ISODateString;
}

export interface PivotCard {
  id: ID;
  companyId: ID;
  title: string;
  reason: string;
  suggestedOffer: string;
  estimatedDaysToFirstDollar: number;
  confidenceScore: number;
  status: "suggested" | "accepted" | "dismissed";
  createdAt: ISODateString;
}

// ---------------------------------------------------------------------------
// Local Idea Validator
// ---------------------------------------------------------------------------

export type ValidatorBudget = "$0 outreach only" | "Under $200" | "$500+";
export type ValidatorMode = "new" | "existing";
export type ValidatorModel =
  | "local_service"
  | "micro_service"
  | "digital_product"
  | "local_directory"
  | "existing_business";

export interface ValidateRequest {
  city: string;
  country: string;
  budget: ValidatorBudget;
  mode: ValidatorMode;
  vibe: ValidatorModel | string;
  existingBusinessSummary?: string;
}

export interface ValidatedIdeaScoreBreakdown {
  demand: number; // 0..25
  gap: number; // 0..25
  ticket: number; // 0..20
  speed: number; // 0..15
  automation: number; // 0..15
}

export interface ValidatedIdeaDayOneApproval {
  title: string;
  agentName: string;
  what: string;
  why: string;
  costLabel: string;
  verifyGate: string;
  estimatedCreditCost: number;
}

export interface ValidatedIdea {
  id: ID;
  rank: 1 | 2 | 3;
  name: string;
  tagline: string;
  model: ValidatorModel;
  modelLabel: string;
  score: number; // 0..100
  scoreBreakdown: ValidatedIdeaScoreBreakdown;
  localEvidence: string[];
  offerAndPrice: string;
  firstFiveCustomersPlaybook: string[];
  monthOneTarget: string;
  dayOneApprovals: ValidatedIdeaDayOneApproval[];
}

export interface ValidateResponse {
  city: string;
  country: string;
  budget: ValidatorBudget;
  mode: ValidatorMode;
  vibe: ValidatorModel;
  generatedAt: ISODateString;
  ideas: ValidatedIdea[];
}

// ---------------------------------------------------------------------------
// Nightshifts, Chat, Site, Ads, Email, Infra, Billing, Analytics, Settings
// ---------------------------------------------------------------------------

export type NightshiftCadence = "nightly" | "weekdays" | "twice_daily" | "weekly";
export type NightshiftLoopType =
  | "seo_check"
  | "bug_sweep"
  | "ad_optimization"
  | "email_triage"
  | "conversion_audit"
  | "security_patch";

export interface NightshiftRun {
  id: ID;
  nightshiftId: ID;
  status: "completed" | "running" | "failed" | "skipped";
  startedAt: ISODateString;
  completedAt?: ISODateString;
  summary: string;
  diffSummary?: string;
  tasksSpawned: number;
  creditsSpent: number;
  findingsCount: number;
}

export interface Nightshift {
  id: ID;
  companyId: ID;
  agentId: ID;
  name: string;
  description: string;
  loopType: NightshiftLoopType;
  cadence: NightshiftCadence;
  windowStart: string; // "01:00"
  windowEnd: string; // "05:00"
  timezone: string;
  autonomyLevel: AutonomyLevel;
  enabled: boolean;
  lastRunAt?: ISODateString;
  nextRunAt: ISODateString;
  totalRuns: number;
  totalCreditsSpent: number;
  recentRuns: NightshiftRun[];
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

export interface ChatMessage {
  id: ID;
  companyId: ID;
  channel: ChannelType;
  sender: "user" | "agent" | "system";
  agentId?: ID;
  content: string;
  command?: string;
  proposalCardId?: ID;
  proposalCard?: ApprovalCard;
  taskId?: ID;
  read: boolean;
  createdAt: ISODateString;
}

export interface SitePageSection {
  id: ID;
  type: "hero" | "features" | "pricing" | "testimonials" | "cta" | "faq" | "custom";
  heading: string;
  subheading?: string;
  body: string;
  ctaLabel?: string;
  ctaHref?: string;
  visible: boolean;
}

export type SitePageStatus = "draft" | "deploying" | "live" | "archived";

export interface SitePageDeployment {
  id: ID;
  version: string;
  status: "success" | "failed" | "building";
  note: string;
  deployedAt: ISODateString;
}

export interface SitePage {
  id: ID;
  companyId: ID;
  title: string;
  slug: string;
  path: string;
  seoTitle: string;
  seoDescription: string;
  status: SitePageStatus;
  customDomain?: string;
  isHome: boolean;
  sections: SitePageSection[];
  deployments: SitePageDeployment[];
  views30d: number;
  conversionRate: number; // 0..100
  lastPublishedAt?: ISODateString;
  updatedAt: ISODateString;
  createdAt: ISODateString;
}

export type AdPlatform = "meta" | "google" | "tiktok" | "x" | "linkedin";
export type AdCampaignStatus = "draft" | "pending_approval" | "active" | "paused" | "completed";

export interface AdCampaign {
  id: ID;
  companyId: ID;
  name: string;
  platform: AdPlatform;
  objective: "traffic" | "leads" | "conversions" | "awareness";
  status: AdCampaignStatus;
  mediaBudgetUsd: number;
  markupRate: number; // 0.20 (20% managed fee)
  managedFeeUsd: number;
  totalBudgetUsd: number;
  spentUsd: number;
  impressions: number;
  clicks: number;
  conversions: number;
  ctr: number; // percentage
  roas: number; // multiplier e.g. 3.4
  headline: string;
  bodyCopy: string;
  ctaText: string;
  landingPath: string;
  audienceTags: string[];
  startDate: ISODateString;
  endDate?: ISODateString;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

export interface EmailMessage {
  id: ID;
  fromName: string;
  fromEmail: string;
  toEmail: string;
  body: string;
  direction: "inbound" | "outbound";
  sentByAgent: boolean;
  sentAt: ISODateString;
}

export type EmailThreadStatus = "needs_approval" | "auto_handled" | "sent" | "archived";

export interface EmailThread {
  id: ID;
  companyId: ID;
  customerName: string;
  customerEmail: string;
  subject: string;
  preview: string;
  status: EmailThreadStatus;
  priority: "low" | "normal" | "high";
  labels: string[];
  unread: boolean;
  autoReplyEnabled: boolean;
  aiDraftReply?: string;
  confidenceScore?: number; // 0..100
  messages: EmailMessage[];
  lastMessageAt: ISODateString;
  createdAt: ISODateString;
}

export type InfraServiceType = "web" | "worker" | "database" | "browser" | "email" | "queue";
export type InfraServiceStatus = "healthy" | "degraded" | "deploying" | "offline";

export interface EnvVar {
  key: string;
  maskedValue: string;
  environment: "production" | "preview" | "all";
  updatedAt: ISODateString;
}

export interface BrowserLoopLog {
  id: ID;
  serviceId: ID;
  taskName: string;
  url: string;
  status: "success" | "running" | "error";
  durationMs: number;
  timestamp: ISODateString;
  summary: string;
}

export interface InfraService {
  id: ID;
  companyId: ID;
  name: string;
  type: InfraServiceType;
  region: string;
  provider: string;
  status: InfraServiceStatus;
  cpuPercent: number;
  memoryPercent: number;
  uptimePercent: number;
  requestsPerMin: number;
  latencyMs: number;
  version: string;
  endpointUrl?: string;
  envVars?: EnvVar[];
  lastRestartAt: ISODateString;
  updatedAt: ISODateString;
}

export interface DbColumn {
  name: string;
  type: "text" | "number" | "boolean" | "date" | "json";
  nullable?: boolean;
  primaryKey?: boolean;
}

export type DbRow = Record<string, string | number | boolean | null>;

export interface DbTable {
  id: ID;
  companyId: ID;
  name: string;
  description: string;
  rowCount: number;
  sizeKb: number;
  columns: DbColumn[];
  rows: DbRow[];
  updatedAt: ISODateString;
}

export interface CreditPack {
  id: ID;
  name: string;
  credits: number;
  priceUsd: number;
  pricePerCredit: number;
  savingsPercent: number;
  popular?: boolean;
  description: string;
}

export type InvoiceStatus = "paid" | "open" | "void" | "refunded";

export interface Invoice {
  id: ID;
  companyId: ID;
  number: string;
  description: string;
  category: "subscription" | "credits" | "transaction_fee" | "ad_spend";
  amountUsd: number;
  status: InvoiceStatus;
  issuedAt: ISODateString;
  paidAt?: ISODateString;
  pdfUrl?: string;
}

export interface FeeLedgerEntry {
  id: ID;
  companyId: ID;
  date: ISODateString;
  description: string;
  grossSaleUsd: number;
  feeRate: number; // 0.03
  feeAmountUsd: number;
  netAmountUsd: number;
  orderRef: string;
}

export interface AnalyticsPoint {
  date: string; // "2026-12-01" or display label
  label: string;
  revenueUsd: number;
  adSpendUsd: number;
  platformFeeUsd: number;
  netProfitUsd: number;
  tasksCompleted: number;
  creditsUsed: number;
  approvalsCount: number;
  visitors: number;
  conversions: number;
}

export interface UserSession {
  id: ID;
  userId: ID;
  email: string;
  name: string;
  avatarInitials: string;
  role: "owner" | "admin" | "member";
  activeCompanyId: ID;
  authenticated: boolean;
  provider: "email" | "magic_link" | "demo";
  createdAt: ISODateString;
  expiresAt: ISODateString;
}

export interface ChannelConnection {
  channel: ChannelType;
  enabled: boolean;
  handle: string;
  verified: boolean;
  syncStatus: "connected" | "disconnected" | "pending";
}

export interface NotificationPreferences {
  approvalRequired: boolean;
  nightshiftSummary: boolean;
  taskFailures: boolean;
  weeklyRevenueReport: boolean;
  lowCreditsThreshold: number;
  emailDigest: "instant" | "daily" | "weekly" | "off";
}

export interface AutonomyGuardrails {
  level: AutonomyLevel;
  maxAutoSpendUsd: number;
  maxAutoCreditsPerTask: number;
  requireApprovalForDeploys: boolean;
  requireApprovalForEmails: boolean;
  requireApprovalForAds: boolean;
  requireApprovalForDbWrites: boolean;
}

export interface AppSettings {
  companyId: ID;
  companyName: string;
  tagline: string;
  supportEmail: string;
  timezone: string;
  currency: "USD";
  defaultChannel: ChannelType;
  theme: "light" | "dark" | "system";
  guardrails: AutonomyGuardrails;
  channels: ChannelConnection[];
  notifications: NotificationPreferences;
  updatedAt: ISODateString;
}

// ---------------------------------------------------------------------------
// Store & API Contracts
// ---------------------------------------------------------------------------

export interface PolsiaStore {
  session: UserSession | null;
  companies: Company[];
  agents: Agent[];
  tasks: Task[];
  approvals: ApprovalCard[];
  creditLedger: CreditLedgerEntry[];
  milestones: FirstDollarMilestone[];
  morningNotes: Record<ID, MorningNote>;
  pivotCards: PivotCard[];
  nightshifts: Nightshift[];
  chatMessages: ChatMessage[];
  pages: SitePage[];
  campaigns: AdCampaign[];
  emails: EmailThread[];
  infraServices: InfraService[];
  browserLogs: BrowserLoopLog[];
  dbTables: DbTable[];
  creditPacks: CreditPack[];
  invoices: Invoice[];
  feeLedger: FeeLedgerEntry[];
  analytics: AnalyticsPoint[];
  settings: Record<ID, AppSettings>;
  updatedAt: ISODateString;
}

export interface ApiResponse<T> {
  data: T;
  message?: string;
}

export interface ApiError {
  error: string;
  details?: unknown;
}
