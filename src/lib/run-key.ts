import crypto from "node:crypto";

function secretSource(): string {
  const secret = process.env.INTERNAL_RUN_SECRET?.trim() || process.env.OPENROUTER_API_KEY?.trim();
  if (!secret) throw new Error("INTERNAL_RUN_SECRET or OPENROUTER_API_KEY must be set.");
  return secret;
}

/** Shared between the app and its background functions, derived from a server-only secret. */
export async function runKey(): Promise<string> {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`run:${secretSource()}`));
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Constant-time verification of the x-run-key header. Fails closed if no secret is configured. */
export async function verifyRunKey(candidate: string | null): Promise<boolean> {
  if (!candidate) return false;
  let expected: string;
  try {
    expected = await runKey();
  } catch {
    return false;
  }
  const a = Buffer.from(candidate, "utf8");
  const b = Buffer.from(expected, "utf8");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
