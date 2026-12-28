import { NextResponse } from "next/server";
import { recoverStaleRuns } from "@/lib/ai";
import { withUser } from "@/lib/api";
import { syncBilling } from "@/lib/billing";
import { currentWorkspaceId, listWorkspaces } from "@/lib/data";
import { readFunnel, readVisits } from "@/lib/public";
import { view } from "@/lib/view";

export const dynamic = "force-dynamic";

export const GET = withUser(async (req, user) => {
  await syncBilling(req.nextUrl.searchParams.has("fresh"));
  recoverStaleRuns();
  const wsId = currentWorkspaceId();
  const [visits, workspaces, funnel] = await Promise.all([
    readVisits(user.id, 30, wsId),
    listWorkspaces(user.id, wsId),
    readFunnel(user.id, wsId),
  ]);
  return NextResponse.json(view(user, visits, workspaces, funnel));
});
