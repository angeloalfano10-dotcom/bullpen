// Every private route goes through here: it needs an account, and only ever sees that account's data.
import { NextRequest, NextResponse } from "next/server";
import { currentUser, type Account } from "./auth";
import { runWithData } from "./data";
import { fail } from "./http";

export function withUser(handler: (req: NextRequest, user: Account) => Promise<Response>) {
  return async (req: NextRequest): Promise<Response> => {
    try {
      const user = await currentUser();
      if (!user) return NextResponse.json({ error: "Please log in." }, { status: 401 });
      return await runWithData(user.id, req.nextUrl.origin, async () => {
        try {
          return await handler(req, user);
        } catch (err) {
          return fail(err);
        }
      });
    } catch (err) {
      return fail(err);
    }
  };
}
