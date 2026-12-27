// Saved data when hosted on Netlify (Blobs) or locally (.data/), supporting multiple business workspaces per account.
import { AsyncLocalStorage } from "node:async_hooks";
import fs from "node:fs";
import path from "node:path";
import { getStore } from "@netlify/blobs";
import { merge } from "./merge";
import { emptyState, pruneTasks, upgrade, type Mode, type State, type WorkspaceSummary } from "./state";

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
  origin: string;
  /** Jobs that must only start once the changes are saved. */
  after: (() => Promise<void>)[];
  /** Promise mutex so concurrent save/refresh calls on the same request never race. */
  lock: Promise<void>;
}

const globals = globalThis as { __requestData?: AsyncLocalStorage<RequestData>; __state?: State };
export const requestData = (globals.__requestData ??= new AsyncLocalStorage<RequestData>());

export const currentWorkspaceId = (): string => requestData.getStore()?.wsId ?? "default";
export const currentOwnerKey = (): string => {
  const ctx = requestData.getStore();
  return ctx ? encodeOwner(ctx.userId, ctx.wsId) : "local";
};

const keyOf = (userId: string, wsId: string) => (wsId === "default" ? `user/${userId}` : `user/${userId}__${wsId}`);
const localDir = () => path.join(process.cwd(), ".data");
const localFileOf = (wsId: string) => path.join(localDir(), wsId === "default" ? "bullpen.json" : `bullpen.${wsId}.json`);
const localWorkspacesFile = () => path.join(localDir(), "bullpen.workspaces.json");
const localAutopilotFile = () => path.join(localDir(), "autopilot.json");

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

function writeLocal(wsId: string, data: State): void {
  const file = localFileOf(wsId);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.${Math.random().toString(36).slice(2, 8)}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
  fs.renameSync(tmp, file);
  if (wsId === "default") globals.__state = data;
}

async function read(userId: string, wsId: string) {
  if (!hosted()) {
    const data = readLocal(wsId);
    return data ? { data, etag: undefined } : null;
  }
  const entry = await blobs().getWithMetadata(keyOf(userId, wsId), { type: "json" });
  return entry ? { data: upgrade(entry.data as State), etag: entry.etag } : null;
}

async function load(userId: string, wsId: string, origin: string): Promise<RequestData> {
  const found = await read(userId, wsId);
  const data = found?.data ?? emptyState();
  return { userId, wsId, data, base: JSON.stringify(data), etag: found?.etag, dirty: false, origin, after: [], lock: Promise.resolve() };
}

async function saveInternal(ctx: RequestData): Promise<void> {
  if (!ctx.dirty) return;
  ctx.data.tasks = pruneTasks(ctx.data.tasks);
  ctx.data.outbox = (ctx.data.outbox ?? []).slice(0, 100);

  if (!hosted()) {
    const latest = readLocal(ctx.wsId);
    if (latest) {
      const latestJson = JSON.stringify(latest);
      if (latestJson !== ctx.base) {
        ctx.data = upgrade(merge(JSON.parse(ctx.base), ctx.data, latest) as State);
        ctx.data.tasks = pruneTasks(ctx.data.tasks);
        ctx.data.outbox = (ctx.data.outbox ?? []).slice(0, 100);
      }
    }
    writeLocal(ctx.wsId, ctx.data);
    ctx.base = JSON.stringify(ctx.data);
    ctx.dirty = false;
    return;
  }

  for (let attempt = 0; ctx.dirty && attempt < 6; attempt++) {
    const sent = JSON.stringify(ctx.data);
    const result = await blobs().set(keyOf(ctx.userId, ctx.wsId), sent, ctx.etag ? { onlyIfMatch: ctx.etag } : { onlyIfNew: true });
    if (result.modified) {
      ctx.base = sent;
      ctx.etag = result.etag;
      ctx.dirty = false;
      return;
    }
    // Someone else saved first: re-apply this request's changes on top of theirs.
    const latest = await read(ctx.userId, ctx.wsId);
    if (!latest) {
      ctx.etag = undefined;
      continue;
    }
    ctx.data = upgrade(merge(JSON.parse(ctx.base), ctx.data, latest.data) as State);
    ctx.data.tasks = pruneTasks(ctx.data.tasks);
    ctx.data.outbox = (ctx.data.outbox ?? []).slice(0, 100);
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
  if (ctx.dirty) await serialized(ctx, () => saveInternal(ctx));
}

/** Pick up changes made elsewhere while waiting on something slow. */
export async function refresh(): Promise<void> {
  const ctx = requestData.getStore();
  if (!ctx) return;
  await serialized(ctx, async () => {
    if (ctx.dirty) return;
    const latest = await read(ctx.userId, ctx.wsId);
    if (!latest) return;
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

// --- Multi-Business Workspaces ---
interface WorkspaceRecord {
  id: string;
  name: string;
  mode: Mode;
}

async function readWorkspaceIndex(userId: string): Promise<WorkspaceRecord[]> {
  if (!hosted()) {
    const file = localWorkspacesFile();
    if (!fs.existsSync(file)) return [];
    try {
      const parsed = JSON.parse(fs.readFileSync(file, "utf8")) as WorkspaceRecord[];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  try {
    const data = (await blobs().get(`workspaces/${userId}`, { type: "json" })) as WorkspaceRecord[] | null;
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

async function writeWorkspaceIndex(userId: string, list: WorkspaceRecord[]): Promise<void> {
  if (!hosted()) {
    const file = localWorkspacesFile();
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(list, null, 2));
    return;
  }
  try {
    await blobs().set(`workspaces/${userId}`, JSON.stringify(list));
  } catch (err) {
    console.warn("Could not write workspace index:", err);
  }
}

export async function listWorkspaces(userId: string, activeWsId = "default"): Promise<WorkspaceSummary[]> {
  const active = cleanWsId(activeWsId);
  const stored = await readWorkspaceIndex(userId);
  const map = new Map<string, WorkspaceRecord>();
  for (const w of stored) map.set(cleanWsId(w.id), { id: cleanWsId(w.id), name: w.name || "Untitled business", mode: w.mode === "start" ? "start" : "scale" });
  if (!map.has("default")) {
    const ctx = requestData.getStore();
    const defName = ctx && ctx.wsId === "default" ? ctx.data.business?.name || "Main business" : "Main business";
    const defMode: Mode = ctx && ctx.wsId === "default" ? ctx.data.mode : "scale";
    map.set("default", { id: "default", name: defName, mode: defMode });
  }
  if (!map.has(active)) {
    const ctx = requestData.getStore();
    map.set(active, { id: active, name: ctx?.data.business?.name || "New business", mode: ctx?.data.mode ?? "start" });
  }
  // Keep active workspace's name fresh from current in-memory state.
  const ctx = requestData.getStore();
  if (ctx && ctx.wsId === active && ctx.data.business?.name) {
    map.set(active, { id: active, name: ctx.data.business.name, mode: ctx.data.mode });
  }
  return [...map.values()].map((w) => ({ ...w, active: w.id === active }));
}

export async function registerWorkspace(userId: string, wsId: string, name: string, mode: Mode): Promise<void> {
  const id = cleanWsId(wsId);
  const list = await readWorkspaceIndex(userId);
  const next = list.filter((w) => cleanWsId(w.id) !== id);
  const record: WorkspaceRecord = { id, name: name.trim().slice(0, 80) || "Untitled business", mode: mode === "start" ? "start" : "scale" };
  if (id === "default") next.unshift(record);
  else next.push(record);
  await writeWorkspaceIndex(userId, next.slice(0, 20));
}

export async function removeWorkspace(userId: string, wsId: string): Promise<void> {
  const id = cleanWsId(wsId);
  if (id === "default") return;
  const list = (await readWorkspaceIndex(userId)).filter((w) => cleanWsId(w.id) !== id);
  await writeWorkspaceIndex(userId, list);
  await registerAutopilotTarget(userId, id, false);
  if (!hosted()) {
    const file = localFileOf(id);
    if (fs.existsSync(file)) fs.unlinkSync(file);
    return;
  }
  try {
    await blobs().delete(keyOf(userId, id));
  } catch {
    // Best-effort delete.
  }
}

// --- Nightshift Autopilot Index ---
export interface AutopilotTarget {
  userId: string;
  wsId: string;
}

export async function listAutopilotTargets(): Promise<AutopilotTarget[]> {
  if (!hosted()) {
    const file = localAutopilotFile();
    if (!fs.existsSync(file)) return [];
    try {
      const data = JSON.parse(fs.readFileSync(file, "utf8")) as AutopilotTarget[];
      return Array.isArray(data) ? data : [];
    } catch {
      return [];
    }
  }
  try {
    const data = (await blobs().get("autopilot/index", { type: "json" })) as AutopilotTarget[] | null;
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export async function registerAutopilotTarget(userId: string, wsId: string, enabled: boolean): Promise<void> {
  const cleanId = cleanWsId(wsId);
  if (!hosted()) {
    const current = await listAutopilotTargets();
    const filtered = current.filter((t) => !(t.userId === userId && cleanWsId(t.wsId) === cleanId));
    if (enabled) filtered.push({ userId, wsId: cleanId });
    const file = localAutopilotFile();
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(filtered, null, 2));
    return;
  }
  try {
    for (let attempt = 0; attempt < 5; attempt++) {
      const entry = await blobs().getWithMetadata("autopilot/index", { type: "json" });
      const current = Array.isArray(entry?.data) ? (entry.data as AutopilotTarget[]) : [];
      const filtered = current.filter((t) => !(t.userId === userId && cleanWsId(t.wsId) === cleanId));
      if (enabled) filtered.push({ userId, wsId: cleanId });
      const res = await blobs().set(
        "autopilot/index",
        JSON.stringify(filtered),
        entry?.etag ? { onlyIfMatch: entry.etag } : { onlyIfNew: true }
      );
      if (res.modified) return;
    }
  } catch (err) {
    console.warn("Could not update autopilot index:", err);
  }
}
