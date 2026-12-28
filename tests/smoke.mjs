// Pure unit & contract smoke tests (zero external network or DB required).
// Run with: npm test
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import ts from "typescript";

const cjsRequire = createRequire(import.meta.url);
const root = process.cwd();

/** Minimal in-process TypeScript loader for pure src/lib modules. */
const cache = new Map();
function loadTs(relPath) {
  const abs = path.resolve(root, relPath);
  if (cache.has(abs)) return cache.get(abs);
  const src = fs.readFileSync(abs, "utf8");
  const { outputText } = ts.transpileModule(src, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  });
  const mod = { exports: {} };
  cache.set(abs, mod.exports);
  const localRequire = (spec) => {
    if (spec.startsWith(".")) {
      const target = path.resolve(path.dirname(abs), spec.endsWith(".ts") ? spec : `${spec}.ts`);
      if (fs.existsSync(target)) return loadTs(path.relative(root, target));
    }
    return cjsRequire(spec);
  };
  const fn = new Function("exports", "require", "module", "__filename", "__dirname", outputText);
  fn(mod.exports, localRequire, mod, abs, path.dirname(abs));
  cache.set(abs, mod.exports);
  return mod.exports;
}

const stateMod = loadTs("src/lib/state.ts");
const mergeMod = loadTs("src/lib/merge.ts");
const plansMod = loadTs("src/lib/plans.ts");
const emailMod = loadTs("src/lib/email.ts");
const llmMod = loadTs("src/lib/llm.ts");
const salesMod = loadTs("src/lib/sales.ts");
const storeMod = loadTs("src/lib/store.ts");
const moneyMod = loadTs("src/lib/money.ts");
const fetchSiteMod = loadTs("src/lib/fetch-site.ts");
const runKeyMod = loadTs("src/lib/run-key.ts");
const todayMod = loadTs("src/lib/today.ts");
const planMod = loadTs("src/lib/plan.ts");

test("isOutreachLog detects kind='outreach' and legacy outreach prefixes", () => {
  assert.equal(stateMod.isOutreachLog({ text: "Custom message", kind: "outreach" }), true);
  assert.equal(stateMod.isOutreachLog({ text: "You wrote: Hi there" }), true);
  assert.equal(stateMod.isOutreachLog({ text: "Sent email (Hi): body" }), true);
  assert.equal(stateMod.isOutreachLog({ text: "Maya auto-sent pitch" }), true);
  assert.equal(stateMod.isOutreachLog({ text: "Nightshift auto-sent follow-up" }), true);
  assert.equal(stateMod.isOutreachLog({ text: "Found by Marcus", kind: "note" }), false);
  assert.equal(stateMod.isOutreachLog({ text: "Moved to talking", kind: "stage" }), false);
});

test("COSTS exports expected weighted action costs", () => {
  assert.equal(plansMod.COSTS.sprint, 4);
  assert.equal(plansMod.COSTS.nightshift, 3);
  assert.equal(plansMod.COSTS.find, 2);
  assert.equal(plansMod.COSTS.plan, 2);
  assert.equal(plansMod.COSTS.chat, 1);
  assert.equal(plansMod.COSTS.ideas, 1);
  assert.ok(typeof plansMod.ACTION_WEIGHT_NOTE === "string" && plansMod.ACTION_WEIGHT_NOTE.length > 10);
});

test("emailReadiness rejects missing key, missing EMAIL_FROM, and onboarding@resend.dev", () => {
  const prevKey = process.env.RESEND_API_KEY;
  const prevFrom = process.env.EMAIL_FROM;
  try {
    delete process.env.RESEND_API_KEY;
    delete process.env.EMAIL_FROM;
    assert.deepEqual(emailMod.emailReadiness().hasResendKey, false);
    assert.equal(emailMod.emailReadiness().ready, false);

    process.env.RESEND_API_KEY = "re_test_123";
    assert.equal(emailMod.emailReadiness().hasResendKey, true);
    assert.equal(emailMod.emailReadiness().ready, false);

    process.env.EMAIL_FROM = "onboarding@resend.dev";
    assert.equal(emailMod.emailReadiness().ready, false);

    process.env.EMAIL_FROM = "Bullpen <hello@example.com>";
    const ok = emailMod.emailReadiness();
    assert.equal(ok.ready, true);
    assert.equal(ok.from, "hello@example.com");
  } finally {
    if (prevKey === undefined) delete process.env.RESEND_API_KEY;
    else process.env.RESEND_API_KEY = prevKey;
    if (prevFrom === undefined) delete process.env.EMAIL_FROM;
    else process.env.EMAIL_FROM = prevFrom;
  }
});

test("signUnsubscribeToken and verifyUnsubscribeToken roundtrip and reject tampering", () => {
  const token = emailMod.signUnsubscribeToken("Buyer@Example.com", "user-1::ws-2");
  const verified = emailMod.verifyUnsubscribeToken(token);
  assert.deepEqual(verified, { email: "buyer@example.com", ownerKey: "user-1::ws-2" });
  assert.equal(emailMod.verifyUnsubscribeToken(`${token}tampered`), null);
  assert.equal(emailMod.verifyUnsubscribeToken("invalid"), null);
});

test("SSRF guards: isPublic and cleanUrl reject loopback, RFC1918, metadata, and ports", () => {
  assert.equal(fetchSiteMod.isPublic("127.0.0.1"), false);
  assert.equal(fetchSiteMod.isPublic("169.254.169.254"), false);
  assert.equal(fetchSiteMod.isPublic("10.0.0.5"), false);
  assert.equal(fetchSiteMod.isPublic("192.168.1.1"), false);
  assert.equal(fetchSiteMod.isPublic("::1"), false);
  assert.equal(fetchSiteMod.isPublic("93.184.216.34"), true);

  assert.throws(() => fetchSiteMod.cleanUrl("http://127.0.0.1/admin"));
  assert.throws(() => fetchSiteMod.cleanUrl("http://169.254.169.254/latest/meta-data"));
  assert.throws(() => fetchSiteMod.cleanUrl("https://example.com:8443/"));
  assert.throws(() => fetchSiteMod.cleanUrl("https://user:pass@example.com/"));
  assert.equal(fetchSiteMod.cleanUrl("example.com").href, "https://example.com/");
});

test("runKey fails closed when no secret is set and verifies constant-time", async () => {
  const prevInternal = process.env.INTERNAL_RUN_SECRET;
  const prevOr = process.env.OPENROUTER_API_KEY;
  try {
    delete process.env.INTERNAL_RUN_SECRET;
    delete process.env.OPENROUTER_API_KEY;
    await assert.rejects(() => runKeyMod.runKey());
    assert.equal(await runKeyMod.verifyRunKey("anything"), false);

    process.env.INTERNAL_RUN_SECRET = "test-secret-xyz";
    const key = await runKeyMod.runKey();
    assert.equal(await runKeyMod.verifyRunKey(key), true);
    assert.equal(await runKeyMod.verifyRunKey("wrong-key"), false);
  } finally {
    if (prevInternal === undefined) delete process.env.INTERNAL_RUN_SECRET;
    else process.env.INTERNAL_RUN_SECRET = prevInternal;
    if (prevOr === undefined) delete process.env.OPENROUTER_API_KEY;
    else process.env.OPENROUTER_API_KEY = prevOr;
  }
});

test("money helpers: normalizeHost, whatsappNumber, csvSafe, total and totals", () => {
  assert.equal(moneyMod.normalizeHost("https://WWW.Example.com/about"), "example.com");
  assert.equal(moneyMod.normalizeHost("sub.Shop.co.uk"), "sub.shop.co.uk");
  assert.equal(moneyMod.normalizeHost(""), "");

  assert.equal(moneyMod.whatsappNumber("+1 (512) 555-0199"), "15125550199");
  assert.equal(moneyMod.whatsappNumber("https://wa.me/447700900123"), "447700900123");
  assert.equal(moneyMod.whatsappNumber("123"), "");

  assert.equal(moneyMod.csvSafe("=SUM(A1:A2)"), `"'=SUM(A1:A2)"`);
  assert.equal(moneyMod.csvSafe("+cmd|' /C calc'!A0"), `"'+cmd|' /C calc'!A0"`);
  assert.equal(moneyMod.csvSafe('Say "hi"'), `"Say ""hi"""`);

  const q = { lines: [{ id: "1", text: "A", qty: 2, price: 0.1 }, { id: "2", text: "B", qty: 1, price: 0.2 }] };
  assert.equal(moneyMod.total(q), 0.4);

  const today = moneyMod.day();
  const sum = moneyMod.totals({
    currency: "USD",
    visits: { [today]: { count: 12 } },
    customers: [],
    quotes: [
      { id: "q1", customerId: "c1", title: "T", intro: "", note: "", currency: "USD", status: "sent", lines: [{ id: "1", text: "X", qty: 1, price: 500 }], createdAt: today, updatedAt: today },
      { id: "q2", customerId: "c2", title: "T2", intro: "", note: "", currency: "USD", status: "accepted", answeredAt: `${today}T10:00:00Z`, lines: [{ id: "1", text: "Y", qty: 1, price: 1200 }], createdAt: today, updatedAt: today },
    ],
  });
  assert.equal(sum.waiting, 500);
  assert.equal(sum.won, 1200);
  assert.equal(sum.visits, 12);
});

test("todos() surfaces accepted unpaid quotes before general tasks", () => {
  const list = todayMod.todos({
    mode: "scale",
    customers: [{ id: "c1", name: "Acme", email: "a@acme.com", phone: "", need: "", link: "", source: "you", stage: "won", createdAt: "2026-01-01", log: [] }],
    quotes: [{ id: "q1", customerId: "c1", title: "Audit", intro: "", note: "", currency: "USD", status: "accepted", lines: [{ id: "1", text: "Work", qty: 1, price: 900 }], createdAt: "2026-01-01", updatedAt: "2026-01-01" }],
    page: null,
    fixes: [],
    checked: [],
    tasks: [],
  });
  assert.ok(list[0].id.startsWith("unpaid-"));
  assert.match(list[0].title, /Collect payment/);
});

test("normalizeRichPage produces clean defaults and preserves rich sections", () => {
  const page = planMod.normalizeRichPage({
    theme: "warm-studio",
    headline: "Roofing Quote Recovery",
    subheadline: "Turn cold estimates into booked jobs.",
    points: ["Live calls", ""],
    proofStats: [{ value: "48 hrs", label: "First batch live" }],
    steps: [{ title: "Audit", detail: "Pull cold quotes" }],
    packages: [{ name: "Pilot", price: "$1,500", summary: "First 30 days", deliverables: ["60 calls", ""], featured: true }],
    faqs: [{ q: "How fast?", a: "48 hours." }],
    price: "$1,500",
    button: "",
  });
  assert.equal(page.theme, "warm-studio");
  assert.equal(page.headline, "Roofing Quote Recovery");
  assert.equal(page.button, "Get in touch");
  assert.deepEqual(page.points, ["Live calls"]);
  assert.equal(page.packages.length, 1);
  assert.deepEqual(page.packages[0].deliverables, ["60 calls"]);
});

test("merge prevents negative usage counts, preserves done tasks, and sorts outbox newest-first", () => {
  const base = {
    usage: { month: "2026-11", count: 25 },
    tasks: [{ id: "t1", agent: "sam", brief: "b", status: "running", createdAt: "2026-12-01T10:00:00Z" }],
    outbox: [{ id: "o1", sentAt: "2026-12-01T10:00:00Z" }],
  };
  const mine = {
    usage: { month: "2026-12", count: 1 },
    tasks: [{ id: "t1", agent: "sam", brief: "b", status: "failed", createdAt: "2026-12-01T10:00:00Z" }],
    outbox: [{ id: "o2", sentAt: "2026-12-01T11:00:00Z" }, { id: "o1", sentAt: "2026-12-01T10:00:00Z" }],
  };
  const theirs = {
    usage: { month: "2026-12", count: 1 },
    tasks: [{ id: "t1", agent: "sam", brief: "b", status: "done", result: "ok", createdAt: "2026-12-01T10:00:00Z" }],
    outbox: [{ id: "o3", sentAt: "2026-12-01T12:00:00Z" }, { id: "o1", sentAt: "2026-12-01T10:00:00Z" }],
  };
  const merged = mergeMod.merge(base, mine, theirs);
  assert.equal(merged.usage.month, "2026-12");
  assert.ok(merged.usage.count >= 1);
  assert.equal(merged.tasks[0].status, "done");
  assert.deepEqual(merged.outbox.map((o) => o.id), ["o3", "o2", "o1"]);
});

test("upgrade() backfills defaults, prunes >90d visits, and caps tasks at 60", () => {
  const manyTasks = Array.from({ length: 75 }, (_, i) => ({
    id: `t-${i}`,
    agent: "elena",
    title: `Task ${i}`,
    brief: "brief",
    status: "done",
    createdAt: new Date(1_700_000_000_000 + i * 1000).toISOString(),
    updatedAt: new Date(1_700_000_000_000 + i * 1000).toISOString(),
  }));
  const st = stateMod.upgrade({
    tasks: manyTasks,
    visits: { "2020-01-01": { count: 99 }, [moneyMod.day()]: { count: 3 } },
    autopilot: { enabled: true, autoSend: false, dailySendCap: 99 },
  });
  assert.equal(st.mode, "scale");
  assert.equal(st.sprint, null);
  assert.equal(st.autopilot.dailySendCap, 25);
  assert.equal(st.tasks.length, 60);
  assert.equal(st.visits["2020-01-01"], undefined);
  assert.equal(st.visits[moneyMod.day()].count, 3);
});

test("readJson handles fenced JSON and rejects missing braces cleanly", () => {
  assert.deepEqual(llmMod.readJson('```json\n{"ok":true,"n":2}\n```'), { ok: true, n: 2 });
  assert.throws(() => llmMod.readJson("no json here"));
});

test("addCustomers deduplicates identical hosts (www vs non-www) within the same batch", async () => {
  const st = storeMod.getState();
  const prev = [...st.customers];
  try {
    st.customers = [];
    await salesMod.runSales(
      {
        type: "addCustomers",
        source: "search",
        past: false,
        people: [
          { name: "Acme Roofing", email: "", phone: "", need: "", link: "https://acmeroofing.example.com/" },
          { name: "Acme Roofing Dup", email: "", phone: "", need: "", link: "https://www.acmeroofing.example.com/contact" },
        ],
      },
      "local"
    );
    assert.equal(st.customers.length, 1);
    assert.equal(st.customers[0].name, "Acme Roofing");
  } finally {
    st.customers = prev;
  }
});
