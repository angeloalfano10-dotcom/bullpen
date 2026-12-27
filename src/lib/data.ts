// Saved data when hosted on Netlify. Locally the app keeps using .data/ (see store.ts).
// Each request loads the data from Netlify Blobs, and writes it back if it changed.
import { AsyncLocalStorage } from "node:async_hooks";
import { getStore } from "@netlify/blobs";
import { createSeedStore } from "./seed";
import { merge } from "./merge";
import type { PolsiaStore } from "@/types/polsia";

export const hosted = (): boolean =>
  Boolean(
    process.env.NETLIFY_BLOBS_CONTEXT ||
      (globalThis as { netlifyBlobsContext?: string }).netlifyBlobsContext ||
      process.env.AWS_LAMBDA_FUNCTION_NAME
  );

interface RequestData {
  data: PolsiaStore;
  /** The data as last read or written, to work out what this request changed. */
  base: string;
  etag?: string;
  dirty: boolean;
  origin: string;
  /** Jobs that must only start once the changes are saved. */
  after: (() => Promise<void>)[];
}

const globals = globalThis as { __requestData?: AsyncLocalStorage<RequestData> };
export const requestData = (globals.__requestData ??= new AsyncLocalStorage<RequestData>());

const KEY = "store";
// Passing a signal stops Next.js de-duplicating (and copying) these requests. A copied
// response body cannot be discarded on its own, which leaves the storage library waiting forever.
const uncached: typeof fetch = (url, init) =>
  fetch(url, { ...init, cache: "no-store", signal: AbortSignal.timeout(20_000) });
const blobs = () => getStore({ name: "bullpen", consistency: "strong", fetch: uncached });

async function read() {
  const entry = await blobs().getWithMetadata(KEY, { type: "json" });
  return entry ? { data: entry.data as PolsiaStore, etag: entry.etag } : null;
}

async function load(origin: string): Promise<RequestData> {
  const found = await read();
  const data = found?.data ?? createSeedStore();
  // A new site has nothing saved yet, so the starter data gets written on first use.
  return { data, base: JSON.stringify(data), etag: found?.etag, dirty: !found, origin, after: [] };
}

async function save(ctx: RequestData): Promise<void> {
  for (let attempt = 0; ctx.dirty && attempt < 6; attempt++) {
    const sent = JSON.stringify(ctx.data);
    const result = await blobs().set(KEY, sent, ctx.etag ? { onlyIfMatch: ctx.etag } : { onlyIfNew: true });
    if (result.modified) {
      ctx.base = sent;
      ctx.etag = result.etag;
      ctx.dirty = false;
      return;
    }
    // Someone else saved first: re-apply this request's changes on top of theirs.
    const latest = await read();
    if (!latest) {
      ctx.etag = undefined;
      continue;
    }
    ctx.data = merge(JSON.parse(ctx.base), ctx.data, latest.data) as PolsiaStore;
    ctx.base = JSON.stringify(latest.data);
    ctx.etag = latest.etag;
  }
  if (ctx.dirty) throw new Error("Could not save your changes. Please try again.");
}

/** Save now, then start anything waiting on the save. */
export async function commit(): Promise<void> {
  const ctx = requestData.getStore();
  if (!ctx) return;
  await save(ctx);
  for (const job of ctx.after.splice(0)) await job();
  await save(ctx);
}

/** Pick up changes made elsewhere while waiting on something slow. */
export async function refresh(): Promise<void> {
  const ctx = requestData.getStore();
  if (!ctx || ctx.dirty) return;
  const latest = await read();
  if (!latest) return;
  ctx.data = latest.data;
  ctx.base = JSON.stringify(latest.data);
  ctx.etag = latest.etag;
}

export async function runWithData<T>(origin: string, work: () => Promise<T>): Promise<T> {
  if (!hosted()) return work();
  const ctx = await load(origin);
  return requestData.run(ctx, async () => {
    const result = await work();
    await commit();
    return result;
  });
}

/** Wraps an API route so it sees saved data. */
export function withData<A extends [Request?, ...unknown[]]>(handler: (...args: A) => Promise<Response>) {
  return (...args: A): Promise<Response> =>
    runWithData(args[0] ? new URL(args[0].url).origin : "", () => handler(...args));
}
