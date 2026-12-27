import { withData } from "@/lib/data";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getActiveCompanyId, getSettings, updateSettings } from "@/lib/store";

const channelSchema = z.object({
  channel: z.enum(["web", "sms", "whatsapp", "telegram", "email"]),
  enabled: z.boolean(),
  handle: z.string().trim(),
  verified: z.boolean(),
  syncStatus: z.enum(["connected", "disconnected", "pending"]),
});

const patchSettingsSchema = z.object({
  companyId: z.string().trim().optional(),
  companyName: z.string().trim().min(1).max(120).optional(),
  tagline: z.string().trim().max(240).optional(),
  supportEmail: z.string().trim().email().optional(),
  timezone: z.string().trim().optional(),
  defaultChannel: z.enum(["web", "sms", "whatsapp", "telegram", "email"]).optional(),
  theme: z.enum(["light", "dark", "system"]).optional(),
  guardrails: z
    .object({
      level: z.enum(["supervised", "balanced", "autonomous"]).optional(),
      maxAutoSpendUsd: z.number().min(0).optional(),
      maxAutoCreditsPerTask: z.number().int().min(1).optional(),
      requireApprovalForDeploys: z.boolean().optional(),
      requireApprovalForEmails: z.boolean().optional(),
      requireApprovalForAds: z.boolean().optional(),
      requireApprovalForDbWrites: z.boolean().optional(),
    })
    .optional(),
  channels: z.array(channelSchema).optional(),
  notifications: z
    .object({
      approvalRequired: z.boolean().optional(),
      nightshiftSummary: z.boolean().optional(),
      taskFailures: z.boolean().optional(),
      weeklyRevenueReport: z.boolean().optional(),
      lowCreditsThreshold: z.number().int().min(0).optional(),
      emailDigest: z.enum(["instant", "daily", "weekly", "off"]).optional(),
    })
    .optional(),
});

async function handleGET(req: NextRequest) {
  try {
    const companyIdParam = req.nextUrl.searchParams.get("companyId");
    const companyId = getActiveCompanyId(companyIdParam);
    const settings = getSettings(companyId);

    if (!settings) {
      return NextResponse.json({ error: "Settings not found" }, { status: 404 });
    }
    return NextResponse.json({ data: settings });
  } catch (err) {
    return NextResponse.json(
      { error: "Failed to load settings", details: err instanceof Error ? err.message : undefined },
      { status: 500 }
    );
  }
}

async function handlePATCH(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const parsed = patchSettingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid settings payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const companyId = getActiveCompanyId(parsed.data.companyId);
    const { companyId: _ignored, guardrails, notifications, ...rest } = parsed.data;
    void _ignored;

    const current = getSettings(companyId);
    const updated = updateSettings(companyId, {
      ...rest,
      ...(guardrails && current
        ? { guardrails: { ...current.guardrails, ...guardrails } }
        : {}),
      ...(notifications && current
        ? { notifications: { ...current.notifications, ...notifications } }
        : {}),
    });

    return NextResponse.json({ data: updated, message: "Settings saved." });
  } catch (err) {
    return NextResponse.json(
      { error: "Failed to update settings", details: err instanceof Error ? err.message : undefined },
      { status: 500 }
    );
  }
}

export const GET = withData(handleGET);
export const PATCH = withData(handlePATCH);
