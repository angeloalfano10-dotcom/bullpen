// Outbound email delivery via Resend REST API with header-injection guard, global suppression, and RFC 8058 one-click unsubscribe.
import crypto from "node:crypto";
import { currentOwnerKey, isEmailSuppressed, isGloballySuppressed, linkProviderEmail } from "./data";
import { day } from "./money";
import type { EmailReadiness, OutboxEntry } from "./state";

const RESEND_URL = "https://api.resend.com/emails";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const stripHeaderCrlf = (s: string) => s.replace(/[\r\n]+/g, " ").trim();

function extractAddress(raw: string): string {
  const angle = raw.match(/<([^>]+)>/);
  return stripHeaderCrlf(angle ? angle[1] : raw).toLowerCase();
}

/** Verifies both RESEND_API_KEY and a real verified EMAIL_FROM (rejecting onboarding@resend.dev). */
export function emailReadiness(): EmailReadiness {
  const key = process.env.RESEND_API_KEY?.trim();
  const hasResendKey = Boolean(key);
  if (!hasResendKey) {
    return { ready: false, hasResendKey: false, reason: "Add RESEND_API_KEY and a verified EMAIL_FROM domain in Netlify to send emails directly." };
  }
  const rawFrom = process.env.EMAIL_FROM?.trim();
  if (!rawFrom) {
    return { ready: false, hasResendKey: true, reason: "Set EMAIL_FROM to a verified sender on your domain (e.g. hello@yourdomain.com) in Netlify." };
  }
  const addr = extractAddress(rawFrom);
  if (!EMAIL_RE.test(addr)) {
    return { ready: false, hasResendKey: true, from: rawFrom, reason: "EMAIL_FROM is not a valid email address." };
  }
  if (addr === "onboarding@resend.dev" || addr.endsWith("@resend.dev")) {
    return {
      ready: false,
      hasResendKey: true,
      from: addr,
      reason: "onboarding@resend.dev is sandbox-only and cannot deliver to external buyers. Verify your own domain in Resend and update EMAIL_FROM.",
    };
  }
  return { ready: true, hasResendKey: true, from: addr };
}

export const emailConfigured = (): boolean => emailReadiness().ready;

/** Counts outbound business emails (excluding owner alerts) sent today. */
export function sentTodayCount(outbox: OutboxEntry[]): number {
  const today = day();
  return outbox.filter((e) => e.status === "sent" && e.mode !== "notification" && e.sentAt.slice(0, 10) === today).length;
}

const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

function linkify(escaped: string): string {
  return escaped.replace(/(https?:\/\/[^\s<]+)/g, (rawUrl) => {
    const m = rawUrl.match(/^(.*?)([.,);:!?]+)$/);
    const url = m ? m[1] : rawUrl;
    const tail = m ? m[2] : "";
    return `<a href="${url}" style="color:#1d4ed8;text-decoration:underline;">${url}</a>${tail}`;
  });
}

function toPlainHtml(text: string, footerNote?: string, unsubUrl?: string): string {
  const blocks = text
    .trim()
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 14px;line-height:1.58;">${linkify(escapeHtml(p)).replace(/\n/g, "<br/>")}</p>`)
    .join("");
  const unsubLink = unsubUrl
    ? ` <a href="${escapeHtml(unsubUrl)}" style="color:#71717a;text-decoration:underline;">Unsubscribe</a>`
    : "";
  const footer =
    footerNote || unsubUrl
      ? `<p style="margin:22px 0 0;padding-top:12px;border-top:1px solid #e4e4e7;font-size:12px;color:#71717a;">${escapeHtml(footerNote ?? "")}${unsubLink}</p>`
      : "";
  return `<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:15px;color:#18181b;max-width:600px;">${blocks}${footer}</div>`;
}

function buildFromHeader(fromName?: string, allowSandboxForOwner = false): string {
  const raw = process.env.EMAIL_FROM?.trim() || (allowSandboxForOwner ? "onboarding@resend.dev" : "");
  const addr = extractAddress(raw);
  const cleanName = stripHeaderCrlf(fromName ?? "").replace(/["<>]/g, "").slice(0, 80);
  if (cleanName && addr) return `${cleanName} <${addr}>`;
  return stripHeaderCrlf(raw);
}

// --- RFC 8058 HMAC-Signed One-Click Unsubscribe Tokens ---
function unsubSecret(): string {
  return process.env.INTERNAL_RUN_SECRET?.trim() || process.env.RESEND_API_KEY?.trim() || process.env.OPENROUTER_API_KEY?.trim() || "bullpen-unsub";
}

export function signUnsubscribeToken(email: string, ownerKey = ""): string {
  const cleanEmail = stripHeaderCrlf(email).toLowerCase();
  const payload = Buffer.from(JSON.stringify({ e: cleanEmail, o: ownerKey || undefined }), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", unsubSecret()).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

export function verifyUnsubscribeToken(token: string): { email: string; ownerKey?: string } | null {
  const dot = token.indexOf(".");
  if (dot <= 0) return null;
  const payload = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const expected = crypto.createHmac("sha256", unsubSecret()).update(payload).digest("base64url");
  const a = Buffer.from(sig, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { e?: string; o?: string };
    if (!parsed.e || !EMAIL_RE.test(parsed.e)) return null;
    return { email: parsed.e.toLowerCase(), ownerKey: parsed.o };
  } catch {
    return null;
  }
}

export interface SendEmailResult {
  ok: boolean;
  id?: string;
  simulated?: boolean;
  suppressed?: boolean;
  error?: string;
}

export async function sendBusinessEmail(opts: {
  to: string;
  subject: string;
  text: string;
  fromName?: string;
  replyTo?: string;
  cold?: boolean;
  allowSandbox?: boolean;
}): Promise<SendEmailResult> {
  const to = stripHeaderCrlf(opts.to).toLowerCase();
  if (!EMAIL_RE.test(to)) return { ok: false, error: "Invalid recipient email address." };

  if (isEmailSuppressed(to) || (await isGloballySuppressed(to))) {
    return { ok: false, suppressed: true, error: `${to} previously bounced or unsubscribed and is suppressed.` };
  }

  const readiness = emailReadiness();
  if (!readiness.ready) {
    if (!(opts.allowSandbox && readiness.hasResendKey)) {
      return { ok: false, simulated: true, error: readiness.reason || "Email sending is not configured yet." };
    }
  }

  const ownerKey = currentOwnerKey();
  const baseUrl = process.env.URL?.trim()?.replace(/\/$/, "");
  const unsubUrl = opts.cold && baseUrl ? `${baseUrl}/api/unsubscribe?token=${encodeURIComponent(signUnsubscribeToken(to, ownerKey))}` : undefined;
  const footerNote = opts.cold ? 'Not relevant? Reply "no thanks" and I will not follow up again.' : undefined;
  const textBody = footerNote
    ? `${opts.text.trim()}\n\n--\n${footerNote}${unsubUrl ? `\nUnsubscribe: ${unsubUrl}` : ""}`
    : opts.text.trim();

  const replyTo = opts.replyTo ? stripHeaderCrlf(opts.replyTo) : undefined;
  const subject = stripHeaderCrlf(opts.subject).slice(0, 200) || "Quick note";

  const payload: Record<string, unknown> = {
    from: buildFromHeader(opts.fromName, Boolean(opts.allowSandbox)),
    to: [to],
    subject,
    text: textBody,
    html: toPlainHtml(opts.text, footerNote, unsubUrl),
  };
  if (replyTo && EMAIL_RE.test(replyTo)) payload.reply_to = replyTo;
  if (unsubUrl) {
    payload.headers = {
      "List-Unsubscribe": `<${unsubUrl}>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    };
  }

  try {
    const res = await fetch(RESEND_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY!.trim()}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(12_000),
    });
    const data = (await res.json().catch(() => null)) as { id?: string; message?: string; error?: string } | null;
    if (!res.ok) {
      return { ok: false, error: data?.message || data?.error || `Email delivery failed (${res.status}).` };
    }
    if (data?.id) void linkProviderEmail(data.id, ownerKey);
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
    const to = stripHeaderCrlf(opts.to).toLowerCase();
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
        subject: stripHeaderCrlf(opts.subject).slice(0, 200),
        text,
        html,
      }),
      signal: AbortSignal.timeout(5_000),
    });
    return res.ok;
  } catch {
    return false;
  }
}
