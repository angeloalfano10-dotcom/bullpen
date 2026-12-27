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
const BAR = `You are a hard-nosed investor in tiny software businesses run by one person. Most ideas are bad and you throw them away.

An idea is only worth building if ALL of these are true:
1. PAIN. The problem loses the buyer money, customers or several hours, and comes back every week or month. "Nice to have" fails.
2. ALREADY PAYING. The buyer spends money or paid staff time on it today. Prefer businesses and self-employed earners over consumers, who rarely pay monthly and cancel fast.
3. NARROW. One job for one kind of buyer you can name precisely (for example "mobile dog groomers", not "small businesses"). It wins because big tools are too broad, too costly or ignore this buyer.
4. REACHABLE. These buyers gather in online places or public lists, so one person can contact 100 of them this month without paying for adverts.
5. MONEY. $19 to $99 a month, so that 20 to 60 customers make at least $1,000 a month. The buyer can see it pays for itself.
6. SMALL. One person with an AI app builder can ship a working first version in two weeks. No marketplace, no app that needs many users to be useful, no hardware, no approval from another company, no scraping, no medical, legal or investment advice, no handling other people's money, nothing where a wrong answer breaks the law (right-to-work checks, wage rules, safety certification).
7. NOT ALREADY SOLVED. It is not something typing into a free chatbot does, and not a feature the buyer's usual software already includes.
8. TESTABLE. Demand can be checked in one week, before building, by asking buyers to pay or join a list.

Automatically reject: habit trackers, to-do lists, meal planners, journaling, generic AI writers or caption generators, resume builders, link-in-bio pages, newsletters, template shops, job boards, social schedulers, generic booking or invoicing apps, and anything for "everyone".

Good ideas are usually dull: chasing a missing document, proving work was done, not missing a renewal date, turning a messy job into something a client will pay faster.

Everything is done sitting down. Write in plain English only. Never write SaaS or MVP. Never invent statistics, company names or quotes.`;

const str = { type: "string" };
const num = { type: "integer" };
const keys = ["name", "pitch", "offer", "price", "firstWeek", "why"] as const;
const marks = ["pain", "paying", "reach", "simple", "unsolved"] as const;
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
        pain: mark,
        paying: mark,
        reach: mark,
        simple: mark,
        unsolved: mark,
      })
    )
    .min(1),
});

/** Keeps only ideas with no weak mark, best first. */
function best(ideas: z.infer<typeof parsed>["ideas"]): Idea[] {
  const total = (i: (typeof ideas)[number]) => marks.reduce((sum, k) => sum + i[k], 0);
  const english = ideas.filter((i) => !/[\u0370-\u1fff\u3040-\ud7af]/.test(JSON.stringify(i)));
  const ranked = [...(english.length ? english : ideas)].sort((a, b) => total(b) - total(a));
  const strong = ranked.filter((i) => marks.every((k) => i[k] >= 3) && Number(i.price.match(/\d+/)?.[0] ?? 0) >= 19);
  return (strong.length >= 3 ? strong : ranked).slice(0, 3).map(({ pain, paying, reach, simple, unsolved, ...idea }) => idea);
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
          content: `${input.likes ? `The founder knows or likes: ${input.likes}. Find buyers connected to that world, especially people who earn money in it.` : "Pick varied, overlooked kinds of buyer."}

Think of many candidates, discard the weak ones, and return your 6 strongest. Mark each honestly from 1 (weak) to 5 (strong) for pain, paying, reach, simple and unsolved.
name: 2-3 plain words. pitch: under 90 characters, what it does and for whom, clear to a 14 year old. offer: what the buyer gets. price: like "$29 a month". firstWeek: one concrete way to check people will pay. why: what they lose or spend today without it. points: 3 buyer benefits of at most 6 words each. Keep every string under 140 characters. Variation seed: ${Math.random().toString(36).slice(2, 8)}.`,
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
