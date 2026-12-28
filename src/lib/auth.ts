// Who is making this request. Accounts are Netlify Identity; on your own computer you are simply "local".
import { getUser } from "@netlify/identity";
import { hosted } from "./data";

export interface Account {
  id: string;
  email: string;
  emailVerified?: boolean;
}

export async function currentUser(): Promise<Account | null> {
  if (!hosted()) return process.env.NODE_ENV === "production" ? null : { id: "local", email: "you@this-computer", emailVerified: true };
  const user = (await getUser()) as (Awaited<ReturnType<typeof getUser>> & { confirmed_at?: string; email_confirmed_at?: string }) | null;
  if (!user) return null;
  return {
    id: user.id,
    email: user.email ?? "",
    emailVerified: Boolean(user.confirmed_at || user.email_confirmed_at),
  };
}
