import crypto from "node:crypto";

/** Shared between the app and its background function, derived from a server-only secret. */
export async function runKey(): Promise<string> {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`run:${process.env.OPENROUTER_API_KEY ?? ""}`));
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Constant-time verification of the x-run-key header. */
export async function verifyRunKey(candidate: string | null): Promise<boolean> {
  if (!candidate) return false;
  const expected = await runKey();
  const a = Buffer.from(candidate, "utf8");
  const b = Buffer.from(expected, "utf8");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
