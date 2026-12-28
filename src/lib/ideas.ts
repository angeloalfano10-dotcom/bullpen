// Start-a-Business Idea Engine: generates 3 AI-proof, high-margin businesses or validates/sharpens
// a founder's own idea against the "Why can't I just use ChatGPT?" gate.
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
  "whyNotAi",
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
        whyNotAi: text,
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

// High-margin, AI-proof online/remote businesses (cash recovery, live human calling/vetting,
// accountable ops, compliance, procurement, and relationship brokering).
const ONLINE_KINDS = [
  "dead-quote and unbooked-lead reactivation desk for high-ticket trades (roofing, HVAC, solar, dental, medspas) using live human phone and SMS follow-up",
  "missed-call answering and estimate-booking desk for busy home-service contractors and local clinics",
  "e-commerce chargeback dispute handling and lost FBA or carrier shipping refund recovery paid as a percentage of cash recovered",
  "telecom, freight, merchant-processing, and SaaS vendor bill audit and live renegotiation keeping 25-35% of verified savings",
  "B2B qualified appointment setting and warm phone/LinkedIn outbound for high-ticket service firms ($10k+ contracts)",
  "multi-location Google Business Profile suspension reinstatement, verification, and fake-review dispute management",
  "specialized talent sourcing and live human phone vetting charged as a flat fee per vetted hire placed",
  "factory and supplier sourcing, physical sample ordering, and pre-shipment QC coordination for e-commerce and retail brands",
  "paid-ad wasted-spend recovery and live call-tracked Google/Meta ad account management for high-ticket service businesses",
  "website ADA/WCAG accessibility compliance remediation and ongoing manual audit accountability for SMBs",
  "B2B podcast guest booking and trade-press placement brokering via direct host and editor relationships",
  "wholesale and regional retail shelf-placement outreach and physical sample brokering for independent food and CPG makers",
];

// High-margin, AI-proof local/on-site businesses (AI runs acquisition, quoting & follow-up;
// operator shows up and executes real physical work or local relationships).
const LOCAL_KINDS = [
  "on-site founder, clinic, or restaurant video shoot days (show up for 3 hours, film 15 real clips, deliver edited package)",
  "commercial fleet and luxury mobile detailing recurring contracts for dealerships, service vans, or office parks",
  "short-term rental (Airbnb/VRBO) co-hosting, live guest operations, and local turnover crew management",
  "post-construction, move-out, or commercial storefront recurring maintenance and cleaning contracts",
  "twilight, drone, and 3D real estate media shoot packages for local property brokerages and developers",
  "commercial solar-panel cleaning or storefront glass recurring maintenance contracts for retail plazas",
  "sponsor-funded local B2B executive dinners and curated buyer micro-events paid by B2B sponsors",
  "dead-quote reactivation and missed-call estimate booking desk for local high-ticket trades (roofers, HVAC, dental, medspas)",
  "commercial pressure washing, awning cleaning, and curb-appeal maintenance retainers for restaurants and strip malls",
  "event, conference, and wedding same-day behind-the-scenes vertical capture delivered live on location",
];

/** Strict programmatic blocklist rejecting AI-commodity offers buyers can do themselves in ChatGPT. */
const BANNED =
  /\b(landing page rebuild|one[- ]page (site|website)|website (rebuild|redesign|setup)|page rebuild|storefront (setup|launch)|gumroad|shopify (setup|launch)|stripe storefront|checklist kit|calculator kit|lead[- ]magnet|notion template|airtable template|pdf kit|copywriting|blog writing|newsletter writing|social media (posts?|management)|captions?|content (calendar|agency)|ai automation agency|ugc packages?|logo design|brand kit|flyer design|brochure design|menu clean[- ]?up|basic seo audit|chatbot (setup|widget|builder)|review repl(y|ies)|whatsapp template|photo retouch)\b/i;

/** Unbiased Fisher-Yates shuffle. */
function shuffle<T>(arr: readonly T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function pickKinds(kind: IdeaKind, location: string): string[] {
  const isOnlineLoc = /^(online|remote|worldwide|global|anywhere|internet)$/i.test(location.trim());
  if (kind === "local") return shuffle(LOCAL_KINDS).slice(0, 3);
  if (kind === "online" || isOnlineLoc) return shuffle(ONLINE_KINDS).slice(0, 3);
  return shuffle([...shuffle(ONLINE_KINDS).slice(0, 2), ...shuffle(LOCAL_KINDS).slice(0, 2)]).slice(0, 3);
}

function makeId(name: string, idx: number): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 24);
  return `idea-${slug || idx + 1}-${Math.random().toString(36).slice(2, 6)}`;
}

export async function findIdeas(input: FindIdeasInput, signal?: AbortSignal): Promise<BusinessIdea[]> {
  const mode = input.mode === "validate" && input.customIdea?.trim() ? "validate" : "generate";
  const country = input.country?.trim() || "United States";
  const location = (input.location ?? input.town ?? "").trim() || (input.kind === "online" ? "Online" : country);
  const interest = (input.interest ?? input.skills ?? "").trim() || "(none given)";
  const kind: IdeaKind = input.kind ?? (/^(online|remote|worldwide|global)$/i.test(location) ? "online" : "either");
  const avoid = (input.avoid ?? []).map((a) => a.trim()).filter(Boolean).slice(0, 30);
  const avoidSet = new Set(avoid.map((a) => a.toLowerCase()));
  const defaultCurrency = countryCurrency(country);

  const kindRule =
    kind === "local"
      ? "Local on-site execution, physical contracts, or local high-ticket trade operations in or near the founder's city."
      : kind === "online"
        ? "Remote high-margin cash recovery, live human calling/vetting, accountable operations, compliance, or B2B brokering."
        : "Best mix of AI-proof remote cash-recovery/accountable ops and local on-site high-ticket businesses suited to the founder.";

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
        ? `Stress-test and reposition the founder's idea into 3 AI-proof, high-margin offers as JSON. Every offer must explain concretely in whyNotAi why a buyer cannot just use ChatGPT.`
        : `Give me 3 real, high-margin, AI-proof business ideas as JSON. Reject every commodity AI task (no web rebuilds, storefront setups, checklists, templates, copywriting, social posts, logos, or chatbots). Variation seed: ${Math.random().toString(36).slice(2, 8)}.`;

    const reply = await complete({
      effort: "none",
      maxTokens: 5500,
      maxAttempts: 2,
      timeoutMs: 35_000,
      signal,
      route: mode === "validate" ? "ideas.validate" : "ideas.generate",
      schema,
      messages: [
        { role: "system", content: system },
        { role: "user", content: userMsg },
      ],
    });

    try {
      const raw = parsedSchema.parse(readJson(reply.text)).ideas;
      // Apply BANNED commodity filter to BOTH generate and validate modes, plus case-normalized avoid dedupe.
      const filtered = raw.filter(
        (i) =>
          !BANNED.test(`${i.name} ${i.pitch} ${i.whatTheyGet}`) &&
          !avoidSet.has(i.name.trim().toLowerCase())
      );
      if (filtered.length < (attempt < 2 ? 3 : 1)) throw new Error("banned or duplicate ideas");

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
            whyNotAi:
              idea.whyNotAi.slice(0, 260) ||
              "Requires real human execution, direct accountability, and live client follow-through that a chat box cannot deliver.",
            whoBuys: idea.whoBuys.slice(0, 260),
            whatTheyGet: idea.whatTheyGet.slice(0, 360),
            price: idea.price.slice(0, 100),
            currency,
            whyTheyPay: idea.whyTheyPay.slice(0, 260),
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
