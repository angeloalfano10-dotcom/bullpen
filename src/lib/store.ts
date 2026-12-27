import fs from "node:fs";
import path from "node:path";
import { hosted, requestData } from "./data";
import { emptyState, type State } from "./state";

const FILE = path.join(process.cwd(), ".data", "bullpen.json");
const globals = globalThis as { __state?: State };

/** The saved state. Change it, then call save(). */
export function getState(): State {
  const request = requestData.getStore();
  if (request) return request.data;
  if (hosted()) throw new Error("Saved data was used outside withData().");
  if (!globals.__state) {
    try {
      globals.__state = { ...emptyState(), ...(JSON.parse(fs.readFileSync(FILE, "utf8")) as State) };
    } catch {
      // Keep a copy of a damaged file before starting fresh.
      if (fs.existsSync(FILE)) fs.copyFileSync(FILE, `${FILE}.damaged-${Date.now()}`);
      globals.__state = emptyState();
    }
  }
  return globals.__state;
}

export function save(): void {
  const request = requestData.getStore();
  if (request) {
    request.dirty = true;
    return;
  }
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  fs.writeFileSync(`${FILE}.tmp`, JSON.stringify(getState(), null, 2));
  fs.renameSync(`${FILE}.tmp`, FILE);
}

export const newId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
