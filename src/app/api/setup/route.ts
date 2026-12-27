import { NextResponse } from "next/server";
import { z } from "zod";
import { withUser } from "@/lib/api";
import { claimSlug } from "@/lib/public";
import { emptyState } from "@/lib/state";
import { getState, save } from "@/lib/store";
import { view } from "@/lib/view";

const s = z.string().trim().max(900);
const body = z.object({
  town: s.default(""),
  country: s.default(""),
  idea: z.object({
    name: s.min(1),
    pitch: s,
    price: s,
    points: z.array(s).max(6).default([]),
    whoBuys: s,
    whatTheyGet: s,
    whyTheyPay: s,
    freeSample: s,
    aiWorkflow: s,
    whereToFind: s,
    messageToSend: s,
    sixtyDayPath: s,
    risk: s,
    viability: z.number().int().min(1).max(10),
  }),
});

export const POST = withUser(async (req, user) => {
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Pick one of the ideas." }, { status: 400 });
  const { idea, town, country } = parsed.data;
  const { points, ...details } = idea;
  const wanted = idea.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "idea";
  const slug = await claimSlug(wanted, user.id);
  const state = getState();
  const { billing, usage } = state;
  Object.assign(state, emptyState(), {
    billing,
    usage,
    business: { ...details, offer: idea.whatTheyGet, town, country },
    page: {
      slug,
      headline: idea.name,
      subheadline: idea.pitch,
      points: points.length ? points : [idea.whatTheyGet],
      price: idea.price,
      button: "Get a free sample",
      contact: "",
      published: false,
    },
  });
  save();
  return NextResponse.json(view(user));
});
