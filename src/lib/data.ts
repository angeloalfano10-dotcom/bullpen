// Saved data when hosted on Netlify, one record per account. Locally the app uses .data/ (see store.ts).
// Each request loads that person's data from Netlify Blobs, and writes it back if it changed.
import { AsyncLocalStorage } from "node:async_hooks";
import { getStore } from "@netlify/blobs";
import { merge } from "./merge";
import { emptyState, pruneTasks, upgrade, type State } from "./state";

export const hosted = (): boolean =>
  Boolean(
    process.env.NETLIFY_BLOBS_CONTEXT ||
      (globalThis as { netlifyBlobsContext?: string }).netlifyBlobsContext ||
      process.env.AWS_LAMBDA_FUNCTION_NAME
  );

interface RequestData {
  userId: string;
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

const globals = globalThis as { __requestData?: AsyncLocalStorage<RequestData> };
export const requestData = (globals.__requestData ??= new AsyncLocalStorage<RequestData>());

const keyOf = (userId: string) => `user/${userId}`;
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

async function read(userId: string) {
  const entry = await blobs().getWithMetadata(keyOf(userId), { type: "json" });
  return entry ? { data: upgrade(entry.data as State), etag: entry.etag } : null;
}

async function load(userId: string, origin: string): Promise<RequestData> {
  const found = await read(userId);
  const data = found?.data ?? emptyState();
  return { userId, data, base: JSON.stringify(data), etag: found?.etag, dirty: false, origin, after: [], lock: Promise.resolve() };
}

async function saveInternal(ctx: RequestData): Promise<void> {
  if (!ctx.dirty) return;
  ctx.data.tasks = pruneTasks(ctx.data.tasks);
  for (let attempt = 0; ctx.dirty && attempt < 6; attempt++) {
    const sent = JSON.stringify(ctx.data);
    const result = await blobs().set(keyOf(ctx.userId), sent, ctx.etag ? { onlyIfMatch: ctx.etag } : { onlyIfNew: true });
    if (result.modified) {
      ctx.base = sent;
      ctx.etag = result.etag;
      ctx.dirty = false;
      return;
    }
    // Someone else saved first: re-apply this request's changes on top of theirs.
    const latest = await read(ctx.userId);
    if (!latest) {
      ctx.etag = undefined;
      continue;
    }
    ctx.data = upgrade(merge(JSON.parse(ctx.base), ctx.data, latest.data) as State);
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
    const latest = await read(ctx.userId);
    if (!latest) return;
    ctx.data = latest.data;
    ctx.base = JSON.stringify(latest.data);
    ctx.etag = latest.etag;
  });
}

export async function runWithData<T>(userId: string, origin: string, work: () => Promise<T>): Promise<T> {
  if (!hosted()) return work();
  const ctx = await load(userId, origin);
  return requestData.run(ctx, async () => {
    const result = await work();
    await commit();
    return result;
  });
}
