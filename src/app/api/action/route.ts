import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { startTask } from "@/lib/ai";
import { withUser } from "@/lib/api";
import { spend } from "@/lib/billing";
import { view } from "@/lib/view";
import { LlmError } from "@/lib/llm";
import { checkSite } from "@/lib/site-check";
import { runSales, salesActions, type SalesAction } from "@/lib/sales";
import { emptyState, type Task } from "@/lib/state";
import { getState, newId, save } from "@/lib/store";

const text = (max: number) => z.string().trim().max(max);
const action = z.discriminatedUnion("type", [
  z.object({ type: z.literal("startFix"), id: z.string() }),
  z.object({ type: z.literal("recheck") }),
  z.object({ type: z.literal("startTask"), id: z.string() }),
  z.object({ type: z.literal("deleteTask"), id: z.string() }),
  z.object({ type: z.literal("tick"), id: z.string(), on: z.boolean() }),
  z.object({
    type: z.literal("savePage"),
    page: z.object({
      headline: text(120).min(1, "Add a headline."),
      subheadline: text(240),
      points: z.array(text(160)).max(6),
      price: text(60),
      button: text(40),
      contact: text(120),
    }),
  }),
  z.object({ type: z.literal("publish"), on: z.boolean() }),
  z.object({ type: z.literal("reset") }),
  ...salesActions,
]);

export const POST = withUser(async (req: NextRequest, user) => {
    const parsed = action.safeParse(await req.json().catch(() => null));
    if (!parsed.success) throw new LlmError(parsed.error.issues[0]?.message ?? "That didn't work.", 400);
    const input = parsed.data;
    const state = getState();

    if (input.type === "startFix") {
      const fix = state.fixes.find((f) => f.id === input.id);
      if (!fix || fix.kind !== "work") throw new LlmError("That fix can't be started.", 400);
      if (!state.tasks.some((t) => t.fix === fix.id && t.status === "running")) {
        const at = new Date().toISOString();
        const task: Task = { id: newId(), agent: fix.agent, title: fix.title, brief: `${fix.brief}\n\nWhat we noticed: ${fix.seen}\nHand over: ${fix.get}`, fix: fix.id, status: "proposed", createdAt: at, updatedAt: at };
        await spend();
        state.tasks = [task, ...state.tasks.filter((t) => !(t.fix === fix.id && t.status === "failed"))];
        startTask(task);
      }
    } else if (input.type === "recheck") {
      if (!state.site) throw new LlmError("There's no website to check.", 400);
      const { check, text } = await checkSite(state.site.url);
      state.site = { ...check, text, history: [...state.site.history, { at: new Date().toISOString(), score: check.score }].slice(-30) };
    } else if (input.type === "startTask") {
      const task = state.tasks.find((t) => t.id === input.id);
      if (!task) throw new LlmError("That task is gone.", 404);
      if (task.status !== "running") {
        await spend();
        startTask(task);
      }
    } else if (input.type === "deleteTask") {
      state.tasks = state.tasks.filter((t) => t.id !== input.id);
    } else if (input.type === "tick") {
      const rest = state.checked.filter((id) => id !== input.id);
      state.checked = input.on && state.fixes.some((f) => f.id === input.id) ? [...rest, input.id] : rest;
    } else if (input.type === "savePage") {
      if (!state.page) throw new LlmError("Tell us about your business first.", 400);
      Object.assign(state.page, input.page, { points: input.page.points.filter(Boolean) });
    } else if (input.type === "publish") {
      if (!state.page) throw new LlmError("Tell us about your business first.", 400);
      state.page.published = input.on;
    } else if (input.type === "reset") {
      const { billing, usage } = state;
      Object.assign(state, emptyState(), { billing, usage });
    } else {
      await runSales(input as SalesAction, user.id);
    }
    save();
    return NextResponse.json(view(user));
});
