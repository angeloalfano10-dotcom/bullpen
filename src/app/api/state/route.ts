import { NextRequest, NextResponse } from "next/server";
import { recoverStaleRuns } from "@/lib/ai";
import { withData } from "@/lib/data";
import { fail } from "@/lib/http";
import { getState } from "@/lib/store";

export const dynamic = "force-dynamic";

async function handle(_req: NextRequest) {
  try {
    recoverStaleRuns();
    return NextResponse.json(getState());
  } catch (err) {
    return fail(err);
  }
}

export const GET = withData(handle);
