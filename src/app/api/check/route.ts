import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { fail } from "@/lib/http";
import { checkSite } from "@/lib/site-check";

const body = z.object({ url: z.string().trim().min(3).max(300) });

/** Public: the free check on the front page. Costs nothing to run, and only ever returns the findings. */
export async function POST(req: NextRequest) {
  try {
    const parsed = body.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: "Type your website address." }, { status: 400 });
    return NextResponse.json((await checkSite(parsed.data.url)).check);
  } catch (err) {
    return fail(err);
  }
}
