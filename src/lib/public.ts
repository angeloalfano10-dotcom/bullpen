// What strangers can do without an account: see a published page, send an enquiry, answer a quote.
// Each address points to the account that owns it.
import { blobs, hosted, runWithData } from "./data";
import { LlmError } from "./llm";
import { day, money, total } from "./money";
import type { Customer } from "./state";
import { getState, newId, save } from "./store";

const ownerOf = async (key: string): Promise<string | null> => (hosted() ? await blobs().get(key, { type: "text" }) : "local");

async function claim(key: string, userId: string): Promise<boolean> {
  if (!hosted()) return true;
  const taken = await blobs().set(key, userId, { onlyIfNew: true });
  return taken.modified || (await ownerOf(key)) === userId;
}

/** Reserve a page address, adding a number if someone else has it. */
export async function claimSlug(wanted: string, userId: string): Promise<string> {
  for (let n = 1; n < 50; n++) {
    const slug = n === 1 ? wanted : `${wanted}-${n}`;
    if (await claim(`slug/${slug}`, userId)) return slug;
  }
  return `${wanted}-${userId.slice(0, 8)}`;
}
export const claimQuote = (id: string, userId: string) => claim(`quote/${id}`, userId);

async function onPage<T>(slug: string, work: () => T): Promise<T | null> {
  const owner = await ownerOf(`slug/${slug}`);
  if (!owner) return null;
  return runWithData(owner, "", async () => (getState().page?.published && getState().page!.slug === slug ? work() : null));
}

export const findPage = (slug: string) => onPage(slug, () => ({ page: getState().page!, business: getState().business?.name ?? "" }));

export const countVisit = (slug: string) =>
  onPage(slug, () => {
    const state = getState();
    const today = day();
    const kept = Object.entries(state.visits).filter(([d]) => d > day(-90));
    state.visits = { ...Object.fromEntries(kept), [today]: { count: (state.visits[today]?.count ?? 0) + 1 } };
    save();
    return true;
  });

export interface Enquiry {
  name: string;
  email: string;
  phone: string;
  message: string;
}

/** A visitor filled in the page: they become a customer, or an existing one gets in touch again. */
export const addEnquiry = (slug: string, from: Enquiry) =>
  onPage(slug, () => {
    const state = getState();
    const at = new Date().toISOString();
    const recent = state.customers.filter((c) => c.source === "page" && Date.now() - Date.parse(c.createdAt) < 86_400_000).length;
    if (recent >= 200 || state.customers.length >= 5000) throw new LlmError("This page can't take more messages today. Please try tomorrow.", 429);
    const entry = { id: newId(), at, text: from.message ? `They wrote: ${from.message}` : "Got in touch through your page" };
    const known = state.customers.find((c) => c.email === from.email);
    if (known) {
      known.log = [...known.log, entry].slice(-100);
      known.phone ||= from.phone;
      known.need ||= from.message;
      known.followUp = day();
      if (known.stage === "lost") known.stage = "talking";
    } else {
      const customer: Customer = { id: newId(), name: from.name, email: from.email, phone: from.phone, need: from.message, link: "", source: "page", stage: "new", createdAt: at, log: [entry] };
      state.customers = [customer, ...state.customers];
    }
    save();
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
    return { quote, from: state.business?.name ?? "", contact: state.page?.contact ?? "", to: state.customers.find((c) => c.id === customerId)?.name ?? "" };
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
    const at = new Date().toISOString();
    Object.assign(quote, { status: yes ? "accepted" : "declined", answeredAt: at, signedBy: name });
    const c = customerOf(quote.customerId);
    if (c) {
      addLog(c, `${yes ? "Accepted" : "Turned down"} your quote: ${quote.title}, ${money(total(quote), quote.currency)}`);
      if (yes) Object.assign(c, { stage: "won", wonAt: at, value: getState().quotes.filter((q) => q.customerId === c.id && q.status === "accepted" && q.currency === quote.currency).reduce((n, q) => n + total(q), 0) });
      c.followUp = day();
    }
    save();
    return true;
  });
