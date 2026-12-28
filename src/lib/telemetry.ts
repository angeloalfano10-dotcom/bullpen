// Structured server-side telemetry and optional non-blocking Sentry error reporting. Server only.

export function logTelemetry(event: string, data: Record<string, unknown> = {}): void {
  try {
    console.info(JSON.stringify({ ts: new Date().toISOString(), level: "info", event, ...data }));
  } catch {
    // Never let logging break a request.
  }
}

function parseSentryDsn(dsn: string): { endpoint: string; auth: string } | null {
  try {
    const u = new URL(dsn.trim());
    const key = u.username;
    const projectId = u.pathname.replace(/^\/+|\/+$/g, "");
    if (!key || !projectId) return null;
    const endpoint = `${u.protocol}//${u.host}/api/${projectId}/envelope/`;
    const auth = `Sentry sentry_version=7, sentry_key=${key}, sentry_client=bullpen/1.0`;
    return { endpoint, auth };
  } catch {
    return null;
  }
}

export function reportError(err: unknown, context: Record<string, unknown> = {}): void {
  const message = err instanceof Error ? err.message : String(err);
  const name = err instanceof Error ? err.name : "Error";
  const stack = err instanceof Error ? err.stack?.slice(0, 2000) : undefined;
  try {
    console.error(JSON.stringify({ ts: new Date().toISOString(), level: "error", name, message, stack, ...context }));
  } catch {
    console.error(err);
  }

  const dsn = process.env.SENTRY_DSN?.trim();
  if (!dsn) return;
  const parsed = parseSentryDsn(dsn);
  if (!parsed) return;

  const eventId = Math.random().toString(16).slice(2).padEnd(32, "0").slice(0, 32);
  const header = JSON.stringify({ event_id: eventId, sent_at: new Date().toISOString() });
  const itemHeader = JSON.stringify({ type: "event" });
  const payload = JSON.stringify({
    event_id: eventId,
    timestamp: Math.floor(Date.now() / 1000),
    platform: "node",
    level: "error",
    exception: { values: [{ type: name, value: message }] },
    extra: { ...context, stack },
    environment: process.env.CONTEXT || process.env.NODE_ENV || "development",
  });
  const body = `${header}\n${itemHeader}\n${payload}\n`;

  void fetch(parsed.endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/x-sentry-envelope", "X-Sentry-Auth": parsed.auth },
    body,
    signal: AbortSignal.timeout(3_000),
  }).catch(() => {});
}
