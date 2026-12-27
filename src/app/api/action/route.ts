import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { startTask } from "@/lib/ai";
import { withUser } from "@/lib/api";
import { spend } from "@/lib/billing";
import { view } from "@/lib/view";
import { LlmError } from "@/lib/llm";
import { QUESTS } from "@/lib/quests";
import { emptyState, type Task } from "@/lib/state";
import { getState, newId, save } from "@/lib/store";

const text = (max: number) => z.string().trim().max(max);
const action = z.discriminatedUnion("type", [
  z.object({ type: z.literal("startQuest"), quest: z.string() }),
  z.object({ type: z.literal("startTask"), id: z.string() }),
  z.object({ type: z.literal("deleteTask"), id: z.string() }),
  z.object({ type: z.literal("tick"), quest: z.string() }),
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
]);

export const POST = withUser(async (req: NextRequest, user) => {
    const parsed = action.safeParse(await req.json().catch(() => null));
    if (!parsed.success) throw new LlmError(parsed.error.issues[0]?.message ?? "That didn't work.", 400);
    const input = parsed.data;
    const state = getState();

    if (input.type === "startQuest") {
      const quest = QUESTS.find((q) => q.id === input.quest);
      if (!quest?.agent || !quest.brief) throw new LlmError("That step can't be started.", 400);
      if (!state.tasks.some((t) => t.quest === quest.id && t.status === "running")) {
        const at = new Date().toISOString();
        const task: Task = { id: newId(), agent: quest.agent, title: quest.title, brief: quest.brief, quest: quest.id, status: "proposed", createdAt: at, updatedAt: at };
        await spend();
        state.tasks = [task, ...state.tasks.filter((t) => !(t.quest === quest.id && t.status === "failed"))];
        startTask(task);
      }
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
      const kind = QUESTS.find((q) => q.id === input.quest)?.kind;
      if (kind !== "you" && kind !== "flyer") throw new LlmError("That step ticks itself.", 400);
      state.checked = state.checked.includes(input.quest)
        ? state.checked.filter((id) => id !== input.quest)
        : [...state.checked, input.quest];
    } else if (input.type === "savePage") {
      if (!state.page) throw new LlmError("Choose your business first.", 400);
      Object.assign(state.page, input.page, { points: input.page.points.filter(Boolean) });
    } else if (input.type === "publish") {
      if (!state.page) throw new LlmError("Choose your business first.", 400);
      state.page.published = input.on;
    } else {
      const { billing, usage } = state;
      Object.assign(state, emptyState(), { billing, usage });
    }
    save();
    return NextResponse.json(view(user));
});
