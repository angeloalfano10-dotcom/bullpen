// What strangers can do without an account: see a published page, send an enquiry, answer a quote.
// Each address points to the account (and workspace) that owns it.
import fs from "node:fs";
import path from "node:path";
import { blobs, currentWorkspaceId, decodeOwner, encodeOwner, hosted, runWithData } from "./data";
import { sendOwnerNotification } from "./email";
import { LlmError } from "./llm";
import { day, money, total } from "./money";
import type { Customer } from "./state";
import { getState, newId, save } from "./store";

const localPointersFile = () => path.join(process.cwd(), ".data", "bullpen.pointers.json");

function readLocalPointers(): Record<string, string> {
  const file = localPointersFile();
  if (!fs.existsSync(file)) return {};
  try {
    return (JSON.parse(fs.readFileSync(file, "utf8")) as Record<string, string>) ?? {};
  } catch {
    return {};
  }
}

function writeLocalPointers(map: Record<string, string>): void {
  const file = localPointersFile();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(map, null, 2));
}

function scopedOwner(userId: string): string {
  return userId.includes("::") ? userId : encodeOwner(userId, currentWorkspaceId());
}

const ownerOf = async (key: string): Promise<string | null> => {
  if (hosted()) return await blobs().get(key, { type: "text" });
  return readLocalPointers()[key] ?? "local";
};

async function claim(key: string, userId: string): Promise<boolean> {
  const owner = scopedOwner(userId);
  if (!hosted()) {
    const map = readLocalPointers();
    if (map[key] && map[key] !== owner) return false;
    map[key] = owner;
    writeLocalPointers(map);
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

export const claimQuote = (id: string, userId: string) => claim(`quote/${id}`, userId);

/** Best-effort cleanup of slug/quote pointer blobs owned by this user/workspace. */
async function release(key: string, userId: string): Promise<void> {
  const owner = scopedOwner(userId);
  if (!hosted()) {
    const map = readLocalPointers();
    if (map[key] === owner || map[key] === userId) {
      delete map[key];
      writeLocalPointers(map);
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

async function onPage<T>(slug: string, work: () => T): Promise<T | null> {
  const owner = await ownerOf(`slug/${slug}`);
  if (!owner) return null;
  return runWithData(owner, "", async () => (getState().page?.published && getState().page!.slug === slug ? work() : null));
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

/** Records a page visit without contending on the user's main state blob when hosted. */
export async function countVisit(slug: string): Promise<boolean | null> {
  const owner = await ownerOf(`slug/${slug}`);
  if (!owner) return null;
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
}

function appUrl(pathSuffix: string): string | undefined {
  const base = process.env.URL?.trim();
  return base ? `${base.replace(/\/$/, "")}${pathSuffix}` : undefined;
}

/** A visitor filled in the page: they become a customer, or an existing one gets in touch again. */
export const addEnquiry = (slug: string, from: Enquiry) =>
  onPage(slug, () => {
    const state = getState();
    const at = new Date().toISOString();
    const email = from.email.trim().toLowerCase();
    const recent = state.customers.filter((c) => c.source === "page" && Date.now() - Date.parse(c.createdAt) < 86_400_000).length;
    if (recent >= 200 || state.customers.length >= 5000) throw new LlmError("This page can't take more messages today. Please try tomorrow.", 429);
    const entry = { id: newId(), at, text: from.message ? `They wrote: ${from.message}` : "Got in touch through your page" };
    const known = state.customers.find((c) => c.email.toLowerCase() === email);
    let customerId: string;
    if (known) {
      known.log = [...known.log, entry].slice(-100);
      known.phone ||= from.phone;
      known.need ||= from.message;
      if (known.stage !== "lost") known.followUp = day();
      customerId = known.id;
    } else {
      customerId = newId();
      const customer: Customer = {
        id: customerId,
        name: from.name,
        email,
        phone: from.phone,
        need: from.message,
        link: "",
        source: "page",
        stage: "new",
        createdAt: at,
        log: [entry],
      };
      state.customers = [customer, ...state.customers];
    }
    save();

    const notifyTo = state.business?.ownerEmail || state.business?.replyToEmail;
    if (notifyTo) {
      void sendOwnerNotification({
        to: notifyTo,
        subject: `New enquiry from ${from.name} · ${state.business?.name || "Bullpen"}`,
        heading: `${from.name} just enquired on your page`,
        lines: [
          `Email: ${email}`,
          from.phone ? `Phone: ${from.phone}` : "",
          from.message ? `Message: ${from.message.slice(0, 500)}` : "They requested to get in touch.",
        ],
        actionUrl: appUrl(`/app/customers/${customerId}`),
        actionLabel: "Reply in Bullpen",
      });
    }
    return true;
  });

async function onQuote<T>(id: string, work: (quote: ReturnType<typeof getState>["quotes"][number]) => T): Promise<T | null> {
  const owner = await ownerOf(`quote/${id}`);
  if (!owner) return null;
  return runWithData(owner, "", async () => {
    const quote = getState().quotes.find((q) => q.id === id && q.status !== "draft");
    return quote ? work(quote) : null;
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
const addLog = (c: Customer, text: string) => {
  c.log = [...c.log, { id: newId(), at: new Date().toISOString(), text }].slice(-100);
};

export const openQuote = (id: string) =>
  onQuote(id, (quote) => {
    if (quote.openedAt || quote.status !== "sent") return true;
    quote.openedAt = new Date().toISOString();
    const c = customerOf(quote.customerId);
    if (c) addLog(c, `Opened your quote: ${quote.title}`);
    save();
    return true;
  });

/** "version" is the copy they were looking at, so nobody accepts a price they never saw. */
export const answerQuote = (id: string, version: string, yes: boolean, name: string) =>
  onQuote(id, (quote) => {
    if (quote.status !== "sent") throw new LlmError("This quote has already been answered.", 409);
    if (quote.updatedAt !== version) throw new LlmError("This quote has changed. Reload the page to see the latest one.", 409);
    const state = getState();
    const at = new Date().toISOString();
    Object.assign(quote, { status: yes ? "accepted" : "declined", answeredAt: at, signedBy: name });
    const c = customerOf(quote.customerId);
    const amountLabel = money(total(quote), quote.currency);
    if (c) {
      addLog(c, `${yes ? "Accepted" : "Turned down"} your quote: ${quote.title}, ${amountLabel}`);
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
      void sendOwnerNotification({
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
      });
    }
    return true;
  });
