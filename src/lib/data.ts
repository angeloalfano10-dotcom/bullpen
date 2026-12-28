// Saved data when hosted on Netlify (Blobs) or locally (.data/), with account-level billing/quota/email-cap/suppression/locks.
import { AsyncLocalStorage } from "node:async_hooks";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { getStore } from "@netlify/blobs";
import { merge } from "./merge";
import { day } from "./money";
import {
  emptyAccount,
  emptyState,
  pruneTasks,
  upgrade,
  type AccountRecord,
  type Mode,
  type State,
  type WorkspaceSummary,
} from "./state";

export const WS_COOKIE = "bp-ws";

export const hosted = (): boolean =>
  Boolean(
    process.env.NETLIFY_BLOBS_CONTEXT ||
      (globalThis as { netlifyBlobsContext?: string }).netlifyBlobsContext ||
      process.env.AWS_LAMBDA_FUNCTION_NAME
  );

export function cleanWsId(raw?: string | null): string {
  const cleaned = (raw ?? "").trim().toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 32);
  return cleaned || "default";
}

export function encodeOwner(userId: string, wsId = "default"): string {
  const ws = cleanWsId(wsId);
  return ws === "default" ? userId : `${userId}::${ws}`;
}

export function decodeOwner(raw: string): { userId: string; wsId: string } {
  const idx = raw.indexOf("::");
  if (idx === -1) return { userId: raw, wsId: "default" };
  return { userId: raw.slice(0, idx), wsId: cleanWsId(raw.slice(idx + 2)) };
}

export function getActiveWorkspaceId(
  req: Request | { cookies?: { get: (name: string) => { value?: string } | undefined }; headers: Headers }
): string {
  if ("cookies" in req && req.cookies && typeof req.cookies.get === "function") {
    const val = req.cookies.get(WS_COOKIE)?.value;
    if (val) return cleanWsId(val);
  }
  const cookieHeader = req.headers.get("cookie") ?? "";
  for (const part of cookieHeader.split(";")) {
    const eq = part.indexOf("=");
    if (eq === -1) continue;
    if (part.slice(0, eq).trim() === WS_COOKIE) {
      return cleanWsId(decodeURIComponent(part.slice(eq + 1).trim()));
    }
  }
  return "default";
}

interface RequestData {
  userId: string;
  wsId: string;
  data: State;
  /** The data as last read or written, to work out what this request changed. */
  base: string;
  etag?: string;
  dirty: boolean;
  account: AccountRecord;
  accountBase: string;
  accountEtag?: string;
  accountDirty: boolean;
  origin: string;
  /** Jobs that must only start once the changes are saved. */
  after: (() => Promise<void>)[];
  /** Promise mutex so concurrent save/refresh calls on the same request never race. */
  lock: Promise<void>;
  /** Owner/admin unlimited testing access for this request. */
  unlimited?: boolean;
}

const globals = globalThis as { __requestData?: AsyncLocalStorage<RequestData>; __state?: State; __leases?: Map<string, number> };
export const requestData = (globals.__requestData ??= new AsyncLocalStorage<RequestData>());

export const currentUserId = (): string => requestData.getStore()?.userId ?? "local";
export const currentWorkspaceId = (): string => requestData.getStore()?.wsId ?? "default";
export const currentOwnerKey = (): string => {
  const ctx = requestData.getStore();
  return ctx ? encodeOwner(ctx.userId, ctx.wsId) : "local";
};

const keyOf = (userId: string, wsId: string) => (wsId === "default" ? `user/${userId}` : `user/${userId}__${wsId}`);
const accountKeyOf = (userId: string) => `account/${userId}`;
const autopilotKeyOf = (userId: string, wsId: string) => `autopilot/${userId}__${cleanWsId(wsId)}`;
const localDir = () => path.join(process.cwd(), ".data");
const localFileOf = (wsId: string) => path.join(localDir(), wsId === "default" ? "bullpen.json" : `bullpen.${wsId}.json`);
const localAccountFile = () => path.join(localDir(), "bullpen.account.json");
const localLegacyWorkspacesFile = () => path.join(localDir(), "bullpen.workspaces.json");
const localAutopilotFile = () => path.join(localDir(), "autopilot.json");
const localPointersFile = () => path.join(localDir(), "bullpen.pointers.json");
const localFunnelFile = () => path.join(localDir(), "bullpen.funnel.json");
const localGlobalSuppressedFile = () => path.join(localDir(), "suppressed-global.json");

// Passing a signal stops Next.js de-duplicating (and copying) these requests. A copied
// response body cannot be discarded on its own, which leaves the storage library waiting forever.
const uncached: typeof fetch = (url, init) =>
  fetch(url, { ...init, cache: "no-store", signal: AbortSignal.timeout(20_000) });
export const blobs = () => getStore({ name: "bullpen", consistency: "strong", fetch: uncached });

function serialized<T>(ctx: RequestData, work: () => Promise<T>): Promise<T> {
  const next = ctx.lock.then(work, work);
  ctx.lock = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

function readLocal(wsId: string): State | null {
  const file = localFileOf(wsId);
  if (!fs.existsSync(file)) return null;
  try {
    return upgrade(JSON.parse(fs.readFileSync(file, "utf8")) as State);
  } catch {
    fs.copyFileSync(file, `${file}.damaged-${Date.now()}`);
    return null;
  }
}

function writeLocalAtomic(file: string, content: string): void {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.${Math.random().toString(36).slice(2, 8)}.tmp`;
  fs.writeFileSync(tmp, content);
  fs.renameSync(tmp, file);
}

function writeLocal(wsId: string, data: State): void {
  writeLocalAtomic(localFileOf(wsId), JSON.stringify(data, null, 2));
  if (wsId === "default") globals.__state = data;
}

function normalizeAccount(raw: Partial<AccountRecord> | null | undefined): AccountRecord {
  const base = emptyAccount();
  if (!raw) return base;
  return {
    billing: { ...base.billing, ...(raw.billing ?? {}) },
    usage: { month: raw.usage?.month ?? "", count: typeof raw.usage?.count === "number" ? Math.max(0, raw.usage.count) : 0 },
    dailyEmail: {
      day: raw.dailyEmail?.day ?? "",
      count: typeof raw.dailyEmail?.count === "number" ? Math.max(0, raw.dailyEmail.count) : 0,
    },
    workspaces: Array.isArray(raw.workspaces)
      ? raw.workspaces.map((w) => ({ id: cleanWsId(w.id), name: w.name || "Untitled business", mode: w.mode === "start" ? "start" : "scale" }))
      : [],
    suppressedEmails: Array.isArray(raw.suppressedEmails)
      ? [...new Set(raw.suppressedEmails.map((e) => String(e).trim().toLowerCase()).filter(Boolean))].slice(-2000)
      : [],
  };
}

async function readAccountRaw(userId: string): Promise<{ data: AccountRecord; etag?: string } | null> {
  if (!hosted()) {
    const file = localAccountFile();
    if (!fs.existsSync(file)) return null;
    try {
      return { data: normalizeAccount(JSON.parse(fs.readFileSync(file, "utf8")) as AccountRecord) };
    } catch {
      return null;
    }
  }
  try {
    const entry = await blobs().getWithMetadata(accountKeyOf(userId), { type: "json" });
    return entry ? { data: normalizeAccount(entry.data as AccountRecord), etag: entry.etag } : null;
  } catch {
    return null;
  }
}

async function readLegacyWorkspaces(userId: string): Promise<{ id: string; name: string; mode: Mode }[]> {
  if (!hosted()) {
    const file = localLegacyWorkspacesFile();
    if (!fs.existsSync(file)) return [];
    try {
      const parsed = JSON.parse(fs.readFileSync(file, "utf8")) as { id: string; name: string; mode: Mode }[];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  try {
    const parsed = (await blobs().get(`workspaces/${userId}`, { type: "json" })) as { id: string; name: string; mode: Mode }[] | null;
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function read(userId: string, wsId: string) {
  if (!hosted()) {
    const data = readLocal(wsId);
    return data ? { data, etag: undefined } : null;
  }
  const entry = await blobs().getWithMetadata(keyOf(userId, wsId), { type: "json" });
  return entry ? { data: upgrade(entry.data as State), etag: entry.etag } : null;
}

function mergeAccount(base: AccountRecord, mine: AccountRecord, theirs: AccountRecord): AccountRecord {
  const merged = merge(base, mine, theirs) as AccountRecord;
  const suppressed = [...new Set([...(theirs.suppressedEmails ?? []), ...(mine.suppressedEmails ?? [])])].slice(-2000);
  const wsMap = new Map<string, { id: string; name: string; mode: Mode }>();
  for (const w of theirs.workspaces ?? []) wsMap.set(cleanWsId(w.id), w);
  for (const w of mine.workspaces ?? []) wsMap.set(cleanWsId(w.id), w);
  const mineIds = new Set((mine.workspaces ?? []).map((w) => cleanWsId(w.id)));
  for (const b of base.workspaces ?? []) {
    const id = cleanWsId(b.id);
    if (!mineIds.has(id)) wsMap.delete(id);
  }
  // Safe dailyEmail counter merge across day rollovers.
  const bDay = base.dailyEmail?.day ?? "";
  const bCnt = base.dailyEmail?.count ?? 0;
  const mDay = mine.dailyEmail?.day ?? "";
  const mCnt = mine.dailyEmail?.count ?? 0;
  const tDay = theirs.dailyEmail?.day ?? "";
  const tCnt = theirs.dailyEmail?.count ?? 0;
  let dailyEmail: { day: string; count: number };
  if (mDay !== tDay) {
    dailyEmail = mDay > tDay ? { day: mDay, count: mCnt } : { day: tDay, count: tCnt };
  } else {
    dailyEmail = { day: mDay, count: bDay === mDay ? Math.max(0, tCnt + (mCnt - bCnt)) : mCnt + tCnt };
  }

  return normalizeAccount({
    billing: merged.billing,
    usage: merged.usage,
    dailyEmail,
    workspaces: [...wsMap.values()].slice(0, 20),
    suppressedEmails: suppressed,
  });
}

async function saveAccountInternal(ctx: RequestData): Promise<void> {
  if (!ctx.accountDirty) return;
  if (!hosted()) {
    const latest = await readAccountRaw(ctx.userId);
    if (latest) {
      const latestJson = JSON.stringify(latest.data);
      if (latestJson !== ctx.accountBase) {
        ctx.account = mergeAccount(JSON.parse(ctx.accountBase) as AccountRecord, ctx.account, latest.data);
      }
    }
    writeLocalAtomic(localAccountFile(), JSON.stringify(ctx.account, null, 2));
    ctx.accountBase = JSON.stringify(ctx.account);
    ctx.accountDirty = false;
    return;
  }

  for (let attempt = 0; ctx.accountDirty && attempt < 6; attempt++) {
    const sent = JSON.stringify(ctx.account);
    const result = await blobs().set(
      accountKeyOf(ctx.userId),
      sent,
      ctx.accountEtag ? { onlyIfMatch: ctx.accountEtag } : { onlyIfNew: true }
    );
    if (result.modified) {
      ctx.accountBase = sent;
      ctx.accountEtag = result.etag;
      ctx.accountDirty = false;
      return;
    }
    const latest = await readAccountRaw(ctx.userId);
    if (!latest) {
      ctx.accountEtag = undefined;
      continue;
    }
    ctx.account = mergeAccount(JSON.parse(ctx.accountBase) as AccountRecord, ctx.account, latest.data);
    ctx.accountBase = JSON.stringify(latest.data);
    ctx.accountEtag = latest.etag;
  }
  if (ctx.accountDirty) throw new Error("Could not save account settings. Please try again.");
}

async function load(userId: string, wsId: string, origin: string): Promise<RequestData> {
  const [found, accFound] = await Promise.all([read(userId, wsId), readAccountRaw(userId)]);
  const data = found?.data ?? emptyState();

  let account: AccountRecord;
  let accountDirty = false;
  if (accFound) {
    account = accFound.data;
  } else {
    const defaultData = wsId === "default" ? data : (await read(userId, "default"))?.data ?? data;
    const legacyWs = await readLegacyWorkspaces(userId);
    account = normalizeAccount({
      billing: defaultData.billing,
      usage: defaultData.usage,
      workspaces: legacyWs,
      suppressedEmails: [],
    });
    accountDirty = Boolean(defaultData.billing.pro || defaultData.billing.customerId || defaultData.usage.count > 0 || legacyWs.length);
  }

  data.billing = { ...account.billing };
  data.usage = { ...account.usage };

  return {
    userId,
    wsId,
    data,
    base: JSON.stringify(data),
    etag: found?.etag,
    dirty: false,
    account,
    accountBase: JSON.stringify(account),
    accountEtag: accFound?.etag,
    accountDirty,
    origin,
    after: [],
    lock: Promise.resolve(),
  };
}

/** Returns the authoritative account record inside the current request. */
export function getAccount(): AccountRecord {
  const ctx = requestData.getStore();
  if (ctx) return ctx.account;
  return emptyAccount();
}

export function saveAccount(): void {
  const ctx = requestData.getStore();
  if (!ctx) return;
  ctx.accountDirty = true;
  ctx.data.billing = { ...ctx.account.billing };
  ctx.data.usage = { ...ctx.account.usage };
}

export function setRequestUnlimited(unlimited: boolean): void {
  const ctx = requestData.getStore();
  if (!ctx) return;
  ctx.unlimited = unlimited;
  if (unlimited && !ctx.account.unlimited) {
    ctx.account.unlimited = true;
    ctx.accountDirty = true;
  }
}

export function isUnlimitedRequest(): boolean {
  const ctx = requestData.getStore();
  return Boolean(ctx?.unlimited || ctx?.account?.unlimited);
}

/** Account-level daily email cap across all workspaces (5/day Free, 50/day Pro, 500/day Unlimited). */
export function dailyEmailLimit(): number {
  if (isUnlimitedRequest()) return 500;
  return getAccount().billing.pro ? 50 : 5;
}

export function dailyEmailSent(): number {
  const rec = getAccount().dailyEmail;
  return rec && rec.day === day() ? rec.count : 0;
}

/** Checks and increments account-level daily outbound email count. Returns false if cap reached. */
export function checkAndIncrementDailyEmail(limitOverride?: number): boolean {
  const acc = getAccount();
  const today = day();
  const cap = Math.max(1, limitOverride ?? dailyEmailLimit());
  const current = acc.dailyEmail?.day === today ? acc.dailyEmail.count : 0;
  if (current >= cap) return false;
  acc.dailyEmail = { day: today, count: current + 1 };
  saveAccount();
  return true;
}

async function saveInternal(ctx: RequestData): Promise<void> {
  await saveAccountInternal(ctx);
  if (!ctx.dirty) return;
  ctx.data.billing = { ...ctx.account.billing };
  ctx.data.usage = { ...ctx.account.usage };

  if (!hosted()) {
    const latest = readLocal(ctx.wsId);
    if (latest) {
      const latestJson = JSON.stringify(latest);
      if (latestJson !== ctx.base) {
        ctx.data = upgrade(merge(JSON.parse(ctx.base), ctx.data, latest) as State);
      }
    }
    // Truncate only AFTER 3-way merge so concurrent additions aren't clipped prematurely.
    ctx.data.tasks = pruneTasks(ctx.data.tasks);
    ctx.data.outbox = (ctx.data.outbox ?? []).slice(0, 100);
    ctx.data.pastPlans = (ctx.data.pastPlans ?? []).slice(0, 5);
    ctx.data.billing = { ...ctx.account.billing };
    ctx.data.usage = { ...ctx.account.usage };
    writeLocal(ctx.wsId, ctx.data);
    ctx.base = JSON.stringify(ctx.data);
    ctx.dirty = false;
    return;
  }

  for (let attempt = 0; ctx.dirty && attempt < 6; attempt++) {
    const toWrite: State = {
      ...ctx.data,
      tasks: pruneTasks(ctx.data.tasks),
      outbox: (ctx.data.outbox ?? []).slice(0, 100),
      pastPlans: (ctx.data.pastPlans ?? []).slice(0, 5),
      billing: { ...ctx.account.billing },
      usage: { ...ctx.account.usage },
    };
    const sent = JSON.stringify(toWrite);
    const result = await blobs().set(keyOf(ctx.userId, ctx.wsId), sent, ctx.etag ? { onlyIfMatch: ctx.etag } : { onlyIfNew: true });
    if (result.modified) {
      ctx.data = toWrite;
      ctx.base = sent;
      ctx.etag = result.etag;
      ctx.dirty = false;
      return;
    }
    const latest = await read(ctx.userId, ctx.wsId);
    if (!latest) {
      ctx.etag = undefined;
      continue;
    }
    ctx.data = upgrade(merge(JSON.parse(ctx.base), ctx.data, latest.data) as State);
    ctx.data.billing = { ...ctx.account.billing };
    ctx.data.usage = { ...ctx.account.usage };
    ctx.base = JSON.stringify(latest.data);
    ctx.etag = latest.etag;
  }
  if (ctx.dirty) throw new Error("Could not save your changes. Please try again.");
}

/** Save now, then start anything waiting on the save. */
export async function commit(): Promise<void> {
  const ctx = requestData.getStore();
  if (!ctx) return;
  await serialized(ctx, () => saveInternal(ctx));
  const jobs = ctx.after.splice(0);
  for (const job of jobs) await job();
  if (ctx.dirty || ctx.accountDirty) await serialized(ctx, () => saveInternal(ctx));
}

/** Pick up changes made elsewhere while waiting on something slow. */
export async function refresh(): Promise<void> {
  const ctx = requestData.getStore();
  if (!ctx) return;
  await serialized(ctx, async () => {
    if (!ctx.accountDirty) {
      const accLatest = await readAccountRaw(ctx.userId);
      if (accLatest) {
        ctx.account = accLatest.data;
        ctx.accountBase = JSON.stringify(accLatest.data);
        ctx.accountEtag = accLatest.etag;
      }
    }
    if (ctx.dirty) return;
    const latest = await read(ctx.userId, ctx.wsId);
    if (!latest) return;
    latest.data.billing = { ...ctx.account.billing };
    latest.data.usage = { ...ctx.account.usage };
    ctx.data = latest.data;
    ctx.base = JSON.stringify(latest.data);
    ctx.etag = latest.etag;
  });
}

export async function runWithData<T>(userIdRaw: string, origin: string, work: () => Promise<T>, wsIdOverride?: string): Promise<T> {
  const parsed = decodeOwner(userIdRaw);
  const userId = parsed.userId;
  const wsId = cleanWsId(wsIdOverride ?? parsed.wsId);
  const ctx = await load(userId, wsId, origin);
  return requestData.run(ctx, async () => {
    const result = await work();
    await commit();
    return result;
  });
}

/** Mutates an account record outside a workspace request (e.g. Stripe / Resend webhooks). */
export async function updateAccountById(userId: string, mutate: (acc: AccountRecord) => void): Promise<void> {
  if (!hosted()) {
    const found = await readAccountRaw(userId);
    const acc = found?.data ?? emptyAccount();
    mutate(acc);
    writeLocalAtomic(localAccountFile(), JSON.stringify(normalizeAccount(acc), null, 2));
    return;
  }
  for (let attempt = 0; attempt < 6; attempt++) {
    const found = await readAccountRaw(userId);
    const acc = found?.data ?? emptyAccount();
    mutate(acc);
    const clean = normalizeAccount(acc);
    const res = await blobs().set(
      accountKeyOf(userId),
      JSON.stringify(clean),
      found?.etag ? { onlyIfMatch: found.etag } : { onlyIfNew: true }
    );
    if (res.modified) return;
  }
}

// --- Email Suppression Helpers (Account + Global Cross-Tenant) ---
const emailHash = (email: string) => crypto.createHash("sha256").update(email.trim().toLowerCase()).digest("hex");

export function isEmailSuppressed(email: string): boolean {
  const clean = email.trim().toLowerCase();
  if (!clean) return false;
  const ctx = requestData.getStore();
  if (ctx) return ctx.account.suppressedEmails.includes(clean);
  return false;
}

export async function isGloballySuppressed(email: string): Promise<boolean> {
  const clean = email.trim().toLowerCase();
  if (!clean) return false;
  const h = emailHash(clean);
  if (!hosted()) {
    const file = localGlobalSuppressedFile();
    if (!fs.existsSync(file)) return false;
    try {
      const list = JSON.parse(fs.readFileSync(file, "utf8")) as string[];
      return Array.isArray(list) && list.includes(h);
    } catch {
      return false;
    }
  }
  try {
    return Boolean(await blobs().get(`suppressed-global/${h}`, { type: "text" }));
  } catch {
    return false;
  }
}

export async function suppressEmailGlobal(email: string, reason = "suppressed"): Promise<void> {
  const clean = email.trim().toLowerCase();
  if (!clean) return;
  const h = emailHash(clean);
  if (!hosted()) {
    const file = localGlobalSuppressedFile();
    let list: string[] = [];
    if (fs.existsSync(file)) {
      try {
        list = JSON.parse(fs.readFileSync(file, "utf8")) as string[];
      } catch {}
    }
    if (!list.includes(h)) {
      list.push(h);
      writeLocalAtomic(file, JSON.stringify(list.slice(-10000)));
    }
    return;
  }
  try {
    await blobs().set(`suppressed-global/${h}`, JSON.stringify({ at: new Date().toISOString(), reason }));
  } catch {}
}

export async function suppressEmail(userId: string, email: string): Promise<void> {
  const clean = email.trim().toLowerCase();
  if (!clean) return;
  const ctx = requestData.getStore();
  if (ctx && ctx.userId === userId) {
    if (!ctx.account.suppressedEmails.includes(clean)) {
      ctx.account.suppressedEmails = [...ctx.account.suppressedEmails, clean].slice(-2000);
      saveAccount();
    }
    return;
  }
  await updateAccountById(userId, (acc) => {
    if (!acc.suppressedEmails.includes(clean)) {
      acc.suppressedEmails = [...acc.suppressedEmails, clean].slice(-2000);
    }
  });
}

// --- Nightshift Lease Lock (prevents duplicate overlapping Nightshifts) ---
const memLeases = (globals.__leases ??= new Map<string, number>());

export async function acquireNightshiftLease(ownerKey: string, ttlMs = 15 * 60_000): Promise<boolean> {
  const now = Date.now();
  const safeKey = ownerKey.replace(/[^a-z0-9_:-]/gi, "_");
  const key = `lock/nightshift/${safeKey}`;
  if (!hosted()) {
    const exp = memLeases.get(key) ?? 0;
    if (exp > now) return false;
    memLeases.set(key, now + ttlMs);
    return true;
  }
  try {
    const expStr = String(now + ttlMs);
    const created = await blobs().set(key, expStr, { onlyIfNew: true });
    if (created.modified) return true;
    const existing = await blobs().getWithMetadata(key, { type: "text" });
    if (!existing) {
      const retry = await blobs().set(key, expStr, { onlyIfNew: true });
      return retry.modified;
    }
    const existingExp = Number.parseInt(existing.data, 10) || 0;
    if (existingExp > now) return false;
    const took = await blobs().set(key, expStr, { onlyIfMatch: existing.etag });
    return took.modified;
  } catch {
    return true;
  }
}

export async function releaseNightshiftLease(ownerKey: string): Promise<void> {
  const safeKey = ownerKey.replace(/[^a-z0-9_:-]/gi, "_");
  const key = `lock/nightshift/${safeKey}`;
  if (!hosted()) {
    memLeases.delete(key);
    return;
  }
  try {
    await blobs().delete(key);
  } catch {}
}

/** Maps a Stripe customer ID -> userId for fast webhook lookup. */
export async function linkStripeCustomer(customerId: string, userId: string): Promise<void> {
  if (!customerId || !userId || !hosted()) return;
  try {
    await blobs().set(`stripe-customer/${customerId}`, userId);
  } catch {}
}

export async function userIdForStripeCustomer(customerId: string): Promise<string | null> {
  if (!customerId) return null;
  if (!hosted()) return "local";
  try {
    return await blobs().get(`stripe-customer/${customerId}`, { type: "text" });
  } catch {
    return null;
  }
}

/** Maps a Resend provider message ID -> ownerKey for bounce/complaint webhook lookup. */
export async function linkProviderEmail(providerId: string, ownerKey: string): Promise<void> {
  if (!providerId || !ownerKey || !hosted()) return;
  try {
    await blobs().set(`resend-email/${providerId}`, ownerKey);
  } catch {}
}

export async function ownerForProviderEmail(providerId: string): Promise<string | null> {
  if (!providerId) return null;
  if (!hosted()) return "local";
  try {
    return await blobs().get(`resend-email/${providerId}`, { type: "text" });
  } catch {
    return null;
  }
}

// --- Multi-Business Workspaces & Cleanup ---
export async function purgeWorkspaceAnalytics(userId: string, wsId: string): Promise<void> {
  const id = cleanWsId(wsId);
  const fKey = id === "default" ? `funnel/${userId}` : `funnel/${userId}__${id}`;
  if (!hosted()) {
    const file = localFunnelFile();
    if (fs.existsSync(file)) {
      try {
        const all = JSON.parse(fs.readFileSync(file, "utf8")) as Record<string, unknown>;
        if (fKey in all) {
          delete all[fKey];
          writeLocalAtomic(file, JSON.stringify(all, null, 2));
        }
      } catch {}
    }
    return;
  }
  const vPrefix = id === "default" ? `visits/${userId}/` : `visits/${userId}__${id}/`;
  try {
    await blobs().delete(fKey).catch(() => {});
    const listed = await blobs().list({ prefix: vPrefix });
    await Promise.all(listed.blobs.map((b) => blobs().delete(b.key).catch(() => {})));
  } catch {}
}

async function releaseWorkspacePointers(userId: string, wsId: string): Promise<void> {
  const found = await read(userId, wsId);
  const st = found?.data;
  const owner = encodeOwner(userId, wsId);
  const keys: string[] = [];
  if (st?.page?.slug) keys.push(`slug/${st.page.slug}`);
  if (st?.page?.customDomain) keys.push(`domain/${st.page.customDomain.trim().toLowerCase()}`);
  for (const q of st?.quotes ?? []) keys.push(`quote/${q.id}`);

  if (keys.length) {
    if (!hosted()) {
      const file = localPointersFile();
      if (fs.existsSync(file)) {
        try {
          const map = JSON.parse(fs.readFileSync(file, "utf8")) as Record<string, string>;
          let changed = false;
          for (const k of keys) {
            if (map[k] === owner || map[k] === userId || k.startsWith("domain/")) {
              delete map[k];
              changed = true;
            }
          }
          if (changed) writeLocalAtomic(file, JSON.stringify(map, null, 2));
        } catch {}
      }
    } else {
      await Promise.all(
        keys.map(async (k) => {
          try {
            const existing = await blobs().get(k, { type: "text" });
            if (existing === owner || existing === userId || (k.startsWith("domain/") && existing?.includes(owner))) {
              await blobs().delete(k);
            }
          } catch {}
        })
      );
    }
  }
  await purgeWorkspaceAnalytics(userId, wsId);
}

export async function listWorkspaces(userId: string, activeWsId = "default"): Promise<WorkspaceSummary[]> {
  const active = cleanWsId(activeWsId);
  const ctx = requestData.getStore();
  const stored = ctx && ctx.userId === userId ? ctx.account.workspaces : (await readAccountRaw(userId))?.data.workspaces ?? [];
  const map = new Map<string, { id: string; name: string; mode: Mode }>();
  for (const w of stored) {
    map.set(cleanWsId(w.id), { id: cleanWsId(w.id), name: w.name || "Untitled business", mode: w.mode === "start" ? "start" : "scale" });
  }
  if (!map.has("default")) {
    const defName = ctx && ctx.wsId === "default" ? ctx.data.business?.name || "Main business" : "Main business";
    const defMode: Mode = ctx && ctx.wsId === "default" ? ctx.data.mode : "scale";
    map.set("default", { id: "default", name: defName, mode: defMode });
  }
  if (!map.has(active)) {
    map.set(active, { id: active, name: ctx?.data.business?.name || "New business", mode: ctx?.data.mode ?? "start" });
  }
  if (ctx && ctx.wsId === active && ctx.data.business?.name) {
    map.set(active, { id: active, name: ctx.data.business.name, mode: ctx.data.mode });
  }
  return [...map.values()].map((w) => ({ ...w, active: w.id === active }));
}

export async function registerWorkspace(userId: string, wsId: string, name: string, mode: Mode): Promise<void> {
  const id = cleanWsId(wsId);
  const record = { id, name: name.trim().slice(0, 80) || "Untitled business", mode: (mode === "start" ? "start" : "scale") as Mode };
  const ctx = requestData.getStore();
  if (ctx && ctx.userId === userId) {
    const next = ctx.account.workspaces.filter((w) => cleanWsId(w.id) !== id);
    if (id === "default") next.unshift(record);
    else next.push(record);
    ctx.account.workspaces = next.slice(0, 20);
    saveAccount();
    return;
  }
  await updateAccountById(userId, (acc) => {
    const next = acc.workspaces.filter((w) => cleanWsId(w.id) !== id);
    if (id === "default") next.unshift(record);
    else next.push(record);
    acc.workspaces = next.slice(0, 20);
  });
}

export async function removeWorkspace(userId: string, wsId: string): Promise<void> {
  const id = cleanWsId(wsId);
  if (id === "default") return;
  await releaseWorkspacePointers(userId, id);
  await registerAutopilotTarget(userId, id, false);

  const ctx = requestData.getStore();
  if (ctx && ctx.userId === userId) {
    ctx.account.workspaces = ctx.account.workspaces.filter((w) => cleanWsId(w.id) !== id);
    saveAccount();
  } else {
    await updateAccountById(userId, (acc) => {
      acc.workspaces = acc.workspaces.filter((w) => cleanWsId(w.id) !== id);
    });
  }

  if (!hosted()) {
    const file = localFileOf(id);
    if (fs.existsSync(file)) fs.unlinkSync(file);
    return;
  }
  try {
    await blobs().delete(keyOf(userId, id));
  } catch {}
}

/** Full self-serve deletion of all workspaces, pointers, analytics, Stripe mapping, autopilot entries, and account record. */
export async function deleteAccountData(userId: string): Promise<void> {
  const accFound = await readAccountRaw(userId);
  const customerId = accFound?.data.billing.customerId || getAccount().billing.customerId;
  const all = await listWorkspaces(userId, "default");
  const wsIds = [...new Set(["default", ...all.map((w) => cleanWsId(w.id))])];
  for (const id of wsIds) {
    await releaseWorkspacePointers(userId, id);
    await registerAutopilotTarget(userId, id, false);
    if (!hosted()) {
      const f = localFileOf(id);
      if (fs.existsSync(f)) fs.unlinkSync(f);
    } else {
      await blobs().delete(keyOf(userId, id)).catch(() => {});
    }
  }
  if (!hosted()) {
    for (const f of [localAccountFile(), localLegacyWorkspacesFile()]) {
      if (fs.existsSync(f)) fs.unlinkSync(f);
    }
    globals.__state = emptyState();
  } else {
    const cleanup: Promise<unknown>[] = [
      blobs().delete(accountKeyOf(userId)).catch(() => {}),
      blobs().delete(`workspaces/${userId}`).catch(() => {}),
    ];
    if (customerId) cleanup.push(blobs().delete(`stripe-customer/${customerId}`).catch(() => {}));
    await Promise.all(cleanup);
  }
  const ctx = requestData.getStore();
  if (ctx && ctx.userId === userId) {
    ctx.data = emptyState();
    ctx.account = emptyAccount();
    ctx.dirty = false;
    ctx.accountDirty = false;
  }
}

// --- Per-Workspace Nightshift Autopilot Registry (no single-blob contention) ---
export interface AutopilotTarget {
  userId: string;
  wsId: string;
  lastRunAt?: string;
}

export async function listAutopilotTargets(): Promise<AutopilotTarget[]> {
  if (!hosted()) {
    const file = localAutopilotFile();
    if (!fs.existsSync(file)) return [];
    try {
      const raw = JSON.parse(fs.readFileSync(file, "utf8")) as AutopilotTarget[] | Record<string, AutopilotTarget>;
      if (Array.isArray(raw)) return raw;
      return raw && typeof raw === "object" ? Object.values(raw) : [];
    } catch {
      return [];
    }
  }
  try {
    const listed = await blobs().list({ prefix: "autopilot/" });
    const keys = listed.blobs.map((b) => b.key).filter((k) => k !== "autopilot/index");
    const results = await Promise.all(
      keys.map(async (k) => {
        try {
          return (await blobs().get(k, { type: "json" })) as AutopilotTarget | null;
        } catch {
          return null;
        }
      })
    );
    return results.filter((t): t is AutopilotTarget => Boolean(t?.userId));
  } catch {
    return [];
  }
}

export async function registerAutopilotTarget(userId: string, wsId: string, enabled: boolean, lastRunAt?: string): Promise<void> {
  const cleanId = cleanWsId(wsId);
  if (!hosted()) {
    const current = await listAutopilotTargets();
    const map: Record<string, AutopilotTarget> = {};
    for (const t of current) map[`${t.userId}__${cleanWsId(t.wsId)}`] = t;
    const key = `${userId}__${cleanId}`;
    if (enabled) map[key] = { userId, wsId: cleanId, lastRunAt: lastRunAt ?? map[key]?.lastRunAt };
    else delete map[key];
    writeLocalAtomic(localAutopilotFile(), JSON.stringify(map, null, 2));
    return;
  }
  const key = autopilotKeyOf(userId, cleanId);
  try {
    if (!enabled) {
      await blobs().delete(key).catch(() => {});
      return;
    }
    let prevRun = lastRunAt;
    if (!prevRun) {
      const existing = (await blobs().get(key, { type: "json" }).catch(() => null)) as AutopilotTarget | null;
      prevRun = existing?.lastRunAt;
    }
    await blobs().set(key, JSON.stringify({ userId, wsId: cleanId, lastRunAt: prevRun }));
  } catch (err) {
    console.warn("Could not update autopilot key:", err);
  }
}
