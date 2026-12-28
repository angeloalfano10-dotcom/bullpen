// Writes an approved deliverable or executes a department sprint job. Background functions may run for up to 15 minutes.
import { runTask } from "../../src/lib/ai";
import { runWithData } from "../../src/lib/data";
import { verifyRunKey } from "../../src/lib/run-key";
import { reportError } from "../../src/lib/telemetry";

export default async (req: Request) => {
  // Only the app itself may start work, since each run costs money.
  if (!(await verifyRunKey(req.headers.get("x-run-key")))) {
    return new Response("Unauthorized", { status: 401 });
  }
  const { taskId, userId, origin } = (await req.json().catch(() => ({}))) as {
    taskId?: string;
    userId?: string;
    origin?: string;
  };
  if (!taskId || !userId) return new Response("Bad request", { status: 400 });
  const resolvedOrigin = origin || process.env.URL?.trim() || new URL(req.url).origin;

  try {
    await runWithData(userId, resolvedOrigin, () => runTask(taskId));
  } catch (err) {
    reportError(err, { fn: "run-task", taskId, userId });
  }
  return new Response("OK", { status: 200 });
};

export const config = { background: true };
