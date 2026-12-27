import { NextResponse } from "next/server";
import { recoverStaleRuns } from "@/lib/ai";
import { withUser } from "@/lib/api";
import { syncBilling } from "@/lib/billing";
import { readVisits } from "@/lib/public";
import { view } from "@/lib/view";

export const dynamic = "force-dynamic";

export const GET = withUser(async (req, user) => {
  await syncBilling(req.nextUrl.searchParams.has("fresh"));
  recoverStaleRuns();
  const visits = await readVisits(user.id);
  return NextResponse.json(view(user, visits));
});
