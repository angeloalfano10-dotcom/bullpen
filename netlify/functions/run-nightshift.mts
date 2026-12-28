// Background Nightshift worker (15-min limit). Handles both scheduled fan-out and manual "Run Nightshift now".
import { runUserNightshift } from "../../src/lib/ai";
import { allowance, refundSpend, spend, syncBilling } from "../../src/lib/billing";
import {
  acquireNightshiftLease,
  decodeOwner,
  hosted,
  registerAutopilotTarget,
  releaseNightshiftLease,
  runWithData,
} from "../../src/lib/data";
import { COSTS } from "../../src/lib/plans";
import { verifyRunKey } from "../../src/lib/run-key";
import { getState, save } from "../../src/lib/store";
import { reportError } from "../../src/lib/telemetry";

export default async (req: Request) => {
  if (!(await verifyRunKey(req.headers.get("x-run-key")))) {
    return new Response("Unauthorized", { status: 401 });
  }
  const { ownerKey, origin, chargeQuota, hasLease } = (await req.json().catch(() => ({}))) as {
    ownerKey?: string;
    origin?: string;
    chargeQuota?: boolean;
    hasLease?: boolean;
  };
  if (!ownerKey) return new Response("Bad request", { status: 400 });

  let leaseHeld = Boolean(hasLease);
  if (!leaseHeld) {
    leaseHeld = await acquireNightshiftLease(ownerKey);
    if (!leaseHeld) return new Response("Already running", { status: 202 });
  }

  const resolvedOrigin = origin || process.env.URL?.trim() || new URL(req.url).origin;
  const { userId, wsId } = decodeOwner(ownerKey);

  try {
    await runWithData(
      userId,
      resolvedOrigin,
      async () => {
        const state = getState();
        if (!state.business) return;
        let charged = false;
        if (chargeQuota) {
          if (!state.autopilot?.enabled) return;
          await syncBilling();
          if (hosted() && !allowance().pro) {
            state.autopilot.lastSummary = "Nightshift skipped — Pro subscription is required.";
            save();
            return;
          }
          try {
            await spend(COSTS.nightshift);
            charged = true;
          } catch {
            state.autopilot.lastSummary = "Nightshift skipped — monthly AI action allowance reached.";
            save();
            return;
          }
        }

        let produced = 0;
        try {
          const result = (await runUserNightshift(resolvedOrigin)) as
            | { summary?: string; added?: number; sent?: number; drafted?: number }
            | void;
          if (result && typeof result === "object") {
            produced = (result.added ?? 0) + (result.sent ?? 0) + (result.drafted ?? 0);
          }
          await registerAutopilotTarget(userId, wsId, Boolean(getState().autopilot?.enabled), getState().autopilot?.lastRunAt);
        } catch (err) {
          // Only refund credits if zero real leads, emails, or drafts were produced.
          if (charged && produced === 0) await refundSpend(COSTS.nightshift);
          throw err;
        }
      },
      wsId
    );
  } catch (err) {
    reportError(err, { fn: "run-nightshift", ownerKey });
  } finally {
    await releaseNightshiftLease(ownerKey);
  }
  return new Response("OK", { status: 200 });
};

export const config = { background: true };
