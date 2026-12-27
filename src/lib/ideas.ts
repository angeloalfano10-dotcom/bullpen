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

// Work that ends in a finished thing a chat window cannot hand over. Three are drawn each time.
const KINDS = [
  "short vertical videos edited from the business's own photos and clips",
  "a live one-page website with a booking or contact button",
  "retouched product, food or before-and-after photos with clean new backgrounds",
  "a slideshow of offers and prices made to play on a screen inside the shop",
  "a website helper that answers customer questions, set up with a ready-made builder",
  "an online order or enquiry page reached by a printed QR code",
  "print-ready shop signs, window graphics and table cards",
  "a logo refresh with a matching set of branded designs",
  "an online catalogue or small shop listing the business's products",
  "narrated promo or how-to videos using an AI voice",
  "animated adverts made from still photos",
  "loyalty card and gift voucher designs (files only, the business prints them)",
  "a photo gallery website showing the business's finished work",
  "packaging, label and sticker design files (the business prints them)",
];

/** Free-chatbot jobs that slip through anyway. */
const BANNED = /google (business|listing|profile|map)|maps (listing|profile)|caption|whatsapp (message|repl)|review repl|facebook (page )?(upkeep|post)|social (media )?post/i;

export async function findIdeas(input: { town: string; country: string; interest: string; avoid: string[] }): Promise<Idea[]> {
  const prompt = IDEA_PROMPT.replaceAll("{country}", input.country)
    .replaceAll("{town}", input.town)
    .replaceAll("{interest}", input.interest || "(none given)")
    .replaceAll("{avoid}", input.avoid.join(", ") || "nothing yet");
  for (let attempt = 1; ; attempt++) {
    const types = [...KINDS].sort(() => Math.random() - 0.5).slice(0, 3);
    const reply = await complete({
      effort: "none",
      maxTokens: 6000,
      schema,
      messages: [
        { role: "system", content: prompt.replaceAll("{types}", types.map((t) => `- ${t}`).join("\n")) },
        { role: "user", content: `Give me 3 ideas as JSON. Make them different from the obvious first answers. Variation seed: ${Math.random().toString(36).slice(2, 8)}.` },
      ],
    });
    try {
      const json = reply.text.slice(reply.text.indexOf("{"), reply.text.lastIndexOf("}") + 1);
      const ideas = parsed.parse(JSON.parse(json)).ideas.filter((i) => !BANNED.test(`${i.name} ${i.pitch} ${i.whatTheyGet}`));
      if (ideas.length < (attempt < 2 ? 3 : 1)) throw new Error("banned ideas");
      return ideas.slice(0, 3).sort((a, b) => b.viability - a.viability);
    } catch {
      if (attempt >= 3) throw new LlmError("Could not put ideas together. Please try again.");
    }
  }
}
