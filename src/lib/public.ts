// What strangers can do without an account: see a published page, send an enquiry, answer/question a quote, record funnel events.
// Each address points to the account (and workspace) that owns it.
import fs from "node:fs";
import path from "node:path";
import { blobs, currentWorkspaceId, decodeOwner, encodeOwner, hosted, runWithData } from "./data";
import { sendBusinessEmail, sendOwnerNotification } from "./email";
import { LlmError } from "./llm";
import { day, money, total } from "./money";
import { emptyFunnel, type Customer, type FunnelStats } from "./state";
import { getState, newId, save } from "./store";

const localPointersFile = () => path.join(process.cwd(), ".data", "bullpen.pointers.json");
const localFunnelFile = () => path.join(process.cwd(), ".data", "bullpen.funnel.json");

function readLocalJson<T>(file: string, fallback: T): T {
  if (!fs.existsSync(file)) return fallback;
  try {
    return (JSON.parse(fs.readFileSync(file, "utf8")) as T) ?? fallback;
  } catch {
    return fallback;
  }
}

function writeLocalJson(file: string, data: unknown): void {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.${Math.random().toString(36).slice(2, 8)}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
  fs.renameSync(tmp, file);
}

function scopedOwner(userId: string): string {
  return userId.includes("::") ? userId : encodeOwner(userId, currentWorkspaceId());
}

const ownerOf = async (key: string): Promise<string | null> => {
  if (hosted()) return await blobs().get(key, { type: "text" });
  return readLocalJson<Record<string, string>>(localPointersFile(), {})[key] ?? "local";
};

async function claim(key: string, userId: string): Promise<boolean> {
  const owner = scopedOwner(userId);
  if (!hosted()) {
    const map = readLocalJson<Record<string, string>>(localPointersFile(), {});
    if (map[key] && map[key] !== owner) return false;
    map[key] = owner;
    writeLocalJson(localPointersFile(), map);
    return true;
  }
  const taken = await blobs().set(key, owner, { onlyIfNew: true });
  return taken.modified || (await ownerOf(key)) === owner;
}

/** Reserve a page address, adding a number if someone else has it. Always claims the returned slug. */
export async function claimSlug(wanted: string, userId: string): Promise<string> {
  const base = wanted.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "business";
  for (let n = 1; n < 50; n++) {
    const slug = n === 1 ? base : `${base}-${n}`;
    if (await claim(`slug/${slug}`, userId)) return slug;
  }
  const suffix = userId.replace(/[^a-z0-9]/gi, "").toLowerCase().slice(0, 8) || newId().slice(0, 8);
  for (let n = 0; n < 10; n++) {
    const slug = `${base}-${suffix}${n ? `-${n}` : ""}`.slice(0, 60);
    if (await claim(`slug/${slug}`, userId)) return slug;
  }
  const unique = `${base.slice(0, 36)}-${newId()}`.slice(0, 60);
  await claim(`slug/${unique}`, userId);
  return unique;
}

/** Attempts to claim an exact custom slug (returns false if owned by someone else). */
export async function claimExactSlug(slug: string, userId: string): Promise<boolean> {
  const clean = slug.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
  if (!clean) return false;
  return claim(`slug/${clean}`, userId);
}

export const claimQuote = (id: string, userId: string) => claim(`quote/${id}`, userId);

// --- Pro Custom Domain Mapping (domain/{hostname} -> { slug, owner }) ---
function cleanHostname(raw: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/\/.*$/, "")
    .replace(/:\d+$/, "")
    .replace(/^www\./, "");
  return /^[a-z0-9.-]+\.[a-z]{2,}$/.test(cleaned) && cleaned.length <= 120 ? cleaned : "";
}

export async function claimDomain(hostname: string, slug: string, ownerKey: string): Promise<boolean> {
  const host = cleanHostname(hostname);
  if (!host) return false;
  const key = `domain/${host}`;
  const value = JSON.stringify({ slug, owner: scopedOwner(ownerKey) });
  if (!hosted()) {
    const map = readLocalJson<Record<string, string>>(localPointersFile(), {});
    const existing = map[key];
    if (existing) {
      try {
        const parsed = JSON.parse(existing) as { owner?: string };
        if (parsed.owner && parsed.owner !== scopedOwner(ownerKey)) return false;
      } catch {}
    }
    map[key] = value;
    writeLocalJson(localPointersFile(), map);
    return true;
  }
  const taken = await blobs().set(key, value, { onlyIfNew: true });
  if (taken.modified) return true;
  const existing = await blobs().get(key, { type: "text" }).catch(() => null);
  if (!existing) return false;
  try {
    const parsed = JSON.parse(existing) as { owner?: string };
    if (parsed.owner === scopedOwner(ownerKey)) {
      await blobs().set(key, value);
      return true;
    }
  } catch {}
  return false;
}

export async function releaseDomain(hostname: string, ownerKey: string): Promise<void> {
  const host = cleanHostname(hostname);
  if (!host) return;
  const key = `domain/${host}`;
  const owner = scopedOwner(ownerKey);
  if (!hosted()) {
    const map = readLocalJson<Record<string, string>>(localPointersFile(), {});
    if (map[key]?.includes(owner)) {
      delete map[key];
      writeLocalJson(localPointersFile(), map);
    }
    return;
  }
  try {
    const existing = await blobs().get(key, { type: "text" });
    if (existing?.includes(owner)) await blobs().delete(key);
  } catch {}
}

export async function resolveDomain(hostname: string): Promise<string | null> {
  const host = cleanHostname(hostname);
  if (!host) return null;
  const key = `domain/${host}`;
  try {
    const raw = hosted() ? await blobs().get(key, { type: "text" }) : readLocalJson<Record<string, string>>(localPointersFile(), {})[key];
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { slug?: string };
    return parsed.slug || null;
  } catch {
    return null;
  }
}

/** Best-effort cleanup of slug/quote pointer blobs owned by this user/workspace. */
async function release(key: string, userId: string): Promise<void> {
  const owner = scopedOwner(userId);
  if (!hosted()) {
    const map = readLocalJson<Record<string, string>>(localPointersFile(), {});
    if (map[key] === owner || map[key] === userId) {
      delete map[key];
      writeLocalJson(localPointersFile(), map);
    }
    return;
  }
  try {
    const existing = await ownerOf(key);
    if (existing === owner || existing === userId) await blobs().delete(key);
  } catch {
    // Cleanup is best-effort.
  }
}
export const releaseSlug = (slug: string, userId: string) => release(`slug/${slug}`, userId);
export const releaseQuote = (id: string, userId: string) => release(`quote/${id}`, userId);

async function onPage<T>(slug: string, work: () => Promise<T> | T): Promise<T | null> {
  const owner = await ownerOf(`slug/${slug}`);
  if (!owner) return null;
  return runWithData(owner, "", async () => (getState().page?.published && getState().page!.slug === slug ? await work() : null));
}

export const findPage = (slug: string) =>
  onPage(slug, () => ({
    page: getState().page!,
    business: getState().business?.name ?? "",
    pro: getState().billing.pro,
  }));

function visitPrefix(userId: string, wsId: string): string {
  return wsId === "default" ? `visits/${userId}/` : `visits/${userId}__${wsId}/`;
}

function funnelKey(userId: string, wsId: string): string {
  return wsId === "default" ? `funnel/${userId}` : `funnel/${userId}__${wsId}`;
}

function cleanSource(raw?: string): string {
  if (!raw) return "direct";
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return "direct";
  try {
    if (/^https?:\/\//i.test(trimmed)) {
      return new URL(trimmed).hostname.replace(/^www\./, "").slice(0, 40) || "direct";
    }
  } catch {}
  return trimmed.replace(/[^a-z0-9._-]/g, "").slice(0, 40) || "direct";
}

interface StoredFunnel {
  visits: number;
  packageClicks: number;
  bookingClicks: number;
  enquiries: number;
  sources: Record<string, number>;
}

async function bumpFunnel(owner: string, event: "visit" | "package_click" | "booking_click" | "enquiry", source?: string): Promise<void> {
  const { userId, wsId } = decodeOwner(owner);
  const src = source ? cleanSource(source) : undefined;
  const apply = (f: StoredFunnel): StoredFunnel => {
    const next: StoredFunnel = {
      visits: f.visits || 0,
      packageClicks: f.packageClicks || 0,
      bookingClicks: f.bookingClicks || 0,
      enquiries: f.enquiries || 0,
      sources: { ...(f.sources ?? {}) },
    };
    if (event === "visit") {
      next.visits += 1;
      const key = src || "direct";
      next.sources[key] = (next.sources[key] ?? 0) + 1;
      const entries = Object.entries(next.sources).sort((a, b) => b[1] - a[1]).slice(0, 20);
      next.sources = Object.fromEntries(entries);
    } else if (event === "package_click") {
      next.packageClicks += 1;
    } else if (event === "booking_click") {
      next.bookingClicks += 1;
    } else if (event === "enquiry") {
      next.enquiries += 1;
    }
    return next;
  };

  if (!hosted()) {
    const all = readLocalJson<Record<string, StoredFunnel>>(localFunnelFile(), {});
    const key = funnelKey(userId, wsId);
    all[key] = apply(all[key] ?? emptyFunnel());
    writeLocalJson(localFunnelFile(), all);
    return;
  }

  const key = funnelKey(userId, wsId);
  try {
    for (let attempt = 0; attempt < 4; attempt++) {
      const entry = await blobs().getWithMetadata(key, { type: "json" });
      const prev = (entry?.data as StoredFunnel | null) ?? emptyFunnel();
      const next = apply(prev);
      const res = await blobs().set(key, JSON.stringify(next), entry?.etag ? { onlyIfMatch: entry.etag } : { onlyIfNew: true });
      if (res.modified) return;
    }
  } catch (err) {
    console.warn("Funnel bump skipped:", err);
  }
}

export async function readFunnel(userId: string, wsIdOverride?: string): Promise<FunnelStats> {
  const wsId = wsIdOverride ?? currentWorkspaceId();
  const key = funnelKey(userId, wsId);
  let stored: StoredFunnel | null = null;
  if (!hosted()) {
    stored = readLocalJson<Record<string, StoredFunnel>>(localFunnelFile(), {})[key] ?? null;
  } else {
    try {
      stored = (await blobs().get(key, { type: "json" })) as StoredFunnel | null;
    } catch {
      stored = null;
    }
  }
  const state = getState();
  const stateVisits = Object.values(state.visits ?? {}).reduce((n, v) => n + (v?.count ?? 0), 0);
  const stateEnquiries = state.customers.filter((c) => c.source === "page").length;
  return {
    visits: Math.max(stored?.visits ?? 0, stateVisits),
    packageClicks: stored?.packageClicks ?? 0,
    bookingClicks: stored?.bookingClicks ?? 0,
    enquiries: Math.max(stored?.enquiries ?? 0, stateEnquiries),
    sources: stored?.sources ?? {},
  };
}

/** Records a page visit or conversion funnel event without contending on the user's main state blob when hosted. */
export async function recordPageEvent(
  slug: string,
  event: "visit" | "package_click" | "booking_click",
  source?: string
): Promise<boolean | null> {
  const owner = await ownerOf(`slug/${slug}`);
  if (!owner) return null;
  await bumpFunnel(owner, event, source);
  if (event !== "visit") return true;

  const today = day();
  if (!hosted()) {
    return onPage(slug, () => {
      const state = getState();
      const kept = Object.entries(state.visits).filter(([d]) => d > day(-90));
      state.visits = { ...Object.fromEntries(kept), [today]: { count: (state.visits[today]?.count ?? 0) + 1 } };
      save();
      return true;
    });
  }
  const { userId, wsId } = decodeOwner(owner);
  const key = `${visitPrefix(userId, wsId)}${today}`;
  try {
    for (let attempt = 0; attempt < 5; attempt++) {
      const entry = await blobs().getWithMetadata(key, { type: "text" });
      const prev = entry ? Number.parseInt(entry.data, 10) || 0 : 0;
      const res = await blobs().set(key, String(prev + 1), entry?.etag ? { onlyIfMatch: entry.etag } : { onlyIfNew: true });
      if (res.modified) return true;
    }
  } catch (err) {
    console.warn("Visit count skipped:", err);
  }
  return true;
}

export const countVisit = (slug: string, source?: string) => recordPageEvent(slug, "visit", source);

/** Reads per-day visit blobs for the last N days (hosted only; local uses state.visits directly). */
export async function readVisits(userId: string, days = 30, wsIdOverride?: string): Promise<Record<string, { count: number }>> {
  if (!hosted()) return {};
  const cutoff = day(-days);
  const wsId = wsIdOverride ?? currentWorkspaceId();
  const prefix = visitPrefix(userId, wsId);
  try {
    const listed = await blobs().list({ prefix });
    const recent = listed.blobs.filter((b) => b.key.slice(prefix.length) > cutoff);
    if (!recent.length) return {};
    const entries = await Promise.all(
      recent.map(async (b) => {
        const raw = await blobs().get(b.key, { type: "text" }).catch(() => null);
        const count = raw ? Number.parseInt(raw, 10) || 0 : 0;
        return [b.key.slice(prefix.length), { count }] as const;
      })
    );
    return Object.fromEntries(entries.filter(([, v]) => v.count > 0));
  } catch (err) {
    console.warn("Could not read visits:", err);
    return {};
  }
}

export interface Enquiry {
  name: string;
  email: string;
  phone: string;
  message: string;
  packageName?: string;
}

function appUrl(pathSuffix: string): string | undefined {
  const base = process.env.URL?.trim();
  return base ? `${base.replace(/\/$/, "")}${pathSuffix}` : undefined;
}

/** A visitor filled in the page: becomes a customer with a ready reply draft, confirms to visitor, and notifies owner. */
export async function addEnquiry(slug: string, from: Enquiry): Promise<{ ok: true; confirmedEmail: boolean } | null> {
  const owner = await ownerOf(`slug/${slug}`);
  if (!owner) return null;
  return onPage(slug, async () => {
    const state = getState();
    const at = new Date().toISOString();
    const email = from.email.trim().toLowerCase();
    const recent = state.customers.filter((c) => c.source === "page" && Date.now() - Date.parse(c.createdAt) < 86_400_000).length;
    if (recent >= 200 || state.customers.length >= 5000) {
      throw new LlmError("This page can't take more messages today. Please try tomorrow.", 429);
    }
    const pkgPrefix = from.packageName?.trim() ? `Interested in ${from.packageName.trim()}` : "";
    const combinedNeed = [pkgPrefix, from.message].filter(Boolean).join(" — ");
    const entry = {
      id: newId(),
      at,
      text: combinedNeed ? `They wrote: ${combinedNeed}` : "Got in touch through your page",
      kind: "enquiry" as const,
    };
    const bizName = state.business?.name || "Our team";
    const bookingLink = state.page?.bookingLink || state.business?.bookingLink;
    const replyDraft = {
      channel: "email" as const,
      subject: from.packageName ? `Re: ${from.packageName} · ${bizName}` : `Re: your enquiry to ${bizName}`,
      body: [
        `Hi ${from.name},`,
        combinedNeed
          ? `Thanks for reaching out about "${combinedNeed.slice(0, 140)}". I took a look and would love to help.`
          : `Thanks for reaching out to ${bizName}. I'd love to learn a bit more about what you need.`,
        bookingLink
          ? `You can grab a quick slot directly here: ${bookingLink} — or just reply with a couple times that work.`
          : `What does your timeline look like, and is there a good time for a quick 10-minute call this week?`,
        `Best,\n${state.business?.senderName || bizName}`,
      ].join("\n\n"),
      createdAt: at,
    };

    const known = state.customers.find((c) => c.email.toLowerCase() === email);
    let customerId: string;
    if (known) {
      known.log = [...known.log, entry].slice(-100);
      known.phone ||= from.phone;
      known.need ||= combinedNeed;
      known.draftMessage ||= replyDraft;
      if (known.stage !== "lost") known.followUp = day();
      customerId = known.id;
    } else {
      customerId = newId();
      const customer: Customer = {
        id: customerId,
        name: from.name,
        email,
        phone: from.phone,
        need: combinedNeed,
        link: "",
        source: "page",
        stage: "new",
        draftMessage: replyDraft,
        createdAt: at,
        log: [entry],
      };
      state.customers = [customer, ...state.customers];
    }
    save();

    const notifyTo = state.business?.ownerEmail || state.business?.replyToEmail;
    let confirmedEmail = false;
    const jobs: Promise<unknown>[] = [bumpFunnel(owner, "enquiry")];
    if (notifyTo) {
      jobs.push(
        sendOwnerNotification({
          to: notifyTo,
          subject: `New enquiry from ${from.name} · ${bizName}`,
          heading: `${from.name} just enquired on your page`,
          lines: [
            `Email: ${email}`,
            from.phone ? `Phone: ${from.phone}` : "",
            from.packageName ? `Package: ${from.packageName}` : "",
            from.message ? `Message: ${from.message.slice(0, 500)}` : "They requested to get in touch.",
            "Maya already drafted a reply waiting in Customers.",
          ],
          actionUrl: appUrl(`/app/customers/${customerId}`),
          actionLabel: "Reply in Bullpen",
        }).catch(() => {})
      );
    }
    if (email) {
      const confirmBody = [
        `Hi ${from.name},`,
        `Thanks for reaching out to ${bizName}. We received your message and will get back to you shortly.`,
        bookingLink ? `Want to skip the back-and-forth? Pick a time directly here:\n${bookingLink}` : "",
        `Best,\n${state.business?.senderName || bizName}`,
      ]
        .filter(Boolean)
        .join("\n\n");
      jobs.push(
        sendBusinessEmail({
          to: email,
          subject: `We got your message · ${bizName}`,
          text: confirmBody,
          fromName: state.business?.senderName || bizName,
          replyTo: state.business?.replyToEmail || state.business?.ownerEmail,
        })
          .then((r) => {
            confirmedEmail = Boolean(r.ok);
          })
          .catch(() => {})
      );
    }
    await Promise.allSettled(jobs);
    return { ok: true as const, confirmedEmail };
  });
}

async function onQuote<T>(id: string, work: (quote: ReturnType<typeof getState>["quotes"][number]) => Promise<T> | T): Promise<T | null> {
  const owner = await ownerOf(`quote/${id}`);
  if (!owner) return null;
  return runWithData(owner, "", async () => {
    const quote = getState().quotes.find((q) => q.id === id && q.status !== "draft");
    return quote ? await work(quote) : null;
  });
}

export const findQuote = (id: string) =>
  onQuote(id, ({ customerId, ...quote }) => {
    const state = getState();
    return {
      quote,
      from: state.business?.name ?? "",
      contact: state.page?.contact ?? state.business?.replyToEmail ?? "",
      to: state.customers.find((c) => c.id === customerId)?.name ?? "",
      paymentLink: quote.paymentLink || state.business?.paymentLink || "",
      paidAt: quote.paidAt,
    };
  });

const customerOf = (customerId: string) => getState().customers.find((c) => c.id === customerId);
const addLog = (c: Customer, text: string, kind: "quote" | "note" = "quote") => {
  c.log = [...c.log, { id: newId(), at: new Date().toISOString(), text, kind }].slice(-100);
};

export const openQuote = (id: string) =>
  onQuote(id, (quote) => {
    if (quote.openedAt || quote.status !== "sent") return true;
    quote.openedAt = new Date().toISOString();
    const c = customerOf(quote.customerId);
    if (c) addLog(c, `Opened your quote: ${quote.title}`, "quote");
    save();
    return true;
  });

/** Client asks a question or requests a tweak on a live quote instead of declining. */
export const askQuoteQuestion = (id: string, question: string) =>
  onQuote(id, async (quote) => {
    const state = getState();
    const at = new Date().toISOString();
    const clean = question.trim().slice(0, 1000);
    if (!clean) throw new LlmError("Write your question first.", 400);
    quote.questions = [...(quote.questions ?? []), { text: clean, at }].slice(-20);
    const c = customerOf(quote.customerId);
    if (c) {
      addLog(c, `Asked on quote (${quote.title}): ${clean}`, "quote");
      c.followUp = day();
    }
    save();

    const notifyTo = state.business?.ownerEmail || state.business?.replyToEmail;
    if (notifyTo) {
      await sendOwnerNotification({
        to: notifyTo,
        subject: `Question on quote: ${quote.title}`,
        heading: `${c?.name || "Your client"} asked a question on your quote`,
        lines: [`Quote: ${quote.title}`, `Question: ${clean}`],
        actionUrl: appUrl(`/app/quotes/${quote.id}`),
        actionLabel: "View quote",
      }).catch(() => {});
    }
    return true;
  });

/** "version" is the copy they were looking at, so nobody accepts a price they never saw. */
export const answerQuote = (id: string, version: string, yes: boolean, name: string) =>
  onQuote(id, async (quote) => {
    if (quote.status !== "sent") throw new LlmError("This quote has already been answered.", 409);
    if (quote.updatedAt !== version) throw new LlmError("This quote has changed. Reload the page to see the latest one.", 409);
    if (yes && quote.validUntil && quote.validUntil < day()) {
      throw new LlmError("This quote has expired. Ask for an updated quote below.", 409);
    }
    const state = getState();
    const at = new Date().toISOString();
    Object.assign(quote, { status: yes ? "accepted" : "declined", answeredAt: at, signedBy: name });
    const c = customerOf(quote.customerId);
    const amountLabel = money(total(quote), quote.currency);
    if (c) {
      addLog(c, `${yes ? "Accepted" : "Turned down"} your quote: ${quote.title}, ${amountLabel}`, "quote");
      if (yes)
        Object.assign(c, {
          stage: "won",
          wonAt: at,
          value: state.quotes
            .filter((q) => q.customerId === c.id && q.status === "accepted" && q.currency === quote.currency)
            .reduce((n, q) => n + total(q), 0),
        });
      c.followUp = day();
    }
    save();

    const notifyTo = state.business?.ownerEmail || state.business?.replyToEmail;
    if (notifyTo) {
      await sendOwnerNotification({
        to: notifyTo,
        subject: `${yes ? "Quote accepted!" : "Quote declined"}: ${quote.title} (${amountLabel})`,
        heading: yes ? `${name} accepted your ${amountLabel} quote!` : `${name} declined your quote`,
        lines: [
          `Quote: ${quote.title}`,
          `Total: ${amountLabel}`,
          c ? `Customer: ${c.name}${c.email ? ` (${c.email})` : ""}` : "",
          yes ? "Follow up now or confirm payment." : "You can revise the quote and resend from Bullpen.",
        ],
        actionUrl: appUrl(`/app/quotes/${quote.id}`),
        actionLabel: "Open quote",
      }).catch(() => {});
    }
    return true;
  });
