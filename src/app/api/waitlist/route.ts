import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { fail } from "@/lib/http";
import { joinList } from "@/lib/public";

const body = z.object({ slug: z.string().regex(/^[a-z0-9-]{1,60}$/), email: z.string().trim().toLowerCase().email().max(200), company: z.string().max(0).default("") });

/** Public: a visitor leaves their email on someone's page. "company" is a trap field for bots. */
export async function POST(req: NextRequest) {
  try {
    const parsed = body.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
    if (!(await joinList(parsed.data.slug, parsed.data.email))) return NextResponse.json({ error: "This page isn't taking signups." }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return fail(err);
  }
}
