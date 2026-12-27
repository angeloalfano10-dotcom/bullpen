// Server-only OpenRouter client. Never import from a "use client" file.

export const DEFAULT_MODEL = "deepseek/deepseek-v4.1-flash-1214";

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
  onDelta?: (text: string) => void;
}

export class LlmError extends Error {
  constructor(message: string, readonly status = 502, readonly retryable = false) {
    super(message);
  }
}
export function aiStatus() {
  return {
    configured: Boolean(process.env.OPENROUTER_API_KEY?.trim()),
    model: process.env.OPENROUTER_MODEL?.trim() || DEFAULT_MODEL,
  };
}

const NO_KEY = "No OpenRouter key yet. Add OPENROUTER_API_KEY to .env.local in the project folder.";

export function requireKey(): void {
  if (!aiStatus().configured) throw new LlmError(NO_KEY, 503);
}

export async function complete(options: CompleteOptions): Promise<LlmResult> {
  requireKey();
  // Retry transient failures, but never after text has already reached the screen.
  let streamed = false;
  const onDelta = options.onDelta && ((text: string) => ((streamed = true), options.onDelta!(text)));
  for (let attempt = 1; ; attempt++) {
    try {
      const result = await request({ ...options, onDelta });
      if (!result.text && !result.toolCalls.length) throw new LlmError("The model returned an empty reply.", 502, true);
      return result;
    } catch (err) {
      const error = asLlmError(err);
      if (!error.retryable || streamed || attempt >= 3) throw error;
      await new Promise((r) => setTimeout(r, attempt * 1200));
    }
  }
}

function asLlmError(err: unknown): LlmError {
  if (err instanceof LlmError) return err;
  const name = err instanceof Error ? err.name : "";
  if (name === "TimeoutError" || name === "AbortError") {
    return new LlmError("The model took too long to answer. Try again.", 504);
  }
  return new LlmError("Could not reach OpenRouter. Check your internet connection.", 502, true);
}

async function request(options: CompleteOptions): Promise<LlmResult> {
  const { model } = aiStatus();
  const base = process.env.OPENROUTER_BASE_URL?.trim() || "https://openrouter.ai/api/v1";

  const res = await fetch(`${base}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.OPENROUTER_API_KEY!.trim()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      messages: options.messages,
      stream: true,
      max_tokens: options.maxTokens ?? 4000,
      // This model thinks hard by default, which is slow and eats the answer's token budget.
      reasoning: { effort: options.effort ?? "low" },
      // When someone is watching the reply, use whichever provider starts soonest.
      ...(options.effort === "none" ? { provider: { sort: "latency" } } : {}),
      ...(options.schema
        ? { response_format: { type: "json_schema", json_schema: { name: "result", strict: true, schema: options.schema } } }
        : {}),
      ...(options.tools ? { tools: options.tools } : {}),
      ...(options.web ? { plugins: [{ id: "web", max_results: options.webResults ?? 5 }] } : {}),
    }),
    signal: AbortSignal.timeout(180_000),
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
    throw new LlmError(hint, 502, res.status === 429 || res.status >= 500);
  }

  let text = "";
  let truncated = false;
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

  return { text: text.trim(), toolCalls: calls.filter(Boolean), truncated };
}