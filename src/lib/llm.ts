// Server-only OpenRouter client with fallback models, AbortSignal support, daily budget circuit breaker,
// and structured cost/latency telemetry.
import { blobs, hosted } from "./data";
import { logTelemetry } from "./telemetry";

export const DEFAULT_MODEL = "deepseek/deepseek-v4.1-flash-1214";
export const DEFAULT_FALLBACK_MODELS = ["google/gemini-2.5-flash", "openai/gpt-4.1-mini"] as const;

export interface LlmMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface LlmTool {
  type: "function";
  function: { name: string; description: string; parameters: Record<string, unknown> };
}

export interface LlmResult {
  text: string;
  toolCalls: { name: string; arguments: string }[];
  /** The answer hit the length limit and is cut off. */
  truncated: boolean;
  model?: string;
  usage?: { promptTokens: number; completionTokens: number; costUsd?: number };
}

export interface CompleteOptions {
  messages: LlmMessage[];
  tools?: LlmTool[];
  /** Let the model search the web (OpenRouter web plugin, costs extra). */
  web?: boolean;
  /** How many web pages to read (5 unless set). */
  webResults?: number;
  maxTokens?: number;
  effort?: "none" | "low" | "high";
  /** JSON Schema the reply must follow. */
  schema?: Record<string, unknown>;
  /** Cap total transient-error attempts (default 2 for schema calls, 3 otherwise). */
  maxAttempts?: number;
  /** Per-call HTTP timeout in ms (default 45_000; pass 22_000 for sync routes, 95_000 for background jobs). */
  timeoutMs?: number;
  /** Optional caller AbortSignal (e.g. req.signal) combined with timeoutMs via AbortSignal.any. */
  signal?: AbortSignal;
  /** Optional route/label for structured telemetry logs. */
  route?: string;
  /** Omit reasoning param on retry for providers that reject it. */
  omitReasoning?: boolean;
  onDelta?: (text: string) => void;
}

export class LlmError extends Error {
  constructor(
    message: string,
    readonly status = 502,
    readonly retryable = false,
    readonly upstreamStatus?: number
  ) {
    super(message);
  }
}

export function aiStatus() {
  return {
    configured: Boolean(process.env.OPENROUTER_API_KEY?.trim()),
    model: process.env.OPENROUTER_MODEL?.trim() || DEFAULT_MODEL,
  };
}

function fallbackModels(primary: string, base: string): string[] {
  if (!base.includes("openrouter.ai")) return [];
  const raw = process.env.OPENROUTER_FALLBACK_MODELS?.trim();
  if (raw?.toLowerCase() === "none") return [];
  const list = raw
    ? raw
        .split(",")
        .map((m) => m.trim())
        .filter(Boolean)
    : [...DEFAULT_FALLBACK_MODELS];
  return [...new Set([primary, ...list])];
}

// Rough per-1M-token blended rates when OpenRouter omits usage.cost (USD).
function estimateCostUsd(model: string, promptTokens: number, completionTokens: number, web?: boolean): number {
  const m = model.toLowerCase();
  const [inRate, outRate] = m.includes("gemini-2.5-flash")
    ? [0.15, 0.6]
    : m.includes("gpt-4.1-mini")
      ? [0.4, 1.6]
      : [0.2, 0.8];
  const tokenUsd = (promptTokens * inRate + completionTokens * outRate) / 1_000_000;
  const webUsd = web ? 0.02 : 0;
  return Math.round((tokenUsd + webUsd) * 100000) / 100000;
}

// Optional soft daily USD spend circuit breaker (OPENROUTER_DAILY_BUDGET_USD) tracked per UTC day (#48).
const budgetGlobals = globalThis as { __llmDailySpend?: { day: string; usd: number } };
const utcDay = () => new Date().toISOString().slice(0, 10);

function dailyBudgetLimitUsd(): number {
  const raw = Number(process.env.OPENROUTER_DAILY_BUDGET_USD);
  return Number.isFinite(raw) && raw > 0 ? raw : 0;
}

async function recordDailySpend(costUsd: number): Promise<void> {
  if (!(costUsd > 0)) return;
  const d = utcDay();
  const prev = budgetGlobals.__llmDailySpend;
  const nextLocal = (prev && prev.day === d ? prev.usd : 0) + costUsd;
  budgetGlobals.__llmDailySpend = { day: d, usd: nextLocal };

  if (!hosted() || dailyBudgetLimitUsd() <= 0) return;
  const key = `budget/llm/${d}`;
  try {
    const raw = await blobs().get(key, { type: "text" });
    const current = raw ? Number.parseFloat(raw) || 0 : 0;
    const updated = Math.round((current + costUsd) * 100000) / 100000;
    budgetGlobals.__llmDailySpend = { day: d, usd: updated };
    await blobs().set(key, String(updated));
  } catch {
    // Best-effort tracking; never fail a request.
  }
}

/** Returns true when OPENROUTER_DAILY_BUDGET_USD is set and today's tracked spend has reached/exceeded it. */
export async function isDailyBudgetExceeded(): Promise<boolean> {
  const limit = dailyBudgetLimitUsd();
  if (limit <= 0) return false;
  const d = utcDay();
  const local = budgetGlobals.__llmDailySpend;
  if (local && local.day === d && local.usd >= limit) return true;
  if (!hosted()) return false;
  try {
    const raw = await blobs().get(`budget/llm/${d}`, { type: "text" });
    const spent = raw ? Number.parseFloat(raw) || 0 : 0;
    budgetGlobals.__llmDailySpend = { day: d, usd: spent };
    return spent >= limit;
  } catch {
    return false;
  }
}

const NO_KEY = "No OpenRouter key yet. Add OPENROUTER_API_KEY to .env.local in the project folder.";

export function requireKey(): void {
  if (!aiStatus().configured) throw new LlmError(NO_KEY, 503);
}

/** Parses JSON cleanly from model replies, stripping markdown fences and avoiding slice(-1, 0). */
export function readJson(text: string): unknown {
  const trimmed = text.trim();
  if (!trimmed) throw new SyntaxError("Empty JSON response");

  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = (fenced ? fenced[1] : trimmed).trim();

  try {
    return JSON.parse(candidate);
  } catch {
    // Fall through to outer delimiter extraction.
  }

  const objStart = candidate.indexOf("{");
  const objEnd = candidate.lastIndexOf("}");
  const arrStart = candidate.indexOf("[");
  const arrEnd = candidate.lastIndexOf("]");

  const useArray = arrStart !== -1 && arrEnd > arrStart && (objStart === -1 || arrStart < objStart);
  const start = useArray ? arrStart : objStart;
  const end = useArray ? arrEnd : objEnd;

  if (start === -1 || end <= start) {
    throw new SyntaxError("No JSON object found in model reply");
  }
  return JSON.parse(candidate.slice(start, end + 1));
}

function withoutStrictSchema(options: CompleteOptions): CompleteOptions {
  const hint = options.schema
    ? `\n\nReturn ONLY a single valid JSON object matching this exact schema (no markdown fences, no commentary):\n${JSON.stringify(options.schema)}`
    : "\n\nReturn ONLY valid JSON with no extra text.";
  const messages = options.messages.map((m, i) =>
    i === options.messages.length - 1 ? { ...m, content: `${m.content}${hint}` } : m
  );
  return { ...options, schema: undefined, effort: "none", messages };
}

export async function complete(options: CompleteOptions): Promise<LlmResult> {
  requireKey();
  const maxAttempts = Math.min(3, Math.max(1, options.maxAttempts ?? (options.schema ? 2 : 3)));
  let streamed = false;
  const onDelta = options.onDelta && ((text: string) => ((streamed = true), options.onDelta!(text)));
  let current: CompleteOptions = { ...options, onDelta };
  let fallback400Used = false;

  for (let attempt = 1; ; attempt++) {
    if (options.signal?.aborted) {
      throw new LlmError("Request cancelled.", 499);
    }
    try {
      const result = await request(current);
      if (!result.text && !result.toolCalls.length) {
        throw new LlmError("The model returned an empty reply.", 502, true);
      }
      return result;
    } catch (err) {
      const error = asLlmError(err, options.signal);
      // On HTTP 400 (unsupported strict json_schema or reasoning param), retry once stripping schema/reasoning.
      if (error.upstreamStatus === 400 && (current.schema || !current.omitReasoning) && !fallback400Used && !streamed) {
        fallback400Used = true;
        current = current.schema
          ? { ...withoutStrictSchema(current), omitReasoning: true }
          : { ...current, omitReasoning: true };
        continue;
      }
      if (!error.retryable || streamed || attempt >= maxAttempts || options.signal?.aborted) throw error;
      await new Promise((r) => setTimeout(r, attempt * 1000));
    }
  }
}

function asLlmError(err: unknown, callerSignal?: AbortSignal): LlmError {
  if (err instanceof LlmError) return err;
  if (callerSignal?.aborted) return new LlmError("Request cancelled.", 499);
  const name = err instanceof Error ? err.name : "";
  if (name === "TimeoutError" || name === "AbortError") {
    return new LlmError("The model took too long to answer. Try again.", 504);
  }
  return new LlmError("Could not reach OpenRouter. Check your internet connection.", 502, true);
}

async function request(options: CompleteOptions): Promise<LlmResult> {
  const { model: primary } = aiStatus();
  const base = process.env.OPENROUTER_BASE_URL?.trim() || "https://openrouter.ai/api/v1";
  const models = fallbackModels(primary, base);
  const timeoutMs = Math.max(5_000, Math.min(180_000, options.timeoutMs ?? 45_000));
  const timeoutSignal = AbortSignal.timeout(timeoutMs);
  const signal = options.signal ? AbortSignal.any([timeoutSignal, options.signal]) : timeoutSignal;
  const startedAt = Date.now();
  const effort = options.effort ?? "low";

  const res = await fetch(`${base}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.OPENROUTER_API_KEY!.trim()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: primary,
      ...(models.length > 1 ? { models } : {}),
      messages: options.messages,
      stream: true,
      stream_options: { include_usage: true },
      max_tokens: options.maxTokens ?? 4000,
      // This model thinks hard by default, which is slow and eats the answer's token budget.
      ...(!options.omitReasoning ? { reasoning: { effort } } : {}),
      ...(effort === "none" ? { provider: { sort: "latency" } } : {}),
      ...(options.schema
        ? { response_format: { type: "json_schema", json_schema: { name: "result", strict: true, schema: options.schema } } }
        : {}),
      ...(options.tools ? { tools: options.tools } : {}),
      ...(options.web ? { plugins: [{ id: "web", max_results: options.webResults ?? 5 }] } : {}),
    }),
    signal,
  });

  if (!res.ok || !res.body) {
    const detail = await res
      .json()
      .then((j) => j?.error?.message as string | undefined)
      .catch(() => undefined);
    const hint =
      res.status === 401
        ? "OpenRouter rejected the key. Check OPENROUTER_API_KEY in .env.local."
        : res.status === 402
          ? "Your OpenRouter account is out of credit."
          : res.status === 429
            ? "OpenRouter is rate limiting requests. Wait a moment and try again."
            : detail || `OpenRouter request failed (${res.status}).`;
    logTelemetry("llm.error", {
      route: options.route ?? "unknown",
      model: primary,
      upstreamStatus: res.status,
      durationMs: Date.now() - startedAt,
    });
    throw new LlmError(hint, 502, res.status === 429 || res.status >= 500, res.status);
  }

  let text = "";
  let truncated = false;
  let resolvedModel = primary;
  let promptTokens = 0;
  let completionTokens = 0;
  let reportedCostUsd: number | undefined;
  const calls: { name: string; arguments: string }[] = [];
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  for (;;) {
    const { done, value } = await reader.read();
    buffer += decoder.decode(value ?? new Uint8Array(), { stream: !done });
    const lines = buffer.split("\n");
    buffer = done ? "" : (lines.pop() ?? "");

    for (const line of lines) {
      if (!line.startsWith("data:")) continue;
      const data = line.slice(5).trim();
      if (!data || data === "[DONE]") continue;
      let chunk: any;
      try {
        chunk = JSON.parse(data);
      } catch {
        continue;
      }
      if (chunk.error) throw new LlmError(chunk.error.message || "The model stopped with an error.", 502, true);
      if (typeof chunk.model === "string" && chunk.model.trim()) resolvedModel = chunk.model.trim();
      if (chunk.usage) {
        if (typeof chunk.usage.prompt_tokens === "number") promptTokens = chunk.usage.prompt_tokens;
        if (typeof chunk.usage.completion_tokens === "number") completionTokens = chunk.usage.completion_tokens;
        if (typeof chunk.usage.cost === "number" && Number.isFinite(chunk.usage.cost)) {
          reportedCostUsd = chunk.usage.cost;
        }
      }
      if (chunk.choices?.[0]?.finish_reason === "length") truncated = true;
      const delta = chunk.choices?.[0]?.delta;
      if (delta?.content) {
        text += delta.content;
        options.onDelta?.(delta.content);
      }
      for (const call of delta?.tool_calls ?? []) {
        const slot = (calls[call.index ?? 0] ??= { name: "", arguments: "" });
        if (call.function?.name) slot.name += call.function.name;
        if (call.function?.arguments) slot.arguments += call.function.arguments;
      }
    }
    if (done) break;
  }

  const fallbackHit = resolvedModel !== primary && !resolvedModel.startsWith(`${primary}:`);
  const estUsd = reportedCostUsd ?? estimateCostUsd(resolvedModel, promptTokens, completionTokens, options.web);
  void recordDailySpend(estUsd);

  logTelemetry("llm.call", {
    route: options.route ?? "unknown",
    model: resolvedModel,
    primaryModel: primary,
    fallbackHit,
    promptTokens,
    completionTokens,
    estUsd,
    reportedCost: reportedCostUsd !== undefined,
    web: Boolean(options.web),
    durationMs: Date.now() - startedAt,
    truncated,
  });

  return {
    text: text.trim(),
    toolCalls: calls.filter(Boolean),
    truncated,
    model: resolvedModel,
    usage: { promptTokens, completionTokens, costUsd: estUsd },
  };
}
