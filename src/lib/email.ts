// Outbound email delivery via Resend REST API (zero extra npm dependencies). Server only.
import { day } from "./money";
import type { OutboxEntry } from "./state";

const RESEND_URL = "https://api.resend.com/emails";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const emailConfigured = (): boolean => Boolean(process.env.RESEND_API_KEY?.trim());

/** Counts outbound business emails (excluding owner alerts) sent today. */
export function sentTodayCount(outbox: OutboxEntry[]): number {
  const today = day();
  return outbox.filter((e) => e.status === "sent" && e.mode !== "notification" && e.sentAt.slice(0, 10) === today).length;
}

const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

function linkify(escaped: string): string {
  return escaped.replace(/(https?:\/\/[^\s<]+)/g, (url) => `<a href="${url}" style="color:#1d4ed8;text-decoration:underline;">${url}</a>`);
}

function toPlainHtml(text: string): string {
  const blocks = text
    .trim()
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 14px;line-height:1.58;">${linkify(escapeHtml(p)).replace(/\n/g, "<br/>")}</p>`)
    .join("");
  return `<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:15px;color:#18181b;max-width:600px;">${blocks}</div>`;
}

function buildFromHeader(fromName?: string): string {
  const raw = process.env.EMAIL_FROM?.trim() || "onboarding@resend.dev";
  const angle = raw.match(/<([^>]+)>/);
  const addr = angle ? angle[1].trim() : raw;
  const cleanName = (fromName ?? "").replace(/[\r\n"<>]/g, "").trim().slice(0, 80);
  if (cleanName) return `${cleanName} <${addr}>`;
  return raw;
}

export interface SendEmailResult {
  ok: boolean;
  id?: string;
  simulated?: boolean;
  error?: string;
}

export async function sendBusinessEmail(opts: {
  to: string;
  subject: string;
  text: string;
  fromName?: string;
  replyTo?: string;
}): Promise<SendEmailResult> {
  const to = opts.to.trim();
  if (!EMAIL_RE.test(to)) return { ok: false, error: "Invalid recipient email address." };
  if (!emailConfigured()) {
    return { ok: false, simulated: true, error: "Set RESEND_API_KEY to send emails directly from Bullpen." };
  }

  const replyTo = opts.replyTo?.trim();
  const payload: Record<string, unknown> = {
    from: buildFromHeader(opts.fromName),
    to: [to],
    subject: opts.subject.trim().slice(0, 200) || "Quick note",
    text: opts.text.trim(),
    html: toPlainHtml(opts.text),
  };
  if (replyTo && EMAIL_RE.test(replyTo)) payload.reply_to = replyTo;

  try {
    const res = await fetch(RESEND_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY!.trim()}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(15_000),
    });
    const data = (await res.json().catch(() => null)) as { id?: string; message?: string; error?: string } | null;
    if (!res.ok) {
      return { ok: false, error: data?.message || data?.error || `Email delivery failed (${res.status}).` };
    }
    return { ok: true, id: data?.id };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Could not reach email service." };
  }
}

/** Fail-safe notification email to the business owner (enquiries, accepted quotes, morning briefing). Never throws. */
export async function sendOwnerNotification(opts: {
  to: string;
  subject: string;
  heading: string;
  lines: string[];
  actionUrl?: string;
  actionLabel?: string;
}): Promise<boolean> {
  try {
    const to = opts.to.trim();
    if (!emailConfigured() || !EMAIL_RE.test(to)) return false;

    const cleanLines = opts.lines.filter(Boolean);
    const text = [opts.heading, "", ...cleanLines, opts.actionUrl ? `\n${opts.actionLabel || "Open in Bullpen"}: ${opts.actionUrl}` : ""]
      .filter((l, i, arr) => l !== "" || (i > 0 && arr[i - 1] !== ""))
      .join("\n");

    const htmlLines = cleanLines
      .map((l) => `<p style="margin:0 0 10px;line-height:1.55;color:#27272a;">${linkify(escapeHtml(l))}</p>`)
      .join("");
    const cta = opts.actionUrl
      ? `<p style="margin:20px 0 0;"><a href="${escapeHtml(opts.actionUrl)}" style="display:inline-block;padding:10px 18px;background:#18181b;color:#ffffff;text-decoration:none;border-radius:6px;font-weight:500;font-size:14px;">${escapeHtml(opts.actionLabel || "Open in Bullpen")}</a></p>`
      : "";
    const html = `<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;max-width:560px;padding:20px;border:1px solid #e4e4e7;border-radius:10px;background:#ffffff;"><h2 style="margin:0 0 14px;font-size:19px;color:#09090b;font-weight:600;">${escapeHtml(opts.heading)}</h2>${htmlLines}${cta}</div>`;

    const res = await fetch(RESEND_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY!.trim()}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: buildFromHeader("Bullpen"),
        to: [to],
        subject: opts.subject.trim().slice(0, 200),
        text,
        html,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    return res.ok;
  } catch {
    return false;
  }
}
