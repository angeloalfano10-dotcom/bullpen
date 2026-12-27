import { NextResponse } from "next/server";
import { z } from "zod";
import { withUser } from "@/lib/api";
import { spend } from "@/lib/billing";
import { commit } from "@/lib/data";
import { GOALS } from "@/lib/goals";
import { requireKey } from "@/lib/llm";
import { writePlan } from "@/lib/plan";
import { claimSlug } from "@/lib/public";
import { checkSite } from "@/lib/site-check";
import { emptyState } from "@/lib/state";
import { getState, save } from "@/lib/store";
import { view } from "@/lib/view";

const body = z.object({ url: z.string().trim().max(300).default(""), about: z.string().trim().max(1500).default(""), goal: z.enum(GOALS) }).refine((b) => b.url || b.about.length >= 10);

/** Reads the business and writes its plan. Replaces the old plan, but keeps the page address and signups. */
export const POST = withUser(async (req, user) => {
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Give us your website, or a sentence or two about your business." }, { status: 400 });
  const { url, about, goal } = parsed.data;
  requireKey();
  // Read the site first, so a mistyped address doesn't use up an AI action.
  const site = url ? await checkSite(url) : null;
  await spend();

  // Netlify drops a request that sends nothing for about 30 seconds, so send blank space
  // (ignored by JSON) until the answer is ready.
  const encoder = new TextEncoder();
  let timer: ReturnType<typeof setInterval>;
  return new Response(
    new ReadableStream({
      async start(controller) {
        const send = (value: string) => {
          try {
            controller.enqueue(encoder.encode(value));
          } catch {
            // The browser left; still finish and save.
          }
        };
        send(" ");
        timer = setInterval(() => send(" "), 3000);
        let result: unknown;
        try {
          const plan = await writePlan({ about, goal, site });
          const wanted = plan.business.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "business";
          const old = getState();
          const slug = old.page?.published ? old.page.slug : await claimSlug(wanted, user.id);
          const state = getState();
          const { billing, usage, signups } = state;
          Object.assign(state, emptyState(), {
            billing,
            usage,
            signups,
            business: plan.business,
            fixes: plan.fixes,
            page: { ...plan.page, slug, contact: "", published: false },
            site: site ? { ...site.check, text: site.text, history: [{ at: new Date().toISOString(), score: site.check.score }] } : null,
          });
          save();
          await commit();
          result = view(user);
        } catch (err) {
          result = { error: err instanceof Error ? err.message : "We couldn't finish your plan. Please try again." };
        }
        clearInterval(timer);
        send(JSON.stringify(result));
        try {
          controller.close();
        } catch {}
      },
      cancel: () => clearInterval(timer),
    }),
    { headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } }
  );
});
