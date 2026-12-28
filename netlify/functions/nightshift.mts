// Hourly Autopilot Nightshift dispatcher + bounded Blob GC (expired rl/, handoff/, cache/ keys).
import { blobs, encodeOwner, hosted, listAutopilotTargets } from "../../src/lib/data";
import { day } from "../../src/lib/money";
import { runKey } from "../../src/lib/run-key";
import { logTelemetry } from "../../src/lib/telemetry";

const MAX_DISPATCH = 40;
const MIN_GAP_MS = 22 * 60 * 60 * 1000;
const MAX_GC_DELETES = 200;

async function runBlobGc(): Promise<number> {
  if (!hosted()) return 0;
  let deleted = 0;
  const store = blobs();
  const today = day();
  const yesterday = day(-1);
  const now = Date.now();

  try {
    // 1. Prune expired daily rate-limit buckets older than yesterday.
    const rlListed = await store.list({ prefix: "rl/" });
    const oldRl = rlListed.blobs.filter((b) => {
      const bucketDay = b.key.split("/")[1] ?? "";
      return /^\d{4}-\d{2}-\d{2}$/.test(bucketDay) && bucketDay < yesterday;
    });
    for (const item of oldRl) {
      if (deleted >= MAX_GC_DELETES) return deleted;
      await store.delete(item.key).catch(() => {});
      deleted++;
    }

    // 2. Prune expired handoff & cache entries (sample bounded prefix items).
    for (const prefix of ["handoff/", "cache/"]) {
      if (deleted >= MAX_GC_DELETES) break;
      const listed = await store.list({ prefix });
      for (const item of listed.blobs.slice(0, 80)) {
        if (deleted >= MAX_GC_DELETES) break;
        const data = (await store.get(item.key, { type: "json" }).catch(() => null)) as { exp?: number } | null;
        if (data && typeof data.exp === "number" && data.exp <= now) {
          await store.delete(item.key).catch(() => {});
          deleted++;
        }
      }
    }
    if (deleted > 0) logTelemetry("blob.gc", { deleted, today });
  } catch (err) {
    console.warn("Blob GC error:", err);
  }
  return deleted;
}

export default async () => {
  const origin = process.env.URL?.trim() || process.env.DEPLOY_PRIME_URL?.trim() || "";
  if (origin) {
    const targets = await listAutopilotTargets();
    const now = Date.now();
    const due = targets
      .filter((t) => !t.lastRunAt || now - Date.parse(t.lastRunAt) >= MIN_GAP_MS)
      .sort((a, b) => (a.lastRunAt ? Date.parse(a.lastRunAt) : 0) - (b.lastRunAt ? Date.parse(b.lastRunAt) : 0))
      .slice(0, MAX_DISPATCH);

    if (due.length) {
      const key = await runKey();
      const results = await Promise.allSettled(
        due.map((t) =>
          fetch(`${origin.replace(/\/$/, "")}/.netlify/functions/run-nightshift`, {
            method: "POST",
            headers: { "Content-Type": "application/json", "x-run-key": key },
            body: JSON.stringify({ ownerKey: encodeOwner(t.userId, t.wsId), origin, chargeQuota: true }),
            signal: AbortSignal.timeout(8_000),
          })
        )
      );
      const ok = results.filter((r) => r.status === "fulfilled" && r.value.ok).length;
      logTelemetry("nightshift.dispatched", { due: due.length, ok });
    }
  }
  await runBlobGc();
};

export const config = { schedule: "0 * * * *" };
