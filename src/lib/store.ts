import fs from "node:fs";
import path from "node:path";
import type {
  AdCampaign,
  Agent,
  AnalyticsPoint,
  AppSettings,
  ApprovalCard,
  BrowserLoopLog,
  ChatMessage,
  Company,
  CreditLedgerEntry,
  CreditPack,
  DbRow,
  DbTable,
  EmailThread,
  FeeLedgerEntry,
  FirstDollarMilestone,
  ID,
  InfraService,
  Invoice,
  MorningNote,
  Nightshift,
  PivotCard,
  PolsiaStore,
  SitePage,
  Task,
  UserSession,
} from "@/types/polsia";
import { hosted, requestData } from "./data";
import { createSeedStore } from "./seed";
import { generateId } from "./utils";

const DATA_DIR = path.join(process.cwd(), ".data");
const STORE_PATH = path.join(DATA_DIR, "polsia-store.json");

const globalForPolsia = globalThis as unknown as {
  __polsiaStore?: PolsiaStore;
};

function isCurrentSchema(parsed: PolsiaStore | null): parsed is PolsiaStore {
  if (!parsed || !Array.isArray(parsed.companies)) return false;
  if (!Array.isArray(parsed.creditLedger)) return false;
  if (!Array.isArray(parsed.milestones)) return false;
  if (!parsed.morningNotes || typeof parsed.morningNotes !== "object") return false;
  if (!Array.isArray(parsed.pivotCards)) return false;
  // Ensure the 6 named AI employees are present on the seeded store
  const hasNamedTeam = Array.isArray(parsed.agents) && parsed.agents.some((a) => a.dotColor !== undefined);
  return hasNamedTeam;
}

function readStoreFromDisk(): PolsiaStore | null {
  try {
    if (!fs.existsSync(STORE_PATH)) return null;
    const raw = fs.readFileSync(STORE_PATH, "utf-8");
    const parsed = JSON.parse(raw) as PolsiaStore;
    if (!isCurrentSchema(parsed)) throw new Error("unrecognised data");
    return parsed;
  } catch (err) {
    // About to start fresh: keep a copy of what was there.
    console.error("Could not read saved data:", err);
    if (fs.existsSync(STORE_PATH)) fs.copyFileSync(STORE_PATH, `${STORE_PATH}.damaged-${Date.now()}`);
    return null;
  }
}

function writeStoreToDisk(store: PolsiaStore): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    // Write then rename, so a crash mid-write cannot leave half a file.
    const tmp = `${STORE_PATH}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(store, null, 2), "utf-8");
    fs.renameSync(tmp, STORE_PATH);
  } catch {
    // Fallback gracefully to in-memory store if filesystem is read-only.
  }
}

export function getStore(): PolsiaStore {
  const request = requestData.getStore();
  if (request) return request.data;
  if (hosted()) throw new Error("Saved data was used outside withData().");
  if (globalForPolsia.__polsiaStore && isCurrentSchema(globalForPolsia.__polsiaStore)) {
    return globalForPolsia.__polsiaStore;
  }
  const disk = readStoreFromDisk();
  const store = disk ?? createSeedStore();
  globalForPolsia.__polsiaStore = store;
  if (!disk) {
    writeStoreToDisk(store);
  }
  return store;
}

export function saveStore(store: PolsiaStore): PolsiaStore {
  store.updatedAt = new Date().toISOString();
  const request = requestData.getStore();
  if (request) {
    request.data = store;
    request.dirty = true;
    return store;
  }
  globalForPolsia.__polsiaStore = store;
  writeStoreToDisk(store);
  return store;
}

export function resetStore(): PolsiaStore {
  const fresh = createSeedStore();
  return saveStore(fresh);
}

export function getActiveCompanyId(overrideId?: string | null): ID {
  const store = getStore();
  if (overrideId && store.companies.some((c) => c.id === overrideId)) {
    return overrideId;
  }
  const fromSession = store.session?.activeCompanyId;
  if (fromSession && store.companies.some((c) => c.id === fromSession)) {
    return fromSession;
  }
  return store.companies[0]?.id ?? "comp_cinder";
}

function syncCompanyCounts(store: PolsiaStore, companyId: ID): void {
  const company = store.companies.find((c) => c.id === companyId);
  if (!company) return;
  company.pendingApprovalsCount = store.approvals.filter(
    (a) => a.companyId === companyId && a.status === "pending"
  ).length;
  company.activeAgentsCount = store.agents.filter(
    (a) =>
      a.companyId === companyId &&
      a.enabled !== false &&
      (a.status === "active" || a.status === "working")
  ).length;
  company.updatedAt = new Date().toISOString();
}

// ---------------------------------------------------------------------------
// Session
// ---------------------------------------------------------------------------

export function getSession(): UserSession | null {
  return getStore().session;
}

export function setSession(session: UserSession): UserSession {
  const store = getStore();
  store.session = session;
  saveStore(store);
  return session;
}

export function clearSession(): void {
  const store = getStore();
  store.session = null;
  saveStore(store);
}

// ---------------------------------------------------------------------------
// Companies
// ---------------------------------------------------------------------------

export function listCompanies(): Company[] {
  return getStore().companies;
}

export function getCompany(id: ID): Company | undefined {
  return getStore().companies.find((c) => c.id === id);
}

export function createCompany(company: Company): Company {
  const store = getStore();
  store.companies.unshift(company);
  if (store.session) {
    store.session.activeCompanyId = company.id;
  }
  saveStore(store);
  return company;
}

export function updateCompany(id: ID, patch: Partial<Company>): Company | null {
  const store = getStore();
  const idx = store.companies.findIndex((c) => c.id === id);
  if (idx === -1) return null;
  const updated: Company = {
    ...store.companies[idx],
    ...patch,
    id,
    updatedAt: new Date().toISOString(),
  };
  store.companies[idx] = updated;
  saveStore(store);
  return updated;
}

export function deleteCompany(id: ID): boolean {
  const store = getStore();
  const before = store.companies.length;
  store.companies = store.companies.filter((c) => c.id !== id);
  if (store.companies.length === before) return false;
  if (store.session?.activeCompanyId === id) {
    store.session.activeCompanyId = store.companies[0]?.id ?? "";
  }
  saveStore(store);
  return true;
}

// ---------------------------------------------------------------------------
// Agents (6 Named AI Employees)
// ---------------------------------------------------------------------------

export function listAgents(companyId?: ID): Agent[] {
  const store = getStore();
  return companyId ? store.agents.filter((a) => a.companyId === companyId) : store.agents;
}

export function getAgent(id: ID): Agent | undefined {
  return getStore().agents.find((a) => a.id === id);
}

export function createAgent(agent: Agent): Agent {
  const store = getStore();
  store.agents.push(agent);
  syncCompanyCounts(store, agent.companyId);
  saveStore(store);
  return agent;
}

export function updateAgent(id: ID, patch: Partial<Agent>): Agent | null {
  const store = getStore();
  const idx = store.agents.findIndex((a) => a.id === id);
  if (idx === -1) return null;
  const existing = store.agents[idx];
  const updated: Agent = { ...existing, ...patch, id };

  // Keep enabled & status synchronized when toggling 1-click Active/Paused
  if (typeof patch.enabled === "boolean") {
    updated.status = patch.enabled
      ? existing.status === "paused"
        ? "active"
        : updated.status
      : "paused";
  } else if (patch.status === "paused") {
    updated.enabled = false;
  } else if (patch.status === "active" || patch.status === "working") {
    updated.enabled = true;
  }

  // Keep initials & handle aligned when renaming employee
  if (patch.name && patch.name.trim()) {
    const clean = patch.name.trim();
    updated.name = clean;
    if (!patch.avatarInitials) {
      updated.avatarInitials = clean
        .split(/\s+/)
        .slice(0, 2)
        .map((w) => w[0]?.toUpperCase() ?? "A")
        .join("")
        .slice(0, 2);
    }
    if (!patch.handle) {
      updated.handle = `@${clean.toLowerCase().replace(/[^a-z0-9]+/g, "")}`;
    }
  }

  store.agents[idx] = updated;
  syncCompanyCounts(store, updated.companyId);
  saveStore(store);
  return updated;
}

// ---------------------------------------------------------------------------
// Credit Ledger (Append-Only), Milestones, Morning Notes, Pivot Cards
// ---------------------------------------------------------------------------

export function listCreditLedger(companyId?: ID): CreditLedgerEntry[] {
  const store = getStore();
  return companyId
    ? store.creditLedger.filter((e) => e.companyId === companyId)
    : store.creditLedger;
}

export function appendCreditLedger(entry: CreditLedgerEntry): CreditLedgerEntry {
  const store = getStore();
  store.creditLedger.unshift(entry);
  saveStore(store);
  return entry;
}

export function listMilestones(companyId?: ID): FirstDollarMilestone[] {
  const store = getStore();
  const items = companyId
    ? store.milestones.filter((m) => m.companyId === companyId)
    : store.milestones;
  return [...items].sort((a, b) => a.step - b.step);
}

export function updateMilestone(
  id: ID,
  patch: Partial<FirstDollarMilestone>
): FirstDollarMilestone | null {
  const store = getStore();
  const idx = store.milestones.findIndex((m) => m.id === id);
  if (idx === -1) return null;
  const updated: FirstDollarMilestone = { ...store.milestones[idx], ...patch, id };
  store.milestones[idx] = updated;
  saveStore(store);
  return updated;
}

export function getMorningNote(companyId: ID): MorningNote | null {
  const store = getStore();
  return store.morningNotes[companyId] ?? null;
}

export function setMorningNote(companyId: ID, note: MorningNote): MorningNote {
  const store = getStore();
  store.morningNotes[companyId] = note;
  saveStore(store);
  return note;
}

export function listPivotCards(companyId?: ID): PivotCard[] {
  const store = getStore();
  return companyId
    ? store.pivotCards.filter((p) => p.companyId === companyId)
    : store.pivotCards;
}

export function updatePivotCard(id: ID, patch: Partial<PivotCard>): PivotCard | null {
  const store = getStore();
  const idx = store.pivotCards.findIndex((p) => p.id === id);
  if (idx === -1) return null;
  const updated: PivotCard = { ...store.pivotCards[idx], ...patch, id };
  store.pivotCards[idx] = updated;
  saveStore(store);
  return updated;
}

// ---------------------------------------------------------------------------
// Tasks
// ---------------------------------------------------------------------------

export function listTasks(companyId?: ID): Task[] {
  const store = getStore();
  return companyId ? store.tasks.filter((t) => t.companyId === companyId) : store.tasks;
}

export function getTask(id: ID): Task | undefined {
  return getStore().tasks.find((t) => t.id === id);
}

export function createTask(task: Task): Task {
  const store = getStore();
  store.tasks.unshift(task);
  saveStore(store);
  return task;
}

export function updateTask(id: ID, patch: Partial<Task>): Task | null {
  const store = getStore();
  const idx = store.tasks.findIndex((t) => t.id === id);
  if (idx === -1) return null;
  const updated: Task = {
    ...store.tasks[idx],
    ...patch,
    id,
    updatedAt: new Date().toISOString(),
  };
  store.tasks[idx] = updated;
  saveStore(store);
  return updated;
}

export function deleteTask(id: ID): boolean {
  const store = getStore();
  const before = store.tasks.length;
  store.tasks = store.tasks.filter((t) => t.id !== id);
  if (store.tasks.length === before) return false;
  saveStore(store);
  return true;
}

// ---------------------------------------------------------------------------
// Approvals
// ---------------------------------------------------------------------------

export function listApprovals(companyId?: ID): ApprovalCard[] {
  const store = getStore();
  return companyId ? store.approvals.filter((a) => a.companyId === companyId) : store.approvals;
}

export function getApproval(id: ID): ApprovalCard | undefined {
  return getStore().approvals.find((a) => a.id === id);
}

export function createApproval(approval: ApprovalCard): ApprovalCard {
  const store = getStore();
  store.approvals.unshift(approval);
  syncCompanyCounts(store, approval.companyId);
  saveStore(store);
  return approval;
}

export function updateApproval(id: ID, patch: Partial<ApprovalCard>): ApprovalCard | null {
  const store = getStore();
  const idx = store.approvals.findIndex((a) => a.id === id);
  if (idx === -1) return null;
  const updated: ApprovalCard = { ...store.approvals[idx], ...patch, id };
  store.approvals[idx] = updated;
  syncCompanyCounts(store, updated.companyId);
  saveStore(store);
  return updated;
}

export function deleteApproval(id: ID): boolean {
  const store = getStore();
  const target = store.approvals.find((a) => a.id === id);
  if (!target) return false;
  store.approvals = store.approvals.filter((a) => a.id !== id);
  syncCompanyCounts(store, target.companyId);
  saveStore(store);
  return true;
}

// ---------------------------------------------------------------------------
// Nightshifts
// ---------------------------------------------------------------------------

export function listNightshifts(companyId?: ID): Nightshift[] {
  const store = getStore();
  return companyId
    ? store.nightshifts.filter((n) => n.companyId === companyId)
    : store.nightshifts;
}

export function getNightshift(id: ID): Nightshift | undefined {
  return getStore().nightshifts.find((n) => n.id === id);
}

export function createNightshift(nightshift: Nightshift): Nightshift {
  const store = getStore();
  store.nightshifts.unshift(nightshift);
  saveStore(store);
  return nightshift;
}

export function updateNightshift(id: ID, patch: Partial<Nightshift>): Nightshift | null {
  const store = getStore();
  const idx = store.nightshifts.findIndex((n) => n.id === id);
  if (idx === -1) return null;
  const updated: Nightshift = {
    ...store.nightshifts[idx],
    ...patch,
    id,
    updatedAt: new Date().toISOString(),
  };
  store.nightshifts[idx] = updated;
  saveStore(store);
  return updated;
}

export function deleteNightshift(id: ID): boolean {
  const store = getStore();
  const before = store.nightshifts.length;
  store.nightshifts = store.nightshifts.filter((n) => n.id !== id);
  if (store.nightshifts.length === before) return false;
  saveStore(store);
  return true;
}

// ---------------------------------------------------------------------------
// Chat Messages
// ---------------------------------------------------------------------------

export function listChatMessages(companyId?: ID, channel?: string): ChatMessage[] {
  const store = getStore();
  return store.chatMessages.filter((m) => {
    if (companyId && m.companyId !== companyId) return false;
    if (channel && channel !== "all" && m.channel !== channel) return false;
    return true;
  });
}

export function addChatMessage(message: ChatMessage): ChatMessage {
  const store = getStore();
  store.chatMessages.push(message);
  saveStore(store);
  return message;
}

export function markChatRead(companyId: ID, channel?: string): number {
  const store = getStore();
  let count = 0;
  for (const msg of store.chatMessages) {
    if (msg.companyId === companyId && !msg.read && (!channel || msg.channel === channel)) {
      msg.read = true;
      count += 1;
    }
  }
  if (count > 0) saveStore(store);
  return count;
}

// ---------------------------------------------------------------------------
// Site Pages
// ---------------------------------------------------------------------------

export function listPages(companyId?: ID): SitePage[] {
  const store = getStore();
  return companyId ? store.pages.filter((p) => p.companyId === companyId) : store.pages;
}

export function getPage(id: ID): SitePage | undefined {
  return getStore().pages.find((p) => p.id === id);
}

export function createPage(page: SitePage): SitePage {
  const store = getStore();
  store.pages.push(page);
  saveStore(store);
  return page;
}

export function updatePage(id: ID, patch: Partial<SitePage>): SitePage | null {
  const store = getStore();
  const idx = store.pages.findIndex((p) => p.id === id);
  if (idx === -1) return null;
  const updated: SitePage = {
    ...store.pages[idx],
    ...patch,
    id,
    updatedAt: new Date().toISOString(),
  };
  store.pages[idx] = updated;
  saveStore(store);
  return updated;
}

export function deletePage(id: ID): boolean {
  const store = getStore();
  const before = store.pages.length;
  store.pages = store.pages.filter((p) => p.id !== id);
  if (store.pages.length === before) return false;
  saveStore(store);
  return true;
}

// ---------------------------------------------------------------------------
// Ad Campaigns
// ---------------------------------------------------------------------------

export function listCampaigns(companyId?: ID): AdCampaign[] {
  const store = getStore();
  return companyId ? store.campaigns.filter((c) => c.companyId === companyId) : store.campaigns;
}

export function getCampaign(id: ID): AdCampaign | undefined {
  return getStore().campaigns.find((c) => c.id === id);
}

export function createCampaign(campaign: AdCampaign): AdCampaign {
  const store = getStore();
  store.campaigns.unshift(campaign);
  saveStore(store);
  return campaign;
}

export function updateCampaign(id: ID, patch: Partial<AdCampaign>): AdCampaign | null {
  const store = getStore();
  const idx = store.campaigns.findIndex((c) => c.id === id);
  if (idx === -1) return null;
  const updated: AdCampaign = {
    ...store.campaigns[idx],
    ...patch,
    id,
    updatedAt: new Date().toISOString(),
  };
  store.campaigns[idx] = updated;
  saveStore(store);
  return updated;
}

export function deleteCampaign(id: ID): boolean {
  const store = getStore();
  const before = store.campaigns.length;
  store.campaigns = store.campaigns.filter((c) => c.id !== id);
  if (store.campaigns.length === before) return false;
  saveStore(store);
  return true;
}

// ---------------------------------------------------------------------------
// Email Threads
// ---------------------------------------------------------------------------

export function listEmails(companyId?: ID): EmailThread[] {
  const store = getStore();
  return companyId ? store.emails.filter((e) => e.companyId === companyId) : store.emails;
}

export function getEmail(id: ID): EmailThread | undefined {
  return getStore().emails.find((e) => e.id === id);
}

export function createEmail(email: EmailThread): EmailThread {
  const store = getStore();
  store.emails.unshift(email);
  saveStore(store);
  return email;
}

export function updateEmail(id: ID, patch: Partial<EmailThread>): EmailThread | null {
  const store = getStore();
  const idx = store.emails.findIndex((e) => e.id === id);
  if (idx === -1) return null;
  const updated: EmailThread = { ...store.emails[idx], ...patch, id };
  store.emails[idx] = updated;
  saveStore(store);
  return updated;
}

export function deleteEmail(id: ID): boolean {
  const store = getStore();
  const before = store.emails.length;
  store.emails = store.emails.filter((e) => e.id !== id);
  if (store.emails.length === before) return false;
  saveStore(store);
  return true;
}

// ---------------------------------------------------------------------------
// Infrastructure & Database
// ---------------------------------------------------------------------------

export function listInfraServices(companyId?: ID): InfraService[] {
  const store = getStore();
  return companyId
    ? store.infraServices.filter((s) => s.companyId === companyId)
    : store.infraServices;
}

export function getInfraService(id: ID): InfraService | undefined {
  return getStore().infraServices.find((s) => s.id === id);
}

export function updateInfraService(id: ID, patch: Partial<InfraService>): InfraService | null {
  const store = getStore();
  const idx = store.infraServices.findIndex((s) => s.id === id);
  if (idx === -1) return null;
  const updated: InfraService = {
    ...store.infraServices[idx],
    ...patch,
    id,
    updatedAt: new Date().toISOString(),
  };
  store.infraServices[idx] = updated;
  saveStore(store);
  return updated;
}

export function listBrowserLogs(serviceId?: ID): BrowserLoopLog[] {
  const store = getStore();
  return serviceId ? store.browserLogs.filter((l) => l.serviceId === serviceId) : store.browserLogs;
}

export function addBrowserLog(log: BrowserLoopLog): BrowserLoopLog {
  const store = getStore();
  store.browserLogs.unshift(log);
  saveStore(store);
  return log;
}

export function listDbTables(companyId?: ID): DbTable[] {
  const store = getStore();
  return companyId ? store.dbTables.filter((t) => t.companyId === companyId) : store.dbTables;
}

export function getDbTable(id: ID): DbTable | undefined {
  return getStore().dbTables.find((t) => t.id === id);
}

export function addDbRow(tableId: ID, row: DbRow): DbTable | null {
  const store = getStore();
  const table = store.dbTables.find((t) => t.id === tableId);
  if (!table) return null;
  const pkCol = table.columns.find((c) => c.primaryKey);
  const newRow: DbRow = pkCol && !row[pkCol.name] ? { [pkCol.name]: generateId("row"), ...row } : row;
  table.rows.unshift(newRow);
  table.rowCount += 1;
  table.sizeKb += 1;
  table.updatedAt = new Date().toISOString();
  saveStore(store);
  return table;
}

// ---------------------------------------------------------------------------
// Billing & Analytics
// ---------------------------------------------------------------------------

export function listCreditPacks(): CreditPack[] {
  return getStore().creditPacks;
}

export function listInvoices(companyId?: ID): Invoice[] {
  const store = getStore();
  return companyId ? store.invoices.filter((i) => i.companyId === companyId) : store.invoices;
}

export function createInvoice(invoice: Invoice): Invoice {
  const store = getStore();
  store.invoices.unshift(invoice);
  saveStore(store);
  return invoice;
}

export function listFeeLedger(companyId?: ID): FeeLedgerEntry[] {
  const store = getStore();
  return companyId ? store.feeLedger.filter((f) => f.companyId === companyId) : store.feeLedger;
}

export function addFeeLedgerEntry(entry: FeeLedgerEntry): FeeLedgerEntry {
  const store = getStore();
  store.feeLedger.unshift(entry);
  saveStore(store);
  return entry;
}

export function getAnalytics(): AnalyticsPoint[] {
  return getStore().analytics;
}

export function updateLatestAnalytics(delta: Partial<AnalyticsPoint>): AnalyticsPoint {
  const store = getStore();
  const list = store.analytics;
  if (list.length === 0) {
    const today = new Date();
    const point: AnalyticsPoint = {
      date: today.toISOString().slice(0, 10),
      label: new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(today),
      revenueUsd: delta.revenueUsd ?? 0,
      adSpendUsd: delta.adSpendUsd ?? 0,
      platformFeeUsd: delta.platformFeeUsd ?? 0,
      netProfitUsd: delta.netProfitUsd ?? 0,
      tasksCompleted: delta.tasksCompleted ?? 0,
      creditsUsed: delta.creditsUsed ?? 0,
      approvalsCount: delta.approvalsCount ?? 0,
      visitors: delta.visitors ?? 0,
      conversions: delta.conversions ?? 0,
    };
    list.push(point);
    saveStore(store);
    return point;
  }

  const latest = list[list.length - 1];
  latest.revenueUsd += delta.revenueUsd ?? 0;
  latest.adSpendUsd += delta.adSpendUsd ?? 0;
  latest.platformFeeUsd = Number((latest.platformFeeUsd + (delta.platformFeeUsd ?? 0)).toFixed(2));
  latest.netProfitUsd = Number((latest.netProfitUsd + (delta.netProfitUsd ?? 0)).toFixed(2));
  latest.tasksCompleted += delta.tasksCompleted ?? 0;
  latest.creditsUsed += delta.creditsUsed ?? 0;
  latest.approvalsCount += delta.approvalsCount ?? 0;
  latest.visitors += delta.visitors ?? 0;
  latest.conversions += delta.conversions ?? 0;

  saveStore(store);
  return latest;
}

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------

export function getSettings(companyId: ID): AppSettings | undefined {
  const store = getStore();
  return store.settings[companyId] ?? Object.values(store.settings)[0];
}

export function updateSettings(companyId: ID, patch: Partial<AppSettings>): AppSettings {
  const store = getStore();
  const existing = store.settings[companyId] ?? {
    companyId,
    companyName: getCompany(companyId)?.name ?? "Untitled Company",
    tagline: getCompany(companyId)?.tagline ?? "",
    supportEmail: "hello@polsia.app",
    timezone: "UTC",
    currency: "USD" as const,
    defaultChannel: "web" as const,
    theme: "light" as const,
    guardrails: {
      level: "balanced" as const,
      maxAutoSpendUsd: 50,
      maxAutoCreditsPerTask: 4,
      requireApprovalForDeploys: true,
      requireApprovalForEmails: true,
      requireApprovalForAds: true,
      requireApprovalForDbWrites: true,
    },
    channels: [],
    notifications: {
      approvalRequired: true,
      nightshiftSummary: true,
      taskFailures: true,
      weeklyRevenueReport: true,
      lowCreditsThreshold: 20,
      emailDigest: "daily" as const,
    },
    updatedAt: new Date().toISOString(),
  };

  const merged: AppSettings = {
    ...existing,
    ...patch,
    companyId,
    guardrails: patch.guardrails ? { ...existing.guardrails, ...patch.guardrails } : existing.guardrails,
    notifications: patch.notifications
      ? { ...existing.notifications, ...patch.notifications }
      : existing.notifications,
    channels: patch.channels ?? existing.channels,
    updatedAt: new Date().toISOString(),
  };

  store.settings[companyId] = merged;
  saveStore(store);
  return merged;
}
