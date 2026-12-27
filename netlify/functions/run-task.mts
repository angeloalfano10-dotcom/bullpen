// Writes an approved deliverable. Background functions may run for up to 15 minutes.
import { runTask } from "../../src/lib/ai";
import { runWithData } from "../../src/lib/data";
import { verifyRunKey } from "../../src/lib/run-key";

export default async (req: Request) => {
  // Only the app itself may start work, since each run costs money.
  if (!(await verifyRunKey(req.headers.get("x-run-key")))) return;
  const { taskId, userId } = (await req.json().catch(() => ({}))) as { taskId?: string; userId?: string };
  if (taskId && userId) await runWithData(userId, new URL(req.url).origin, () => runTask(taskId));
};

export const config = { background: true };
