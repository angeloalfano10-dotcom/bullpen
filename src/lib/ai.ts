// What the AI employees actually do: chat, and carry out approved work.
import { commit, hosted, refresh, requestData } from "./data";
import { complete, LlmError, requireKey, type LlmMessage, type LlmTool } from "./llm";
import { runKey } from "./run-key";
import {
  addChatMessage,
  appendCreditLedger,
  createApproval,
  createTask,
  getAgent,
  getCompany,
  getTask,
  listAgents,
  listChatMessages,
  listTasks,
  updateAgent,
  updateCompany,
  updateTask,
} from "./store";
import { generateId } from "./utils";
import type { Agent, ApprovalCard, ChannelType, ChatMessage, Company, ID, Task } from "@/types/polsia";

const globalForRuns = globalThis as unknown as { __polsiaRuns?: Set<string> };
const inFlight = (globalForRuns.__polsiaRuns ??= new Set<string>());

function systemPrompt(agent: Agent, company: Company): string {
  const team = listAgents(company.id)
    .map((a) => `${a.name} (${a.title})`)
    .join(", ");
  const recent = listTasks(company.id)
    .filter((t) => t.aiRun && t.status === "completed" && t.result)
    .slice(0, 4)
    .map((t) => `### ${t.title}\n${t.result!.slice(0, 1500)}`)
    .join("\n\n");

  return [
    `You are ${agent.name}, the ${agent.title} on a small AI team working for the founder of "${company.name}".`,
    agent.description,
    `Business: ${company.tagline || company.description}`,
    `Industry: ${company.industry}. Location: ${[company.city, company.country].filter(Boolean).join(", ") || "not set"}.`,
    `Teammates: ${team}.`,
    agent.instructions ? `The founder's standing instructions for you: ${agent.instructions}` : "",
    "What you can do: think, research, plan, and write finished drafts (copy, emails, outreach, page text, code, spreadsheets as tables).",
    "What you cannot do: send email, publish or deploy a site, launch ads, charge money, or contact anyone. No such tools are connected. Never say or imply that you did any of these. Hand the founder the finished material and say what they need to do with it.",
    "Never invent facts, numbers, names, contacts, links or test results. If you do not know, say so.",
    "Be direct and concrete. Short replies in chat. Use light Markdown.",
    recent ? `Recent finished work by the team, for context:\n\n${recent}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

const PROPOSE_TASK: LlmTool = {
  type: "function",
  function: {
    name: "propose_task",
    description:
      "Offer to produce a substantial deliverable (research, a draft set, a plan, page copy, code). The founder sees an Approve button, and you do the work after they tap it. Do not use it for questions or short answers.",
    parameters: {
      type: "object",
      properties: {
        title: { type: "string", description: "Under 60 characters, starts with a verb." },
        what: { type: "string", description: "One sentence: the deliverable they will receive." },
        why: { type: "string", description: "One sentence: how it helps the business." },
        brief: { type: "string", description: "Full instructions to yourself, including every detail from the chat." },
      },
      required: ["title", "what", "why", "brief"],
    },
  },
};

/** Picks the teammate a message is for: explicit id, then "@name", then the cofounder. */
function resolveAgent(companyId: ID, content: string, agentId?: ID): Agent {
  const agents = listAgents(companyId);
  const mention = content.match(/^@(\w+)/)?.[1]?.toLowerCase();
  const agent =
    agents.find((a) => a.id === agentId) ??
    agents.find((a) => a.name.toLowerCase() === mention) ??
    agents.find((a) => a.role === "cofounder") ??
    agents[0];
  if (!agent) throw new LlmError("This business has no AI employees yet.", 404);
  return agent;
}

export async function chatTurn(input: {
  companyId: ID;
  content: string;
  channel: ChannelType;
  agentId?: ID;
  onDelta?: (text: string) => void;
}): Promise<{ userMessage: ChatMessage; agentMessage: ChatMessage; approvalCard?: ApprovalCard }> {
  requireKey();
  const company = getCompany(input.companyId);
  if (!company) throw new LlmError("Business not found.", 404);
  const agent = resolveAgent(company.id, input.content, input.agentId);
  const content = input.content.replace(new RegExp(`^@${agent.name}\\s+`, "i"), "").trim();
  const sentAt = new Date().toISOString();

  const history: LlmMessage[] = listChatMessages(company.id)
    .filter((m) => m.agentId === agent.id && m.sender !== "system")
    .slice(-20)
    .map((m) => ({
      role: m.sender === "user" ? ("user" as const) : ("assistant" as const),
      content: m.content,
    }));

  const reply = await complete({
    messages: [
      { role: "system", content: systemPrompt(agent, company) },
      ...history,
      { role: "user", content },
    ],
    tools: [PROPOSE_TASK],
    // Searching the web adds many seconds, so only do it when the message asks for it.
    web: agent.role === "research" && /\b(search|research|find|look up|latest|current|competitors?|prices?|near|local)\b/i.test(content),
    effort: "none",
    maxTokens: 2000,
    onDelta: input.onDelta,
  });
  await refresh();

  let approvalCard: ApprovalCard | undefined;
  const call = reply.toolCalls.find((c) => c.name === "propose_task");
  if (call) {
    try {
      const args = JSON.parse(call.arguments) as Record<string, string>;
      const cost = agent.creditCost ?? 2;
      approvalCard = createApproval({
        id: generateId("apr"),
        companyId: company.id,
        agentId: agent.id,
        type: agent.role === "research" ? "research" : "task",
        title: String(args.title).slice(0, 120),
        what: String(args.what),
        why: String(args.why),
        costLabel: `${cost} ${cost === 1 ? "credit" : "credits"}`,
        verifyGate: "You review the result. Credits are refunded if the run fails.",
        summary: String(args.what),
        rationale: String(args.why),
        proposedAction: String(args.brief),
        impactLabel: "Draft for your review",
        estimatedCreditCost: cost,
        riskLevel: "low",
        status: "pending",
        createdAt: sentAt,
      });
    } catch {
      // Malformed tool arguments: keep the text reply and skip the card.
    }
  }

  let text =
    reply.text ||
    (approvalCard ? `I can do that. Approve the card and I'll get started.` : "");
  if (reply.truncated) text += "\n\n_(Cut off at the length limit. Ask me to continue.)_";
  if (!text) throw new LlmError("The model returned an empty reply. Try again.");

  const userMessage: ChatMessage = {
    id: generateId("msg"),
    companyId: company.id,
    channel: input.channel,
    sender: "user",
    agentId: agent.id,
    content,
    read: true,
    createdAt: sentAt,
  };
  const agentMessage: ChatMessage = {
    id: generateId("msg"),
    companyId: company.id,
    channel: input.channel,
    sender: "agent",
    agentId: agent.id,
    content: text,
    proposalCardId: approvalCard?.id,
    proposalCard: approvalCard,
    read: true,
    createdAt: new Date().toISOString(),
  };
  addChatMessage(userMessage);
  addChatMessage(agentMessage);
  updateAgent(agent.id, { lastActiveAt: agentMessage.createdAt });

  return { userMessage, agentMessage, approvalCard };
}

// ---------------------------------------------------------------------------
// Background task runs
// ---------------------------------------------------------------------------

function moveCredits(task: Task, amount: number, type: "reserve" | "refund", reason: string): void {
  const company = getCompany(task.companyId);
  if (!company || amount === 0) return;
  const balance = Math.max(0, company.creditBalance + amount);
  updateCompany(company.id, {
    creditBalance: balance,
    creditsUsedThisMonth: Math.max(0, company.creditsUsedThisMonth - amount),
  });
  appendCreditLedger({
    id: generateId("cled"),
    companyId: company.id,
    type,
    amount,
    balanceAfter: balance,
    reason,
    taskId: task.id,
    approvalId: task.approvalId,
    agentId: task.agentId,
    createdAt: new Date().toISOString(),
  });
}

export function creditsUsedToday(agentId: ID, companyId: ID): number {
  const today = new Date().toDateString();
  return listTasks(companyId)
    .filter((t) => t.aiRun && t.agentId === agentId && !t.refunded && new Date(t.createdAt).toDateString() === today)
    .reduce((sum, t) => sum + t.creditCost, 0);
}

/** Why this agent can't start a task right now, or null if it can. */
export function blockedReason(companyId: ID, agentId: ID, cost: number): string | null {
  if (!process.env.OPENROUTER_API_KEY?.trim()) {
    return "No OpenRouter key yet. Add OPENROUTER_API_KEY in .env.local, or in your host's environment variables.";
  }
  const company = getCompany(companyId);
  if (!company) return "Business not found.";
  if (company.status === "paused") return "Everything is paused. Tap Resume All first.";
  const agent = getAgent(agentId);
  if (agent && (agent.enabled === false || agent.status === "paused")) {
    return `${agent.name} is paused. Turn them back on first.`;
  }
  if (company.creditBalance < cost) return "Not enough credits.";
  if (agent?.dailyCreditCap !== undefined && creditsUsedToday(agentId, companyId) + cost > agent.dailyCreditCap) {
    return `That would pass ${agent.name}'s daily cap of ${agent.dailyCreditCap} credits. Raise it in Settings.`;
  }
  return null;
}

function log(task: Task, level: "info" | "success" | "error", message: string) {
  return [...task.logs, { id: generateId("lg"), timestamp: new Date().toISOString(), level, message }];
}

function failRun(taskId: ID, message: string): void {
  const task = getTask(taskId);
  if (!task || task.status !== "running") return;
  updateTask(taskId, {
    status: "failed",
    summary: message,
    refunded: true,
    refundAmount: task.creditCost,
    completedAt: new Date().toISOString(),
    logs: log(task, "error", message),
  });
  moveCredits(task, task.creditCost, "refund", `Refund, run failed: ${task.title}`);
  updateAgent(task.agentId, { status: "active", currentActivity: `Failed: ${task.title}` });
}

export async function runTask(taskId: ID): Promise<void> {
  const task = getTask(taskId);
  const agent = task && getAgent(task.agentId);
  const company = task && getCompany(task.companyId);
  if (!task || !agent || !company || task.status !== "running") return;
  inFlight.add(taskId);
  try {
    const reply = await complete({
      messages: [
        { role: "system", content: systemPrompt(agent, company) },
        {
          role: "user",
          content: `The founder approved this task. Produce the finished deliverable now, in Markdown, with no preamble.\n\nTask: ${task.title}\n\n${task.description}\n\nEnd with a short "Your next step" section.`,
        },
      ],
      web: agent.role === "research",
      maxTokens: 10000,
    });
    let text = reply.text;
    if (!text) throw new LlmError("The model returned nothing.");
    if (reply.truncated) text += "\n\n_(Cut off at the length limit. Ask in chat for the rest.)_";

    await refresh();
    const current = getTask(taskId);
    // Cancelled (Pause All) while we were waiting: discard the output.
    if (!current || current.status !== "running") return;
    updateTask(taskId, {
      status: "completed",
      progress: 100,
      result: text,
      summary: "Ready for your review.",
      completedAt: new Date().toISOString(),
      logs: log(current, "success", "Deliverable written. Not yet reviewed."),
    });
    updateAgent(agent.id, {
      status: "active",
      currentActivity: `Finished: ${task.title}`,
      tasksCompleted: agent.tasksCompleted + 1,
      creditsConsumed: agent.creditsConsumed + task.creditCost,
      lastActiveAt: new Date().toISOString(),
    });
  } catch (err) {
    await refresh();
    failRun(taskId, err instanceof Error ? err.message : "The run failed.");
  } finally {
    inFlight.delete(taskId);
  }
}

/** Locally the run just continues in this process; on Netlify it goes to a background function. */
function runInBackground(taskId: ID): void {
  const request = requestData.getStore();
  if (!hosted() || !request) {
    void runTask(taskId);
    return;
  }
  request.after.push(async () => {
    const res = await fetch(`${process.env.URL || request.origin}/.netlify/functions/run-task`, {
      method: "POST",
      headers: { "x-run-key": await runKey() },
      body: JSON.stringify({ taskId }),
    }).catch(() => null);
    if (!res?.ok) {
      await commit();
      failRun(taskId, "Could not start the run. Retry it.");
    }
  });
}

/** Creates a running task, reserves credits and starts the model in the background. */
export function startTask(
  input: Pick<Task, "companyId" | "agentId" | "title" | "description" | "category" | "creditCost"> &
    Partial<Pick<Task, "approvalId" | "nightshiftId" | "priority">>
): Task {
  const now = new Date().toISOString();
  const task = createTask({
    priority: "medium",
    ...input,
    id: generateId("task"),
    status: "running",
    progress: 30,
    aiRun: true,
    refunded: false,
    logs: [{ id: generateId("lg"), timestamp: now, level: "info", message: "Started." }],
    startedAt: now,
    createdAt: now,
    updatedAt: now,
  });
  moveCredits(task, -task.creditCost, "reserve", `Reserved: ${task.title}`);
  updateAgent(task.agentId, { status: "working", currentActivity: `Working on: ${task.title}` });
  runInBackground(task.id);
  return task;
}

export function rerunTask(taskId: ID): Task | null {
  const existing = getTask(taskId);
  if (!existing) return null;
  if (existing.status === "running") return existing;
  const task = updateTask(taskId, {
    status: "running",
    progress: 30,
    aiRun: true,
    refunded: false,
    refundAmount: 0,
    result: undefined,
    summary: undefined,
    completedAt: undefined,
    logs: log(existing, "info", "Retrying."),
  });
  if (!task) return null;
  moveCredits(task, -task.creditCost, "reserve", `Retry: ${task.title}`);
  updateAgent(task.agentId, { status: "working", currentActivity: `Working on: ${task.title}` });
  runInBackground(task.id);
  return task;
}

/** Fail and refund runs that were cut off (server restart, or past Netlify's 15 minute limit). */
export function recoverStaleRuns(companyId?: ID): void {
  for (const task of listTasks(companyId)) {
    const lost = hosted()
      ? Date.now() - Date.parse(task.logs.at(-1)?.timestamp ?? task.createdAt) > 16 * 60_000
      : !inFlight.has(task.id);
    if (task.aiRun && task.status === "running" && lost) {
      failRun(task.id, "The run was interrupted. Retry it.");
    }
  }
}
