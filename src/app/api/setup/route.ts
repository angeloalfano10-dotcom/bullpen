import { NextResponse } from "next/server";
import { z } from "zod";
import { withUser } from "@/lib/api";
import { claimSlug } from "@/lib/public";
import { emptyState } from "@/lib/state";
import { getState, save } from "@/lib/store";
import { view } from "@/lib/view";

const s = z.string().trim().max(300);
const body = z.object({
  idea: z.object({ name: s.min(1), pitch: s, offer: s, price: s.default(""), points: z.array(s).max(6).default([]) }),
});

export const POST = withUser(async (req, user) => {
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Pick an idea or describe your own." }, { status: 400 });
  const { idea } = parsed.data;
  const wanted = idea.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "idea";
  const slug = await claimSlug(wanted, user.id);
  const state = getState();
  const { billing, usage } = state;
  Object.assign(state, emptyState(), {
    billing,
    usage,
    business: { name: idea.name, pitch: idea.pitch, offer: idea.offer },
    page: {
      slug,
      headline: idea.name,
      subheadline: idea.pitch,
      points: idea.points.length ? idea.points : [idea.offer],
      price: idea.price,
      button: "Get early access",
      contact: "",
      published: false,
    },
  });
  save();
  return NextResponse.json(view(user));
});
