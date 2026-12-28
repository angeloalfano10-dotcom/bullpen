// Amounts, dates, URL/phone normalization, CSV escaping, and quote totals, shared by server and browser.
import type { Quote, State } from "./state";

export const CURRENCIES = ["USD", "EUR", "GBP", "CAD", "AUD", "NZD", "CHF", "SEK", "NOK", "DKK", "PLN", "INR", "PHP", "BRL", "MXN", "ZAR", "AED", "SGD"] as const;

export const money = (amount: number, currency: string) =>
  new Intl.NumberFormat("en", { style: "currency", currency, minimumFractionDigits: Number.isInteger(amount) ? 0 : 2 }).format(amount);

/** Added up in cents, so 0.1 + 0.2 stays 0.3. */
export const total = (quote: Pick<Quote, "lines">) => quote.lines.reduce((sum, l) => sum + Math.round(l.price * 100) * l.qty, 0) / 100;

/** Today, or some days from now, as 2026-12-31 in the local time zone. */
export function day(offset = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export const niceDay = (value: string) => {
  const date = new Date(value.length === 10 ? `${value}T12:00` : value);
  return date.toLocaleDateString("en", { day: "numeric", month: "short", ...(date.getFullYear() === new Date().getFullYear() ? {} : { year: "numeric" }) });
};

/** Lowercase hostname without leading "www.", or empty string if unparseable. */
export function normalizeHost(raw?: string): string {
  const s = (raw ?? "").trim();
  if (!s) return "";
  try {
    const u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`);
    return u.hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return "";
  }
}

/** Extracts digits-only WhatsApp number if at least 7 digits exist, otherwise empty string. */
export function whatsappNumber(raw?: string): string {
  const s = (raw ?? "").trim();
  if (!s) return "";
  const waMatch = s.match(/wa\.me\/(\d{7,16})/i) || s.match(/[?&]phone=(\d{7,16})/i);
  if (waMatch) return waMatch[1];
  const digits = s.replace(/\D/g, "");
  return digits.length >= 7 && digits.length <= 16 ? digits : "";
}

/** Formula-injection-safe CSV cell serializer (neutralizes leading =, +, -, @, tab, CR). */
export function csvSafe(value: unknown): string {
  let s = value === null || value === undefined ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

export function totals(state: Pick<State, "customers" | "quotes" | "visits" | "currency">) {
  const month = day().slice(0, 7);
  const week = day(-6);
  const mine = state.quotes.filter((q) => q.currency === state.currency);
  const accepted = mine.filter((q) => q.status === "accepted");
  // Accepted quotes, plus sales marked by hand for people who never had a quote.
  const byHand = state.customers.filter((c) => c.stage === "won" && c.wonAt?.startsWith(month) && !accepted.some((q) => q.customerId === c.id));
  return {
    waiting: mine.filter((q) => q.status === "sent").reduce((n, q) => n + total(q), 0),
    won: accepted.filter((q) => q.answeredAt?.startsWith(month)).reduce((n, q) => n + total(q), 0) + byHand.reduce((n, c) => n + (c.value ?? 0), 0),
    visits: Object.entries(state.visits).filter(([d]) => d >= week).reduce((n, [, v]) => n + v.count, 0),
  };
}
