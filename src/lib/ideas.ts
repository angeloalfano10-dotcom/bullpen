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

const str = { type: "string" };
const keys = ["name", "pitch", "offer", "price", "firstWeek", "why"] as const;
const item = {
  type: "object",
  properties: { ...Object.fromEntries(keys.map((k) => [k, str])), points: { type: "array", items: str } },
  required: [...keys, "points"],
  additionalProperties: false,
};
const schema = { type: "object", properties: { ideas: { type: "array", items: item } }, required: ["ideas"], additionalProperties: false };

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
      })
    )
    .min(1),
});

export async function findIdeas(input: { likes: string }): Promise<Idea[]> {
  for (let attempt = 1; ; attempt++) {
    const reply = await complete({
      effort: "none",
      maxTokens: 2500,
      schema,
      messages: [
        { role: "system", content: "You suggest small online products one person can start from a chair, mostly simple subscription apps built with AI app builders, sometimes a digital product. No physical services, no visiting people. Plain words, never the words SaaS or MVP. Never invent statistics." },
        {
          role: "user",
          content: `About me: ${input.likes || "nothing in particular"}. Give 3 different and specific ideas, each for a clear group of people. name: 2-4 words. pitch: one sentence on what it is. offer: exactly what the customer gets. price: e.g. "$9 a month". firstWeek: the first thing to do. why: one sentence on who would pay and why. points: 3 short customer benefits for a web page. Keep every string under 140 characters. Variation seed: ${Math.random().toString(36).slice(2, 8)}.`,
        },
      ],
    });
    try {
      const json = reply.text.slice(reply.text.indexOf("{"), reply.text.lastIndexOf("}") + 1);
      return parsed.parse(JSON.parse(json)).ideas.slice(0, 3);
    } catch {
      if (attempt >= 2) throw new LlmError("Could not put ideas together. Please try again.");
    }
  }
}
