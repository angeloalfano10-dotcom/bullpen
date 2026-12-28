// Three-way merge: keep what "mine" changed since "base", on top of "theirs".
// Hardened for 4 parallel department background jobs updating tasks, page, customers, quotes, outbox & sprint concurrently.

/** Running totals: two changes at once must both count. */
const COUNTERS = new Set(["count"]);

const TASK_RANK: Record<string, number> = {
  proposed: 0,
  queued: 1,
  running: 2,
  failed: 3,
  done: 4,
};

const NEWEST_FIRST_BY_KEY: Record<string, string> = {
  outbox: "sentAt",
  tasks: "createdAt",
  quotes: "createdAt",
};

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const hasIds = (v: unknown): v is { id: string }[] => Array.isArray(v) && v.every((x) => isObject(x) && typeof x.id === "string");
const isTaskObj = (v: unknown): v is Record<string, unknown> & { status: string; agent: string } =>
  isObject(v) && typeof v.status === "string" && typeof v.agent === "string" && typeof v.brief === "string";

function cleanObject(entries: [string, unknown][]): Record<string, unknown> {
  return Object.fromEntries(entries.filter(([, v]) => v !== undefined));
}

function sortNewestFirst<T extends Record<string, unknown>>(items: T[], tsField: string): T[] {
  return [...items].sort((a, b) => {
    const ta = typeof a[tsField] === "string" ? Date.parse(a[tsField] as string) || 0 : 0;
    const tb = typeof b[tsField] === "string" ? Date.parse(b[tsField] as string) || 0 : 0;
    return tb - ta;
  });
}

export function merge(base: unknown, mine: unknown, theirs: unknown, key = ""): unknown {
  if (same(mine, base)) return theirs;
  if (same(theirs, base)) return mine;

  // Never delta-merge usage.count across a month rollover (would produce negative counts).
  if (key === "usage" && isObject(mine) && isObject(theirs) && typeof mine.month === "string" && typeof theirs.month === "string") {
    if (mine.month !== theirs.month) return mine.month > theirs.month ? mine : theirs;
    const mCount = typeof mine.count === "number" ? mine.count : 0;
    const tCount = typeof theirs.count === "number" ? theirs.count : 0;
    const bMonth = isObject(base) && typeof base.month === "string" ? base.month : "";
    const bCount = isObject(base) && typeof base.count === "number" ? base.count : 0;
    const count = bMonth === mine.month ? Math.max(0, tCount + (mCount - bCount)) : mCount + tCount;
    return { month: mine.month, count };
  }

  // Keep the newer sprint if two sprints raced, never blend fields from two different sprints.
  if (key === "sprint" && isObject(mine) && isObject(theirs) && mine.id !== theirs.id) {
    const mAt = typeof mine.startedAt === "string" ? mine.startedAt : "";
    const tAt = typeof theirs.startedAt === "string" ? theirs.startedAt : "";
    return mAt >= tAt ? mine : theirs;
  }

  // For concurrent updates to the same task, never let an earlier/failed state overwrite a completed ("done") task.
  if (isTaskObj(mine) && isTaskObj(theirs)) {
    const mRank = TASK_RANK[mine.status] ?? 0;
    const tRank = TASK_RANK[theirs.status] ?? 0;
    if (mine.status === "done" && theirs.status !== "done") return mine;
    if (theirs.status === "done" && mine.status !== "done") return theirs;
    if (mRank !== tRank) return mRank > tRank ? mine : theirs;
  }

  if (typeof base === "number" && typeof mine === "number" && typeof theirs === "number" && COUNTERS.has(key)) {
    return Math.max(0, theirs + (mine - base));
  }

  if (hasIds(mine) && hasIds(theirs)) {
    const before = new Map((hasIds(base) ? base : []).map((x) => [x.id, x]));
    const ours = new Map(mine.map((x) => [x.id, x]));
    const other = new Set(theirs.map((x) => x.id));
    const added = mine.filter((x) => !before.has(x.id) && !other.has(x.id));
    const kept = theirs
      .filter((x) => ours.has(x.id) || !before.has(x.id))
      .map((x) => (ours.has(x.id) ? (merge(before.get(x.id), ours.get(x.id), x) as { id: string }) : x));
    const combined = added.length && mine[0] === added[0] ? [...added, ...kept] : [...kept, ...added];
    const tsField = NEWEST_FIRST_BY_KEY[key];
    return tsField ? sortNewestFirst(combined as Record<string, unknown>[], tsField) : combined;
  }

  if (isObject(mine) && isObject(theirs)) {
    const before = isObject(base) ? base : {};
    const keys = new Set([...Object.keys(mine), ...Object.keys(theirs)]);
    return cleanObject([...keys].map((k) => [k, merge(before[k], mine[k], theirs[k], k)]));
  }

  return mine;
}
