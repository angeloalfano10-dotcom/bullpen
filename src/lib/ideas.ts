// Start-a-Business Idea Engine: generates 3 high-viability ideas or validates/sharpens a user's own idea.
import { z } from "zod";
import { IDEA_PROMPT, VALIDATE_IDEA_PROMPT } from "./idea-prompt";
import { complete, LlmError, readJson } from "./llm";
import { CURRENCIES } from "./money";
import type { BusinessIdea } from "./state";

export type { BusinessIdea };

export type IdeaKind = "local" | "online" | "either";

export interface FindIdeasInput {
  mode?: "generate" | "validate";
  location?: string;
  town?: string;
  country?: string;
  interest?: string;
  skills?: string;
  kind?: IdeaKind;
  customIdea?: string;
  avoid?: string[];
}

const VALID_CURRENCIES = new Set<string>(CURRENCIES);

const COUNTRY_CURRENCY: [RegExp, (typeof CURRENCIES)[number]][] = [
  [/united kingdom|\buk\b|britain|england|scotland|wales/i, "GBP"],
  [/canada/i, "CAD"],
  [/australia/i, "AUD"],
  [/new zealand/i, "NZD"],
  [/switzerland|schweiz|suisse/i, "CHF"],
  [/sweden|sverige/i, "SEK"],
  [/norway|norge/i, "NOK"],
  [/denmark|danmark/i, "DKK"],
  [/poland|polska/i, "PLN"],
  [/india/i, "INR"],
  [/philippines/i, "PHP"],
  [/brazil|brasil/i, "BRL"],
  [/mexico|méxico/i, "MXN"],
  [/south africa/i, "ZAR"],
  [/united arab emirates|\buae\b|dubai|abu dhabi/i, "AED"],
  [/singapore/i, "SGD"],
  [
    /germany|france|spain|italy|netherlands|belgium|ireland|portugal|austria|finland|greece|estonia|latvia|lithuania|slovakia|slovenia|luxembourg|malta|cyprus|croatia|europe|\beu\b/i,
    "EUR",
  ],
];

export function countryCurrency(country?: string, hint?: string): string {
  const up = hint?.trim().toUpperCase();
  if (up && VALID_CURRENCIES.has(up)) return up;
  if (country) {
    for (const [pattern, code] of COUNTRY_CURRENCY) {
      if (pattern.test(country)) return code;
    }
  }
  if (hint) {
    if (/£/.test(hint)) return "GBP";
    if (/€/.test(hint)) return "EUR";
    if (/₹/.test(hint)) return "INR";
    if (/₱/.test(hint)) return "PHP";
    if (/R\$/.test(hint)) return "BRL";
  }
  return "USD";
}

const texts = [
  "name",
  "pitch",
  "whoBuys",
  "whatTheyGet",
  "price",
  "currency",
  "whyTheyPay",
  "freeSample",
  "aiWorkflow",
  "whereToFind",
  "messageToSend",
  "sixtyDayPath",
  "risk",
] as const;

const str = { type: "string" };
const obj = (properties: Record<string, unknown>) => ({
  type: "object",
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
});

const itemSchema = obj({
  ...Object.fromEntries(texts.map((k) => [k, str])),
  points: { type: "array", items: str },
  viability: { type: "integer" },
  firstLeadSearch: obj({ who: str, where: str }),
  starterQuote: obj({
    title: str,
    intro: str,
    lines: {
      type: "array",
      items: obj({ label: str, amount: { type: "number" } }),
    },
  }),
});

const schema = obj({ ideas: { type: "array", items: itemSchema } });

const text = z
  .union([z.string(), z.array(z.string()).transform((a) => a.join(", "))])
  .catch("")
  .transform((s) => s.trim());

const parsedSchema = z.object({
  ideas: z
    .array(
      z.object({
        name: z.string().trim().min(1),
        pitch: text,
        whoBuys: text,
        whatTheyGet: text,
        price: text,
        currency: text.optional(),
        whyTheyPay: text,
        freeSample: text,
        aiWorkflow: text,
        whereToFind: text,
        messageToSend: text,
        sixtyDayPath: text,
        risk: text,
        points: z.array(z.string().trim()).catch([]),
        viability: z.coerce.number().int().min(1).max(10).catch(6),
        firstLeadSearch: z
          .object({ who: text, where: text })
          .catch({ who: "", where: "" }),
        starterQuote: z
          .object({
            title: text,
            intro: text,
            lines: z
              .array(
                z.object({
                  label: text,
                  amount: z.coerce.number().min(0).catch(0),
                })
              )
              .catch([]),
          })
          .catch({ title: "", intro: "", lines: [] }),
      })
    )
    .min(1),
});

// Concrete local deliverables that a free chat window cannot hand over.
const LOCAL_KINDS = [
  "short vertical videos edited from the business's own photos and clips",
  "a live one-page website with a booking or enquiry button",
  "retouched product, food or before-and-after photos with clean studio backgrounds",
  "a slideshow of offers and prices built to play on a TV screen inside the shop",
  "a website helper widget that answers common customer questions and captures leads",
  "an online order or enquiry page reached by a printed counter QR code",
  "print-ready shop signs, window graphics and table cards",
  "a logo refresh with a matching set of branded design files",
  "an online catalogue or mini-shop listing the business's products and prices",
  "narrated promo or how-to videos using an AI voiceover and clean captions",
  "animated adverts built from still photos for local promotions",
  "loyalty card and gift voucher design files ready for a local printer",
  "a photo gallery website showing the business's finished jobs and projects",
  "packaging, label and sticker design files ready to print",
];

// Concrete productized digital / B2B / agency / micro-SaaS offers a free chat window cannot hand over.
const ONLINE_KINDS = [
  "productized landing page rebuilds delivered live in 48 hours for B2B services or SaaS founders",
  "interactive ROI, pricing or quote calculator widgets embedded on service company websites",
  "productized e-commerce product-photo and ad-creative packs built from supplier photos",
  "short-form video clipping and branded caption editing for podcasts, coaches or YouTubers",
  "B2B sales decks, one-pagers and visual case-study PDF packs ready to send to buyers",
  "productized client-portal and onboarding workspace setups (Notion/Airtable) for agencies or freelancers",
  "interactive SaaS product tours and narrated onboarding walkthrough videos",
  "productized Shopify, Gumroad or Stripe storefront launches for creators and small brands",
  "niche curated job-board or directory micro-sites monetized with featured listings",
  "custom lead-magnet kits: designed interactive checklist/calculator + matching signup page",
  "micro-SaaS single-purpose web tools (booking estimator, proposal generator, or audit widget) sold monthly",
  "productized email-design and welcome-sequence visual templates built in HTML/Figma for DTC brands",
];

/** Free-chatbot fluff that must never slip through in generate mode. */
const BANNED =
  /google (business|listing|profile|map)|maps (listing|profile)|caption|whatsapp (message|repl)|review repl|facebook (page )?(upkeep|post)|social (media )?post/i;

function pickKinds(kind: IdeaKind, location: string): string[] {
  const isOnlineLoc = /^(online|remote|worldwide|global|anywhere|internet)$/i.test(location.trim());
  const shuffle = (arr: string[]) => [...arr].sort(() => Math.random() - 0.5);
  if (kind === "local") return shuffle(LOCAL_KINDS).slice(0, 3);
  if (kind === "online" || isOnlineLoc) return shuffle(ONLINE_KINDS).slice(0, 3);
  // "either": crisp mix of local and productized online offers.
  return shuffle([...shuffle(LOCAL_KINDS).slice(0, 2), ...shuffle(ONLINE_KINDS).slice(0, 2)]).slice(0, 3);
}

function makeId(name: string, idx: number): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 24);
  return `idea-${slug || idx + 1}-${Math.random().toString(36).slice(2, 6)}`;
}

export async function findIdeas(input: FindIdeasInput): Promise<BusinessIdea[]> {
  const mode = input.mode === "validate" && input.customIdea?.trim() ? "validate" : "generate";
  const country = input.country?.trim() || "United States";
  const location = (input.location ?? input.town ?? "").trim() || (input.kind === "online" ? "Online" : country);
  const interest = (input.interest ?? input.skills ?? "").trim() || "(none given)";
  const kind: IdeaKind = input.kind ?? (/^(online|remote|worldwide|global)$/i.test(location) ? "online" : "either");
  const avoid = (input.avoid ?? []).filter(Boolean).slice(0, 30);
  const defaultCurrency = countryCurrency(country);

  const kindRule =
    kind === "local"
      ? "Local everyday businesses in or near the founder's town/city."
      : kind === "online"
        ? "Online-first productized digital, B2B, agency, or micro-SaaS offers sold remotely."
        : "Best mix of local small-business offers and productized online/B2B offers suited to the founder.";

  const basePrompt =
    mode === "validate"
      ? VALIDATE_IDEA_PROMPT.replaceAll("{customIdea}", input.customIdea!.trim().slice(0, 1500))
          .replaceAll("{country}", country)
          .replaceAll("{location}", location)
          .replaceAll("{interest}", interest)
          .replaceAll("{currency}", defaultCurrency)
      : IDEA_PROMPT.replaceAll("{country}", country)
          .replaceAll("{location}", location)
          .replaceAll("{interest}", interest)
          .replaceAll("{kindRule}", kindRule)
          .replaceAll("{currency}", defaultCurrency)
          .replaceAll("{avoid}", avoid.join(", ") || "nothing yet");

  for (let attempt = 1; ; attempt++) {
    const types = pickKinds(kind, location);
    const system = mode === "validate" ? basePrompt : basePrompt.replaceAll("{types}", types.map((t) => `- ${t}`).join("\n"));
    const userMsg =
      mode === "validate"
        ? `Validate and sharpen the founder's idea into 3 concrete, sellable offers as JSON. Be honest with viability scores.`
        : `Give me 3 concrete business ideas as JSON. Avoid clichés and generic first answers. Variation seed: ${Math.random().toString(36).slice(2, 8)}.`;

    const reply = await complete({
      effort: "none",
      maxTokens: 5500,
      maxAttempts: 2,
      schema,
      messages: [
        { role: "system", content: system },
        { role: "user", content: userMsg },
      ],
    });

    try {
      const raw = parsedSchema.parse(readJson(reply.text)).ideas;
      const filtered =
        mode === "generate"
          ? raw.filter((i) => !BANNED.test(`${i.name} ${i.pitch} ${i.whatTheyGet}`))
          : raw;
      if (filtered.length < (attempt < 2 ? 3 : 1)) throw new Error("insufficient valid ideas");

      return filtered
        .slice(0, 3)
        .map((idea, idx): BusinessIdea => {
          const currency = countryCurrency(country, idea.currency || idea.price);
          const lines = idea.starterQuote.lines
            .filter((l) => l.label)
            .slice(0, 5)
            .map((l) => ({ label: l.label.slice(0, 140), amount: Math.max(0, Math.round(l.amount * 100) / 100) }));
          return {
            id: makeId(idea.name, idx),
            name: idea.name.slice(0, 60),
            pitch: idea.pitch.slice(0, 180),
            whoBuys: idea.whoBuys.slice(0, 260),
            whatTheyGet: idea.whatTheyGet.slice(0, 360),
            price: idea.price.slice(0, 100),
            currency,
            whyTheyPay: idea.whyTheyPay.slice(0, 240),
            freeSample: idea.freeSample.slice(0, 340),
            aiWorkflow: idea.aiWorkflow.slice(0, 340),
            whereToFind: idea.whereToFind.slice(0, 260),
            messageToSend: idea.messageToSend.slice(0, 420),
            sixtyDayPath: idea.sixtyDayPath.slice(0, 280),
            points: idea.points.filter(Boolean).slice(0, 4).map((p) => p.slice(0, 90)),
            viability: idea.viability,
            risk: idea.risk.slice(0, 220),
            firstLeadSearch: {
              who: (idea.firstLeadSearch.who || idea.whoBuys.split(",")[0] || idea.name).slice(0, 120),
              where: (idea.firstLeadSearch.where || (kind === "online" ? "" : location)).slice(0, 100),
            },
            starterQuote: {
              title: (idea.starterQuote.title || idea.name).slice(0, 100),
              intro: (idea.starterQuote.intro || idea.whatTheyGet).slice(0, 500),
              lines: lines.length ? lines : [{ label: idea.name, amount: 0 }],
            },
          };
        })
        .sort((a, b) => b.viability - a.viability);
    } catch {
      if (attempt >= 2) throw new LlmError("Could not put ideas together right now. Please try again.");
    }
  }
}
