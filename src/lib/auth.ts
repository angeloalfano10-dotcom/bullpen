// Who is making this request. Accounts are Netlify Identity; on your own computer you are simply "local".
import { getUser } from "@netlify/identity";
import { hosted } from "./data";

export interface Account {
  id: string;
  email: string;
  emailVerified?: boolean;
  unlimited?: boolean;
}

const DEFAULT_UNLIMITED_EMAILS = ["angeloalfano10@gmail.com"];

export function isUnlimitedEmail(email?: string, emailVerified?: boolean): boolean {
  const normalized = (email ?? "").trim().toLowerCase();
  if (!normalized) return false;
  if (hosted() && !emailVerified) return false;
  const envList = (process.env.UNLIMITED_EMAILS ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  return DEFAULT_UNLIMITED_EMAILS.includes(normalized) || envList.includes(normalized);
}

export async function currentUser(): Promise<Account | null> {
  if (!hosted()) {
    return process.env.NODE_ENV === "production"
      ? null
      : { id: "local", email: "you@this-computer", emailVerified: true, unlimited: true };
  }
  const user = (await getUser()) as (Awaited<ReturnType<typeof getUser>> & { confirmed_at?: string; email_confirmed_at?: string }) | null;
  if (!user) return null;
  const email = user.email ?? "";
  const emailVerified = Boolean(user.confirmed_at || user.email_confirmed_at);
  return {
    id: user.id,
    email,
    emailVerified,
    unlimited: isUnlimitedEmail(email, emailVerified),
  };
}
