import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { withData } from "@/lib/data";
import { fail } from "@/lib/http";
import { emptyState } from "@/lib/state";
import { getState, save } from "@/lib/store";

const s = z.string().trim().max(300);
const body = z.object({
  city: s,
  country: s,
  idea: z.object({ name: s.min(1), pitch: s, offer: s, price: s.default(""), points: z.array(s).max(6).default([]) }),
});

async function handle(req: NextRequest) {
  try {
    const parsed = body.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: "Pick an idea or describe your own." }, { status: 400 });
    const { idea, city, country } = parsed.data;
    const slug = `${idea.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "business"}`;
    const state = getState();
    Object.assign(state, emptyState(), {
      business: { name: idea.name, pitch: idea.pitch, offer: idea.offer, city, country },
      page: {
        slug,
        headline: idea.name,
        subheadline: idea.pitch,
        points: idea.points.length ? idea.points : [idea.offer],
        price: idea.price,
        button: "Get in touch",
        contact: "",
        published: false,
      },
    });
    save();
    return NextResponse.json(state);
  } catch (err) {
    return fail(err);
  }
}

export const POST = withData(handle);
