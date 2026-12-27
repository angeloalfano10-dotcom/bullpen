/** Shared between the app and its background function, derived from a server-only secret. */
export async function runKey(): Promise<string> {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`run:${process.env.OPENROUTER_API_KEY ?? ""}`));
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, "0")).join("");
}
