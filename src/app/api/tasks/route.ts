import { withData } from "@/lib/data";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { refundTaskCredits, retryTask } from "@/lib/engine";
import { blockedReason, recoverStaleRuns, startTask } from "@/lib/ai";
import {
  createTask,
  deleteTask,
  getActiveCompanyId,
  getTask,
  listAgents,
  listTasks,
  updateTask,
} from "@/lib/store";
import { generateId } from "@/lib/utils";
import type { Task } from "@/types/polsia";

const createTaskSchema = z.object({
  companyId: z.string().trim().optional(),
  agentId: z.string().trim().optional(),
  title: z.string().trim().min(1, "Task title is required.").max(180),
  description: z.string().trim().max(2000).optional().default(""),
  category: z
    .enum([
      "engineering",
      "marketing",
      "design",
      "support",
      "nightshift",
      "infra",
      "analytics",
      "billing",
      "research",
      "finance",
    ])
    .optional()
    .default("engineering"),
  priority: z.enum(["low", "medium", "high", "urgent"]).optional().default("medium"),
  creditCost: z.number().int().min(0).max(100).optional().default(1),
  status: z.enum(["queued", "running", "completed", "failed", "cancelled"]).optional().default("queued"),
});

const patchTaskSchema = z.object({
  id: z.string().trim().min(1),
  action: z.enum(["retry", "cancel", "fail", "complete", "update"]).optional(),
  title: z.string().trim().min(1).max(180).optional(),
  description: z.string().trim().max(2000).optional(),
  status: z.enum(["queued", "running", "completed", "failed", "cancelled"]).optional(),
  priority: z.enum(["low", "medium", "high", "urgent"]).optional(),
  progress: z.number().min(0).max(100).optional(),
  summary: z.string().optional(),
});

async function handleGET(req: NextRequest) {
  try {
    recoverStaleRuns();
    const id = req.nextUrl.searchParams.get("id");
    if (id) {
      const task = getTask(id);
      if (!task) {
        return NextResponse.json({ error: "Task not found" }, { status: 404 });
      }
      return NextResponse.json({ data: task });
    }

    const companyId = req.nextUrl.searchParams.get("companyId");
    const statusFilter = req.nextUrl.searchParams.get("status");
    const categoryFilter = req.nextUrl.searchParams.get("category");

    let tasks = listTasks(companyId ? getActiveCompanyId(companyId) : undefined);
    if (statusFilter && statusFilter !== "all") {
      if (statusFilter === "refunded") {
        tasks = tasks.filter((t) => Boolean(t.refunded));
      } else {
        tasks = tasks.filter((t) => t.status === statusFilter);
      }
    }
    if (categoryFilter && categoryFilter !== "all") {
      tasks = tasks.filter((t) => t.category === categoryFilter);
    }

    return NextResponse.json({ data: tasks });
  } catch (err) {
    return NextResponse.json(
      { error: "Failed to load tasks", details: err instanceof Error ? err.message : undefined },
      { status: 500 }
    );
  }
}

async function handlePOST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const parsed = createTaskSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid task payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const companyId = getActiveCompanyId(parsed.data.companyId);
    const agents = listAgents(companyId);
    const defaultAgentId =
      parsed.data.agentId ||
      agents.find((a) => a.role === "engineering")?.id ||
      agents[0]?.id ||
      "ag_elena";

    if (parsed.data.status === "queued" || parsed.data.status === "running") {
      const cost = Math.max(1, parsed.data.creditCost);
      const blocked = blockedReason(companyId, defaultAgentId, cost);
      if (blocked) return NextResponse.json({ error: blocked }, { status: 409 });
      const started = startTask({
        companyId,
        agentId: defaultAgentId,
        title: parsed.data.title,
        description: parsed.data.description || parsed.data.title,
        category: parsed.data.category,
        priority: parsed.data.priority,
        creditCost: cost,
      });
      return NextResponse.json({ data: started, message: "Task started." }, { status: 201 });
    }

    const now = new Date().toISOString();
    const task: Task = {
      id: generateId("task"),
      companyId,
      agentId: defaultAgentId,
      title: parsed.data.title,
      description: parsed.data.description,
      category: parsed.data.category,
      priority: parsed.data.priority,
      status: parsed.data.status,
      progress: parsed.data.status === "completed" ? 100 : 0,
      creditCost: parsed.data.creditCost,
      verificationStatus: parsed.data.status === "completed" ? "verified" : "pending",
      logs: [
        {
          id: generateId("lg"),
          timestamp: now,
          level: "info",
          message: `Task queued by founder (${parsed.data.priority} priority).`,
        },
      ],
      startedAt: undefined,
      createdAt: now,
      updatedAt: now,
    };

    const created = createTask(task);
    return NextResponse.json({ data: created, message: "Task created." }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: "Failed to create task", details: err instanceof Error ? err.message : undefined },
      { status: 500 }
    );
  }
}

async function handlePATCH(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const parsed = patchTaskSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid task update payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { id, action, ...rest } = parsed.data;

    if (action === "retry") {
      const result = retryTask(id);
      if (!result) {
        return NextResponse.json({ error: "Task not found" }, { status: 404 });
      }
      return NextResponse.json({
        data: result.task,
        company: result.company,
        message: result.message,
      });
    }

    const patch: Partial<Task> = { ...rest };
    if (action === "cancel") {
      patch.status = "cancelled";
      patch.completedAt = new Date().toISOString();
    } else if (action === "fail") {
      patch.status = "failed";
      patch.completedAt = new Date().toISOString();
    } else if (action === "complete") {
      patch.status = "completed";
      patch.progress = 100;
      patch.verificationStatus = "verified";
      patch.completedAt = new Date().toISOString();
    }

    const updated = updateTask(id, patch);
    if (!updated) {
      return NextResponse.json({ error: "Task not found" }, { status: 404 });
    }

    // 100% Auto-Refund guarantee on failed or cancelled tasks
    if (updated.status === "failed" || updated.status === "cancelled") {
      const refund = refundTaskCredits(
        id,
        `100% Auto-Refund: "${updated.title}" was ${updated.status}.`
      );
      if (refund) {
        return NextResponse.json({
          data: refund.task,
          company: refund.company,
          ledgerEntry: refund.ledgerEntry,
          message: refund.alreadyRefunded
            ? "Task updated."
            : `Task ${updated.status}. +${refund.task.refundAmount ?? updated.creditCost} credit(s) auto-refunded.`,
        });
      }
    }

    return NextResponse.json({ data: updated, message: "Task updated." });
  } catch (err) {
    return NextResponse.json(
      { error: "Failed to update task", details: err instanceof Error ? err.message : undefined },
      { status: 500 }
    );
  }
}

async function handleDELETE(req: NextRequest) {
  try {
    const id = req.nextUrl.searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Missing task id" }, { status: 400 });
    }
    const deleted = deleteTask(id);
    if (!deleted) {
      return NextResponse.json({ error: "Task not found" }, { status: 404 });
    }
    return NextResponse.json({ data: { id, deleted: true }, message: "Task deleted." });
  } catch (err) {
    return NextResponse.json(
      { error: "Failed to delete task", details: err instanceof Error ? err.message : undefined },
      { status: 500 }
    );
  }
}

export const GET = withData(handleGET);
export const POST = withData(handlePOST);
export const PATCH = withData(handlePATCH);
export const DELETE = withData(handleDELETE);
