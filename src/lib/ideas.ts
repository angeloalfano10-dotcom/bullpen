// Business-idea ranking for onboarding, written by the model with web search.
import { z } from "zod";
import { complete, LlmError, type LlmMessage } from "./llm";
import type { ValidateRequest, ValidateResponse, ValidatedIdea, ValidatorModel } from "@/types/polsia";

const MODEL_LABELS: Record<ValidatorModel, string> = {
  local_service: "Local Service / Lead-Gen",
  micro_service: "Productized Micro-Service",
  digital_product: "Digital Product / Niche Guide",
  local_directory: "Local Directory / Newsletter",
  existing_business: "Existing Business Growth",
};

const AGENTS = ["Elena", "Marcus", "Sam", "Maya", "Clara", "John"];

// Schema sent to the model so the reply is valid JSON of this shape.
const str = { type: "string" };
const int = { type: "integer" };
const list = (items: unknown) => ({ type: "array", items });
const obj = (properties: Record<string, unknown>) => ({
  type: "object",
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
});
const JSON_SCHEMA = obj({
  ideas: list(
    obj({
      name: str,
      tagline: str,
      scores: obj({ demand: int, gap: int, ticket: int, speed: int, automation: int }),
      evidence: list(str),
      offerAndPrice: str,
      playbook: list(str),
      monthOneTarget: str,
      firstTasks: list(obj({ title: str, agentName: { type: "string", enum: AGENTS }, what: str, why: str })),
    })
  ),
});

// Lenient on the way back: trim and clamp rather than throwing the whole answer away.
const score = (max: number) =>
  z.coerce.number().catch(0).transform((n) => Math.max(0, Math.min(max, Math.round(n))));
const lines = (max: number) => z.array(z.string()).catch([]).transform((a) => a.filter(Boolean).slice(0, max));
const ideaSchema = z.object({
  name: z.string().min(1),
  tagline: z.string().catch(""),
  scores: z.object({ demand: score(25), gap: score(25), ticket: score(20), speed: score(15), automation: score(15) }),
  evidence: lines(4),
  offerAndPrice: z.string().catch(""),
  playbook: lines(6),
  monthOneTarget: z.string().catch(""),
  firstTasks: z
    .array(
      z.object({
        title: z.string().min(1),
        agentName: z.string().transform((n) => (AGENTS.includes(n) ? n : "Elena")),
        what: z.string().min(1),
        why: z.string().catch(""),
      })
    )
    .catch([])
    .transform((a) => a.slice(0, 2)),
});

function parseIdeas(text: string) {
  const json = text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1);
  return z.object({ ideas: z.array(ideaSchema).min(1) }).parse(JSON.parse(json)).ideas.slice(0, 3);
}

export async function generateIdeas(input: ValidateRequest): Promise<ValidateResponse> {
  const requested = String(input.vibe);
  const model: ValidatorModel =
    input.mode === "existing" ? "existing_business" : requested in MODEL_LABELS ? (requested as ValidatorModel) : "local_service";

  const messages: LlmMessage[] = [
    {
      role: "system",
      content:
        "You rank small-business ideas honestly. Evidence lines must come from the web search results and include the source URL. If you found no source for a point, start the line with 'Assumption:'. Never invent statistics. Keep every string under 220 characters.",
    },
    {
      role: "user",
      content: [
        `Location: ${input.city}, ${input.country}. Budget: ${input.budget}. Kind: ${MODEL_LABELS[model]}.`,
        input.existingBusinessSummary ? `Existing business: ${input.existingBusinessSummary}` : "",
        "Give exactly 3 different ideas. Score demand and gap out of 25, ticket out of 20, speed and automation out of 15.",
        "Each needs 2-3 evidence lines, 3-4 playbook steps and 1-2 firstTasks.",
        "firstTasks are research or drafting jobs only. The team cannot send, publish or charge anything.",
      ]
        .filter(Boolean)
        .join("\n"),
    },
  ];

  let parsed: z.infer<typeof ideaSchema>[] | null = null;
  for (let attempt = 1; !parsed; attempt++) {
    const reply = await complete({ web: true, maxTokens: 8000, schema: JSON_SCHEMA, messages });
    try {
      parsed = parseIdeas(reply.text);
    } catch (err) {
      console.error("Idea reply could not be read:", reply.truncated ? "cut off" : String(err).slice(0, 300));
      if (attempt >= 2) throw new LlmError("Could not put the ideas together this time. Please try again.");
    }
  }

  const ideas: ValidatedIdea[] = parsed
    .map((idea) => ({ idea, total: Object.values(idea.scores).reduce((a, b) => a + b, 0) }))
    .sort((a, b) => b.total - a.total)
    .map(({ idea, total }, i) => ({
      id: `idea_${Date.now().toString(36)}_${i + 1}`,
      rank: (i + 1) as 1 | 2 | 3,
      name: idea.name,
      tagline: idea.tagline,
      model,
      modelLabel: MODEL_LABELS[model],
      score: total,
      scoreBreakdown: idea.scores,
      localEvidence: idea.evidence,
      offerAndPrice: idea.offerAndPrice,
      firstFiveCustomersPlaybook: idea.playbook,
      monthOneTarget: idea.monthOneTarget,
      dayOneApprovals: idea.firstTasks.map((t) => ({
        ...t,
        costLabel: "2 credits",
        verifyGate: "You review the result. Credits are refunded if the run fails.",
        estimatedCreditCost: 2,
      })),
    }));

  return {
    city: input.city,
    country: input.country,
    budget: input.budget,
    mode: input.mode,
    vibe: model,
    generatedAt: new Date().toISOString(),
    ideas,
  };
}
