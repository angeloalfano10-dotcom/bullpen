// Customers and quotes: every change to them happens here. Server only.
import crypto from "node:crypto";
import { z } from "zod";
import { LlmError } from "./llm";
import { CURRENCIES, day, money, normalizeHost, total } from "./money";
import { claimQuote, releaseQuote } from "./public";
import { STAGES, type Customer, type LogKind, type Quote, type State } from "./state";
import { getState, newId } from "./store";

const text = (max: number) => z.string().trim().max(max);
const optionalUrl = z.union([z.literal(""), z.string().trim().url().regex(/^https?:/)]);
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const sequenceSchema = z.object({
  step: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]),
  nextAt: date.optional(),
  paused: z.boolean().optional(),
  lastSentAt: z.string().max(40).optional(),
});
const draftMessageSchema = z.object({
  channel: z.enum(["email", "whatsapp", "dm"]),
  subject: text(200).optional(),
  body: text(4000).min(1),
  createdAt: z.string().max(40).optional(),
});

const person = z.object({
  name: text(120).min(1, "Add a name."),
  email: text(200).default(""),
  phone: text(40).default(""),
  whatsapp: text(80).optional(),
  social: optionalUrl.optional(),
  mxValid: z.boolean().optional(),
  need: text(2000).default(""),
  link: optionalUrl.default(""),
});

export const salesActions = [
  z.object({
    type: z.literal("addCustomers"),
    people: z.array(person.extend({ id: z.string().uuid().optional() })).min(1).max(500),
    source: z.enum(["you", "search"]),
    past: z.boolean().default(false),
  }),
  z.object({
    type: z.literal("saveCustomer"),
    id: z.string(),
    patch: person
      .extend({
        stage: z.enum(STAGES),
        value: z.number().min(0).max(1e9).nullable(),
        followUp: date.nullable(),
        sequence: sequenceSchema.nullable(),
        draftMessage: draftMessageSchema.nullable(),
      })
      .partial(),
  }),
  z.object({
    type: z.literal("bulkCustomers"),
    ids: z.array(z.string()).min(1).max(200),
    stage: z.enum(STAGES).optional(),
    delete: z.boolean().optional(),
  }),
  z.object({ type: z.literal("deleteCustomer"), id: z.string() }),
  z.object({ type: z.literal("note"), id: z.string(), text: text(1000).min(1) }),
  z.object({ type: z.literal("contacted"), id: z.string(), text: text(3000).min(1) }),
  z.object({
    type: z.literal("saveQuote"),
    quote: z.object({
      id: z.string().uuid(),
      customerId: z.string(),
      title: text(120),
      intro: text(1500),
      note: text(1500),
      currency: z.enum(CURRENCIES),
      paymentLink: optionalUrl.optional(),
      validUntil: z.union([z.literal(""), date]).optional(),
      lines: z.array(z.object({ id: z.string().max(60), text: text(300), qty: z.number().int().min(1).max(9999), price: z.number().min(0).max(1e8) })).max(40),
    }),
  }),
  z.object({ type: z.literal("sendQuote"), id: z.string() }),
  z.object({ type: z.literal("reviseQuote"), id: z.string() }),
  z.object({ type: z.literal("duplicateQuote"), id: z.string() }),
  z.object({ type: z.literal("markQuotePaid"), id: z.string() }),
  z.object({ type: z.literal("deleteQuote"), id: z.string() }),
] as const;
export type SalesAction = z.infer<(typeof salesActions)[number]>;

const now = () => new Date().toISOString();
export const record = (c: Customer, line: string, kind: LogKind = "note") => {
  c.log = [...c.log, { id: newId(), at: now(), text: line, kind }].slice(-100);
};
export function win(c: Customer) {
  c.stage = "won";
  c.wonAt = now();
  c.followUp = undefined;
  if (c.sequence) c.sequence.paused = true;
}

export function findCustomer(id: string): Customer {
  const found = getState().customers.find((c) => c.id === id);
  if (!found) throw new LlmError("That customer is gone.", 404);
  return found;
}
export function findQuote(id: string): Quote {
  const found = getState().quotes.find((q) => q.id === id);
  if (!found) throw new LlmError("That quote is gone.", 404);
  return found;
}

export async function runSales(input: SalesAction, userId: string): Promise<{ id?: string } | void> {
  const state: State = getState();
  switch (input.type) {
    case "addCustomers": {
      const emails = new Set(state.customers.map((c) => c.email.toLowerCase()).filter(Boolean));
      const hosts = new Set(state.customers.map((c) => normalizeHost(c.link)).filter(Boolean));
      const fresh: Customer[] = [];
      for (const p of input.people) {
        const email = p.email.trim().toLowerCase();
        const link = p.link.trim();
        const host = normalizeHost(link);
        if ((email && emails.has(email)) || (host && hosts.has(host))) continue;
        if (email) emails.add(email);
        if (host) hosts.add(host);
        const at = now();
        fresh.push({
          ...p,
          email,
          link,
          whatsapp: p.whatsapp || undefined,
          social: p.social || undefined,
          mxValid: p.mxValid,
          id: p.id ?? newId(),
          source: input.source,
          stage: input.past ? "won" : "new",
          createdAt: at,
          log: [
            {
              id: newId(),
              at,
              text: input.past ? "Added as a past customer" : input.source === "search" ? "Found by Marcus" : "Added by you",
              kind: "note",
            },
          ],
        });
      }
      if (!fresh.length) throw new LlmError("You already have everyone on that list.", 400);
      if (state.customers.length + fresh.length > 5000) throw new LlmError("That's more than 5,000 customers, the most we can hold.", 400);
      state.customers = [...fresh, ...state.customers];
      return;
    }
    case "saveCustomer": {
      const c = findCustomer(input.id);
      const { stage, value, followUp, email, sequence, draftMessage, whatsapp, social, ...rest } = input.patch;
      Object.assign(c, rest);
      if (email !== undefined) c.email = email.trim().toLowerCase();
      if (whatsapp !== undefined) c.whatsapp = whatsapp || undefined;
      if (social !== undefined) c.social = social || undefined;
      if (value !== undefined) c.value = value ?? undefined;
      if (followUp !== undefined) c.followUp = followUp ?? undefined;
      if (sequence !== undefined) c.sequence = sequence ?? undefined;
      if (draftMessage !== undefined) {
        c.draftMessage = draftMessage
          ? {
              channel: draftMessage.channel,
              subject: draftMessage.subject,
              body: draftMessage.body,
              createdAt: draftMessage.createdAt || now(),
            }
          : undefined;
      }
      if (stage && stage !== c.stage) {
        record(c, `Moved to ${stage}`, "stage");
        if (stage === "won") {
          win(c);
        } else {
          c.stage = stage;
          c.wonAt = undefined;
        }
        if (stage === "lost") {
          c.followUp = undefined;
          if (c.sequence) c.sequence.paused = true;
        }
      }
      return;
    }
    case "bulkCustomers": {
      const idSet = new Set(input.ids);
      if (input.delete) {
        const removedQuotes = state.quotes.filter((q) => idSet.has(q.customerId));
        state.customers = state.customers.filter((c) => !idSet.has(c.id));
        state.quotes = state.quotes.filter((q) => !idSet.has(q.customerId));
        await Promise.all(removedQuotes.map((q) => releaseQuote(q.id, userId)));
        return;
      }
      if (input.stage) {
        for (const c of state.customers) {
          if (!idSet.has(c.id) || c.stage === input.stage) continue;
          record(c, `Moved to ${input.stage}`, "stage");
          if (input.stage === "won") {
            win(c);
          } else {
            c.stage = input.stage;
            c.wonAt = undefined;
          }
          if (input.stage === "lost") {
            c.followUp = undefined;
            if (c.sequence) c.sequence.paused = true;
          }
        }
      }
      return;
    }
    case "deleteCustomer": {
      const removedQuotes = state.quotes.filter((q) => q.customerId === input.id);
      state.customers = state.customers.filter((c) => c.id !== input.id);
      state.quotes = state.quotes.filter((q) => q.customerId !== input.id);
      await Promise.all(removedQuotes.map((q) => releaseQuote(q.id, userId)));
      return;
    }
    case "note":
      return record(findCustomer(input.id), input.text, "note");
    case "contacted": {
      const c = findCustomer(input.id);
      record(c, `You wrote: ${input.text}`, "outreach");
      if (c.stage === "new") c.stage = "talking";
      if (c.stage !== "lost") c.followUp = day(3);
      return;
    }
    case "saveQuote": {
      if (input.quote.customerId) findCustomer(input.quote.customerId);
      const old = state.quotes.find((q) => q.id === input.quote.id);
      if (old && old.status !== "draft") throw new LlmError("This quote has been sent. Press Change it first.", 400);
      if (!old && state.quotes.length >= 2000) throw new LlmError("You've reached 2,000 quotes. Delete some old ones first.", 400);
      const cleanQuote = {
        ...input.quote,
        paymentLink: input.quote.paymentLink || undefined,
        validUntil: input.quote.validUntil || undefined,
      };
      if (old) Object.assign(old, cleanQuote, { updatedAt: now() });
      else state.quotes = [{ ...cleanQuote, status: "draft", createdAt: now(), updatedAt: now() }, ...state.quotes];
      state.currency = input.quote.currency;
      return;
    }
    case "sendQuote": {
      const q = findQuote(input.id);
      if (q.status !== "draft") return;
      if (!q.customerId) throw new LlmError("Pick a customer before sending this quote.", 400);
      const c = findCustomer(q.customerId);
      q.lines = q.lines.filter((l) => l.text);
      if (!q.title || !q.lines.length || total(q) <= 0) throw new LlmError("Give the quote a title and at least one line with a price.", 400);
      if (!(await claimQuote(q.id, userId))) throw new LlmError("That link is taken. Make a new quote.", 409);
      Object.assign(q, { status: "sent", sentAt: now(), updatedAt: now(), openedAt: undefined });
      if (c.stage !== "won") Object.assign(c, { stage: "quoted", value: total(q) });
      c.followUp = day(3);
      record(c, `Quote ready to share: ${q.title}, ${money(total(q), q.currency)}`, "quote");
      return;
    }
    case "reviseQuote": {
      const q = findQuote(input.id);
      if (q.status === "accepted") throw new LlmError("They've accepted this quote, so it can't change. Make a new one for extra work.", 400);
      Object.assign(q, { status: "draft", updatedAt: now(), answeredAt: undefined });
      return;
    }
    case "duplicateQuote": {
      const source = findQuote(input.id);
      if (state.quotes.length >= 2000) throw new LlmError("You've reached 2,000 quotes. Delete some old ones first.", 400);
      const id = crypto.randomUUID();
      const at = now();
      const copy: Quote = {
        id,
        customerId: source.customerId,
        title: source.title ? `${source.title} (copy)`.slice(0, 120) : "Copy",
        intro: source.intro,
        lines: source.lines.map((l) => ({ ...l, id: newId() })),
        note: source.note,
        currency: source.currency,
        paymentLink: source.paymentLink,
        validUntil: source.validUntil,
        status: "draft",
        createdAt: at,
        updatedAt: at,
      };
      state.quotes = [copy, ...state.quotes];
      return { id };
    }
    case "markQuotePaid": {
      const q = findQuote(input.id);
      const at = now();
      q.paidAt = at;
      if (q.status !== "accepted") {
        q.status = "accepted";
        q.answeredAt ||= at;
      }
      q.updatedAt = at;
      const c = state.customers.find((x) => x.id === q.customerId);
      if (c) {
        win(c);
        c.value = state.quotes
          .filter((x) => x.customerId === c.id && x.status === "accepted" && x.currency === q.currency)
          .reduce((sum, x) => sum + total(x), 0);
        record(c, `Marked paid: ${q.title}, ${money(total(q), q.currency)}`, "quote");
      }
      return;
    }
    case "deleteQuote": {
      state.quotes = state.quotes.filter((q) => q.id !== input.id);
      await releaseQuote(input.id, userId);
      return;
    }
  }
}
