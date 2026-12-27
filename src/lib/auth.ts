// Who is making this request. Accounts are Netlify Identity; on your own computer you are simply "local".
import { getUser } from "@netlify/identity";
import { hosted } from "./data";

export interface Account {
  id: string;
  email: string;
}

export async function currentUser(): Promise<Account | null> {
  if (!hosted()) return process.env.NODE_ENV === "production" ? null : { id: "local", email: "you@this-computer" };
  const user = await getUser();
  return user ? { id: user.id, email: user.email ?? "" } : null;
}
