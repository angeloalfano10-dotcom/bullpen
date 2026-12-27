import { NextResponse } from "next/server";
import { z } from "zod";
import { spend } from "@/lib/billing";
import { slowly, withUser } from "@/lib/api";
import { commit } from "@/lib/data";
import { GOALS } from "@/lib/goals";
import { requireKey } from "@/lib/llm";
import { writePlan } from "@/lib/plan";
import { claimSlug } from "@/lib/public";
import { checkSite } from "@/lib/site-check";
import { emptyState } from "@/lib/state";
import { getState, save } from "@/lib/store";
import { view } from "@/lib/view";

const body = z.object({ url: z.string().trim().max(300).default(""), about: z.string().trim().max(1500).default(""), hard: z.string().trim().max(1000).default(""), goal: z.enum(GOALS) }).refine((b) => b.url || b.about.length >= 10);

/** Reads the business and writes its plan. Replaces the old plan, but keeps customers, quotes and the page address. */
export const POST = withUser(async (req, user) => {
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Give us your website, or a sentence or two about your business." }, { status: 400 });
  const { url, about, goal, hard } = parsed.data;
  requireKey();
  // Read the site first, so a mistyped address doesn't use up an AI action.
  const site = url ? await checkSite(url) : null;
  await spend();

  return slowly(async () => {
    const plan = await writePlan({ about, goal, hard, site });
    const wanted = plan.business.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "business";
    const old = getState();
    const slug = old.page?.published ? old.page.slug : await claimSlug(wanted, user.id);
    const state = getState();
    const { billing, usage, customers, quotes, visits, currency } = state;
    Object.assign(state, emptyState(), {
      billing,
      usage,
      customers,
      quotes,
      visits,
      currency,
      business: plan.business,
      fixes: plan.fixes,
      // A page that is already live stays as it is.
      page: old.page?.published ? old.page : { ...plan.page, slug, contact: old.page?.contact ?? "", published: false },
      site: site ? { ...site.check, text: site.text, history: [{ at: new Date().toISOString(), score: site.check.score }] } : null,
    });
    save();
    await commit();
    return view(user);
  });
});
