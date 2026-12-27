// Daily Autopilot Nightshift: runs Marcus lead replenishment + Maya follow-ups + Morning Briefing for opted-in workspaces.
import { runUserNightshift } from "../../src/lib/ai";
import { listAutopilotTargets, runWithData } from "../../src/lib/data";
import { getState } from "../../src/lib/store";

const MAX_PER_RUN = 25;
const MIN_GAP_MS = 18 * 60 * 60 * 1000;

export default async () => {
  const origin = process.env.URL?.trim() || process.env.DEPLOY_PRIME_URL?.trim() || "https://localhost";
  const targets = (await listAutopilotTargets()).slice(0, MAX_PER_RUN);
  for (const target of targets) {
    try {
      await runWithData(
        target.userId,
        origin,
        async () => {
          const state = getState();
          if (!state.autopilot?.enabled || !state.business) return;
          if (state.autopilot.lastRunAt && Date.now() - Date.parse(state.autopilot.lastRunAt) < MIN_GAP_MS) return;
          await runUserNightshift(origin);
        },
        target.wsId
      );
    } catch (err) {
      console.error(`Nightshift failed for ${target.userId}/${target.wsId}:`, err);
    }
  }
};

export const config = { schedule: "0 7 * * *" };
