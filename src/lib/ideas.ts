import { z } from "zod";
import { IDEA_PROMPT } from "./idea-prompt";
import { complete, LlmError } from "./llm";
import type { Business } from "./state";

/** A suggested business, with the AI's own rating of it. */
export type Idea = Required<Omit<Business, "town" | "country" | "offer">> & { points: string[] };

const texts = ["name", "pitch", "whoBuys", "whatTheyGet", "price", "whyTheyPay", "freeSample", "aiWorkflow", "whereToFind", "messageToSend", "sixtyDayPath", "risk"] as const;
const str = { type: "string" };
const item = {
  type: "object",
  properties: { ...Object.fromEntries(texts.map((k) => [k, str])), points: { type: "array", items: str }, viability: { type: "integer" } },
  required: [...texts, "points", "viability"],
  additionalProperties: false,
};
const schema = { type: "object", properties: { ideas: { type: "array", items: item } }, required: ["ideas"], additionalProperties: false };

// Some models return a list where a sentence was asked for.
const text = z.union([z.string(), z.array(z.string()).transform((a) => a.join(", "))]).catch("");
const parsed = z.object({
  ideas: z
    .array(
      z.object({
        name: z.string().min(1),
        pitch: text,
        whoBuys: text,
        whatTheyGet: text,
        price: text,
        whyTheyPay: text,
        freeSample: text,
        aiWorkflow: text,
        whereToFind: text,
        messageToSend: text,
        sixtyDayPath: text,
        risk: text,
        points: z.array(z.string()).catch([]),
        viability: z.coerce.number().int().min(1).max(10).catch(5),
      })
    )
    .min(1),
});

export async function findIdeas(input: { town: string; country: string; interest: string }): Promise<Idea[]> {
  const prompt = IDEA_PROMPT.replaceAll("{country}", input.country)
    .replaceAll("{town}", input.town)
    .replaceAll("{interest}", input.interest || "(none given)");
  for (let attempt = 1; ; attempt++) {
    const reply = await complete({
      effort: "none",
      maxTokens: 6000,
      schema,
      messages: [
        { role: "system", content: prompt },
        { role: "user", content: `Give me 3 ideas as JSON. Make them different from the obvious first answers. Variation seed: ${Math.random().toString(36).slice(2, 8)}.` },
      ],
    });
    try {
      const json = reply.text.slice(reply.text.indexOf("{"), reply.text.lastIndexOf("}") + 1);
      return parsed.parse(JSON.parse(json)).ideas.slice(0, 3).sort((a, b) => b.viability - a.viability);
    } catch {
      if (attempt >= 2) throw new LlmError("Could not put ideas together. Please try again.");
    }
  }
}
