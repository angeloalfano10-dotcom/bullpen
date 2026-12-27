import { z } from "zod";
import { complete, LlmError } from "./llm";

export interface Idea {
  name: string;
  pitch: string;
  offer: string;
  price: string;
  firstWeek: string;
  why: string;
  points: string[];
}

// What makes an idea worth someone's time. This is the part to edit if the ideas disappoint.
const BAR = `You pick tiny software businesses that one person can actually sell. Most ideas are worthless and you throw them away.

THE ONE RULE: the product must put money in the buyer's pocket, visibly and soon. It does one of these:
- gets them new customers,
- turns enquiries, missed calls or quotes they already get into paid work,
- brings past customers back to buy again,
- sells more to each customer,
- collects money they are owed or have lost.
If it only reminds, tracks, records, organises, documents or saves a bit of admin, it is worthless. Nobody opens their wallet for that. Reject it.

An idea survives only if ALL of these are true:
1. BIG TICKET. One sale for the buyer is worth $300 or more, so a single extra sale pays for months. Think roofers, remodellers, fencing and paving firms, solar, movers, wedding venues, med spas, dentists' cosmetic work, car detail and wrap shops, B2B suppliers, high-priced coaches.
2. PROVEN SPEND. Businesses already pay software, lead sites or agencies for this exact result (for example replying to missed calls, chasing quotes, getting reviews, winning back past customers, ranking in local search, finding leads). You win by doing it for one trade, simpler, cheaper, or set up for them.
3. EASY TO SELL COLD. One person can find 100 of these buyers on a map or public list and show each something about THEIR OWN business that is losing money right now.
4. PRICE. $49 to $299 a month, so 5 to 20 customers already make $1,000 a month.
5. BUILDABLE. A first version in two weeks with an AI app builder and off-the-shelf services. No marketplace, hardware, scraping behind logins, legal, medical or investment advice, holding other people's money, or spam.

Everything is done sitting down. Write in plain English only. Never write SaaS or MVP. Never invent statistics, company names or quotes.`;

const str = { type: "string" };
const num = { type: "integer" };
const keys = ["name", "pitch", "offer", "price", "firstWeek", "why"] as const;
const marks = ["money", "proven", "ticket", "sellable", "simple"] as const;
const item = {
  type: "object",
  properties: {
    ...Object.fromEntries(keys.map((k) => [k, str])),
    points: { type: "array", items: str },
    ...Object.fromEntries(marks.map((k) => [k, num])),
  },
  required: [...keys, "points", ...marks],
  additionalProperties: false,
};
const schema = { type: "object", properties: { ideas: { type: "array", items: item } }, required: ["ideas"], additionalProperties: false };

const mark = z.number().catch(0);
const parsed = z.object({
  ideas: z
    .array(
      z.object({
        name: z.string().min(1),
        pitch: z.string().catch(""),
        offer: z.string().catch(""),
        price: z.string().catch(""),
        firstWeek: z.string().catch(""),
        why: z.string().catch(""),
        points: z.array(z.string()).catch([]),
        money: mark,
        proven: mark,
        ticket: mark,
        sellable: mark,
        simple: mark,
      })
    )
    .min(1),
});

/** Nice-to-have tools slip through now and then, so they are refused here as well. */
const WEAK = /remind|tracker|\blog\b|checklist|record|nudge|watch|organi[sz]|journal|planner/i;

/** Keeps only ideas with no weak mark, best first. */
function best(ideas: z.infer<typeof parsed>["ideas"]): Idea[] {
  const total = (i: (typeof ideas)[number]) => marks.reduce((sum, k) => sum + i[k], 0);
  const usable = ideas.filter((i) => !WEAK.test(`${i.name} ${i.pitch}`) && !/[\u0370-\u1fff\u3040-\ud7af]/.test(JSON.stringify(i)));
  const ranked = [...(usable.length ? usable : ideas)].sort((a, b) => total(b) - total(a));
  const strong = ranked.filter((i) => marks.every((k) => i[k] >= 3) && Number(i.price.match(/\d+/)?.[0] ?? 0) >= 49);
  return (strong.length >= 3 ? strong : ranked).slice(0, 3).map(({ money, proven, ticket, sellable, simple, ...idea }) => idea);
}

export async function findIdeas(input: { likes: string }): Promise<Idea[]> {
  for (let attempt = 1; ; attempt++) {
    const reply = await complete({
      effort: "none",
      maxTokens: 4000,
      schema,
      messages: [
        { role: "system", content: BAR },
        {
          role: "user",
          content: `${input.likes ? `The founder knows or likes: ${input.likes}. Find businesses with big sales connected to that world. Never suggest selling to hobbyists or volunteers.` : "Pick varied kinds of business."}

Think of many candidates, discard the weak ones, and return your 6 strongest. Mark each honestly from 1 to 5 for money, proven, ticket, sellable and simple.
name: 2-3 plain words that sound like it makes money. pitch: under 90 characters: who gets paid more and how, clear to a 14 year old. offer: what the buyer gets. price: like "$99 a month". why: the break-even in one sentence, such as "One extra $2,000 job pays for a year." firstWeek: how to get one business to pay before building. points: 3 buyer benefits of at most 6 words each. Keep every string under 140 characters. Variation seed: ${Math.random().toString(36).slice(2, 8)}.`,
        },
      ],
    });
    try {
      const json = reply.text.slice(reply.text.indexOf("{"), reply.text.lastIndexOf("}") + 1);
      return best(parsed.parse(JSON.parse(json)).ideas);
    } catch {
      if (attempt >= 2) throw new LlmError("Could not put ideas together. Please try again.");
    }
  }
}
