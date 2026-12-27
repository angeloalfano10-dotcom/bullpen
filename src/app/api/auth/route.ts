import { withData } from "@/lib/data";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  clearSession,
  getActiveCompanyId,
  getSession,
  setSession,
} from "@/lib/store";
import { generateId } from "@/lib/utils";
import type { UserSession } from "@/types/polsia";

const authSchema = z.object({
  action: z.enum(["login", "signup", "magic_link", "demo", "logout"]).optional().default("login"),
  provider: z.enum(["email", "magic_link", "demo"]).optional(),
  email: z.string().trim().email("Enter a valid email address.").optional(),
  password: z.string().min(1).optional(),
  name: z.string().trim().max(120).optional(),
});

function buildInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "PO";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

async function handleGET() {
  try {
    const session = getSession();
    return NextResponse.json({ data: session });
  } catch (err) {
    return NextResponse.json(
      { error: "Failed to load session", details: err instanceof Error ? err.message : undefined },
      { status: 500 }
    );
  }
}

async function handlePOST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const parsed = authSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid authentication request", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { action, provider, email, password, name } = parsed.data;

    if (action === "logout") {
      clearSession();
      return NextResponse.json({ data: null, message: "Signed out." });
    }

    if (action === "magic_link") {
      if (!email) {
        return NextResponse.json({ error: "Email address is required for magic link." }, { status: 400 });
      }
      return NextResponse.json({
        data: {
          sent: true,
          email,
          provider: "magic_link",
        },
        message: `Magic sign-in link sent to ${email}.`,
      });
    }

    const now = new Date();
    const expires = new Date(now.getTime() + 7 * 24 * 3_600_000);
    const activeCompanyId = getActiveCompanyId();

    if (action === "demo" || provider === "demo") {
      const session: UserSession = {
        id: generateId("sess"),
        userId: "usr_demo_maya",
        email: "maya@cinderink.co",
        name: "Maya Lin",
        avatarInitials: "ML",
        role: "owner",
        activeCompanyId,
        authenticated: true,
        provider: "demo",
        createdAt: now.toISOString(),
        expiresAt: expires.toISOString(),
      };
      setSession(session);
      return NextResponse.json({ data: session, message: "Signed in to demo workspace." });
    }

    if (!email) {
      return NextResponse.json({ error: "Email address is required." }, { status: 400 });
    }

    if (action === "signup" && (!password || password.length < 8)) {
      return NextResponse.json(
        { error: "Password must be at least 8 characters." },
        { status: 400 }
      );
    }

    const displayName =
      name?.trim() ||
      email
        .split("@")[0]
        .replace(/[._-]+/g, " ")
        .replace(/\b\w/g, (c) => c.toUpperCase());

    const session: UserSession = {
      id: generateId("sess"),
      userId: generateId("usr"),
      email: email.toLowerCase(),
      name: displayName,
      avatarInitials: buildInitials(displayName),
      role: "owner",
      activeCompanyId,
      authenticated: true,
      provider: provider ?? "email",
      createdAt: now.toISOString(),
      expiresAt: expires.toISOString(),
    };

    setSession(session);
    return NextResponse.json(
      {
        data: session,
        message: action === "signup" ? "Account created." : "Signed in.",
      },
      { status: action === "signup" ? 201 : 200 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: "Authentication failed", details: err instanceof Error ? err.message : undefined },
      { status: 500 }
    );
  }
}

async function handleDELETE() {
  try {
    clearSession();
    return NextResponse.json({ data: null, message: "Signed out." });
  } catch (err) {
    return NextResponse.json(
      { error: "Failed to sign out", details: err instanceof Error ? err.message : undefined },
      { status: 500 }
    );
  }
}

export const GET = withData(handleGET);
export const POST = withData(handlePOST);
export const DELETE = withData(handleDELETE);
