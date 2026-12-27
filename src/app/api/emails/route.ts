import { withData } from "@/lib/data";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  createEmail,
  deleteEmail,
  getActiveCompanyId,
  getCompany,
  getEmail,
  listEmails,
  updateEmail,
} from "@/lib/store";
import { generateId } from "@/lib/utils";
import type { EmailMessage, EmailThread } from "@/types/polsia";

const composeEmailSchema = z.object({
  companyId: z.string().trim().optional(),
  toEmail: z.string().trim().email("Valid recipient email required."),
  toName: z.string().trim().max(120).optional(),
  subject: z.string().trim().min(1, "Subject is required.").max(240),
  body: z.string().trim().min(1, "Body is required.").max(8000),
  labels: z.array(z.string().trim()).optional().default(["outbound"]),
});

const patchEmailSchema = z.object({
  id: z.string().trim().min(1),
  action: z.enum(["send_reply", "update", "mark_read", "archive"]).optional(),
  replyBody: z.string().trim().max(8000).optional(),
  aiDraftReply: z.string().trim().max(8000).optional(),
  autoReplyEnabled: z.boolean().optional(),
  unread: z.boolean().optional(),
  status: z.enum(["needs_approval", "auto_handled", "sent", "archived"]).optional(),
});

async function handleGET(req: NextRequest) {
  try {
    const id = req.nextUrl.searchParams.get("id");
    if (id) {
      const thread = getEmail(id);
      if (!thread) {
        return NextResponse.json({ error: "Email thread not found" }, { status: 404 });
      }
      return NextResponse.json({ data: thread });
    }

    const companyId = req.nextUrl.searchParams.get("companyId");
    const statusFilter = req.nextUrl.searchParams.get("status");
    let threads = listEmails(companyId ? getActiveCompanyId(companyId) : undefined);

    if (statusFilter && statusFilter !== "all") {
      threads = threads.filter((t) => t.status === statusFilter);
    }

    return NextResponse.json({ data: threads });
  } catch (err) {
    return NextResponse.json(
      { error: "Failed to load email threads", details: err instanceof Error ? err.message : undefined },
      { status: 500 }
    );
  }
}

async function handlePOST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const parsed = composeEmailSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid email payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const now = new Date().toISOString();
    const companyId = getActiveCompanyId(parsed.data.companyId);
    const company = getCompany(companyId);
    const fromEmail = `hello@${company?.domain ?? "polsia.app"}`;

    const msg: EmailMessage = {
      id: generateId("em"),
      fromName: company?.name ?? "Bullpen Workspace",
      fromEmail,
      toEmail: parsed.data.toEmail,
      body: parsed.data.body,
      direction: "outbound",
      sentByAgent: false,
      sentAt: now,
    };

    const thread: EmailThread = {
      id: generateId("th"),
      companyId,
      customerName: parsed.data.toName || parsed.data.toEmail.split("@")[0],
      customerEmail: parsed.data.toEmail,
      subject: parsed.data.subject,
      preview: parsed.data.body.slice(0, 120),
      status: "sent",
      priority: "normal",
      labels: parsed.data.labels,
      unread: false,
      autoReplyEnabled: true,
      messages: [msg],
      lastMessageAt: now,
      createdAt: now,
    };

    const created = createEmail(thread);
    return NextResponse.json({ data: created, message: "Email sent." }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: "Failed to send email", details: err instanceof Error ? err.message : undefined },
      { status: 500 }
    );
  }
}

async function handlePATCH(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const parsed = patchEmailSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid email update payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { id, action, replyBody, ...rest } = parsed.data;
    const existing = getEmail(id);
    if (!existing) {
      return NextResponse.json({ error: "Email thread not found" }, { status: 404 });
    }

    const now = new Date().toISOString();
    const patch: Partial<EmailThread> = { ...rest };

    if (action === "send_reply") {
      const text = (replyBody ?? existing.aiDraftReply ?? "").trim();
      if (!text) {
        return NextResponse.json({ error: "Reply body cannot be empty." }, { status: 400 });
      }
      const company = getCompany(existing.companyId);
      const outbound: EmailMessage = {
        id: generateId("em"),
        fromName: `${company?.name ?? "Bullpen"} Support`,
        fromEmail: `support@${company?.domain ?? "polsia.app"}`,
        toEmail: existing.customerEmail,
        body: text,
        direction: "outbound",
        sentByAgent: true,
        sentAt: now,
      };
      patch.messages = [...existing.messages, outbound];
      patch.status = "sent";
      patch.unread = false;
      patch.preview = text.slice(0, 120);
      patch.lastMessageAt = now;
      patch.aiDraftReply = undefined;
    } else if (action === "mark_read") {
      patch.unread = false;
    } else if (action === "archive") {
      patch.status = "archived";
      patch.unread = false;
    }

    const updated = updateEmail(id, patch);
    return NextResponse.json({
      data: updated,
      message: action === "send_reply" ? "Reply sent." : "Thread updated.",
    });
  } catch (err) {
    return NextResponse.json(
      { error: "Failed to update email thread", details: err instanceof Error ? err.message : undefined },
      { status: 500 }
    );
  }
}

async function handleDELETE(req: NextRequest) {
  try {
    const id = req.nextUrl.searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Missing email thread id" }, { status: 400 });
    }
    const deleted = deleteEmail(id);
    if (!deleted) {
      return NextResponse.json({ error: "Email thread not found" }, { status: 404 });
    }
    return NextResponse.json({ data: { id, deleted: true }, message: "Thread deleted." });
  } catch (err) {
    return NextResponse.json(
      { error: "Failed to delete email thread", details: err instanceof Error ? err.message : undefined },
      { status: 500 }
    );
  }
}

export const GET = withData(handleGET);
export const POST = withData(handlePOST);
export const PATCH = withData(handlePATCH);
export const DELETE = withData(handleDELETE);
