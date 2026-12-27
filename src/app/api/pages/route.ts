import { withData } from "@/lib/data";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  createPage,
  deletePage,
  getActiveCompanyId,
  getPage,
  listPages,
  updatePage,
} from "@/lib/store";
import { generateId, slugify } from "@/lib/utils";
import type { SitePage } from "@/types/polsia";

const sectionSchema = z.object({
  id: z.string().trim().min(1),
  type: z.enum(["hero", "features", "pricing", "testimonials", "cta", "faq", "custom"]),
  heading: z.string().trim(),
  subheading: z.string().optional(),
  body: z.string(),
  ctaLabel: z.string().optional(),
  ctaHref: z.string().optional(),
  visible: z.boolean().default(true),
});

const createPageSchema = z.object({
  companyId: z.string().trim().optional(),
  title: z.string().trim().min(1).max(120),
  slug: z.string().trim().optional(),
  path: z.string().trim().optional(),
  seoTitle: z.string().trim().optional(),
  seoDescription: z.string().trim().optional(),
  status: z.enum(["draft", "deploying", "live", "archived"]).optional().default("draft"),
  isHome: z.boolean().optional().default(false),
  sections: z.array(sectionSchema).optional(),
});

const patchPageSchema = z.object({
  id: z.string().trim().min(1),
  action: z.enum(["publish", "connect_domain", "update"]).optional(),
  title: z.string().trim().min(1).max(120).optional(),
  slug: z.string().trim().optional(),
  path: z.string().trim().optional(),
  seoTitle: z.string().trim().optional(),
  seoDescription: z.string().trim().optional(),
  customDomain: z.string().trim().optional(),
  status: z.enum(["draft", "deploying", "live", "archived"]).optional(),
  sections: z.array(sectionSchema).optional(),
  deployNote: z.string().trim().optional(),
});

async function handleGET(req: NextRequest) {
  try {
    const id = req.nextUrl.searchParams.get("id");
    if (id) {
      const page = getPage(id);
      if (!page) {
        return NextResponse.json({ error: "Page not found" }, { status: 404 });
      }
      return NextResponse.json({ data: page });
    }

    const companyId = req.nextUrl.searchParams.get("companyId");
    const pages = listPages(companyId ? getActiveCompanyId(companyId) : undefined);
    return NextResponse.json({ data: pages });
  } catch (err) {
    return NextResponse.json(
      { error: "Failed to load pages", details: err instanceof Error ? err.message : undefined },
      { status: 500 }
    );
  }
}

async function handlePOST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const parsed = createPageSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid page payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const now = new Date().toISOString();
    const companyId = getActiveCompanyId(parsed.data.companyId);
    const slug = parsed.data.slug ? slugify(parsed.data.slug) : slugify(parsed.data.title) || "page";

    const page: SitePage = {
      id: generateId("pg"),
      companyId,
      title: parsed.data.title,
      slug,
      path: parsed.data.path || (parsed.data.isHome ? "/" : `/${slug}`),
      seoTitle: parsed.data.seoTitle || parsed.data.title,
      seoDescription: parsed.data.seoDescription || `${parsed.data.title} — powered by Bullpen.`,
      status: parsed.data.status,
      isHome: parsed.data.isHome,
      sections:
        parsed.data.sections && parsed.data.sections.length > 0
          ? parsed.data.sections
          : [
              {
                id: generateId("sec"),
                type: "hero",
                heading: parsed.data.title,
                subheading: "Generated autonomously by Bullpen.",
                body: "Edit this section inline or ask your AI Co-Founder to refine the copy.",
                ctaLabel: "Get started",
                ctaHref: "/signup",
                visible: true,
              },
            ],
      deployments: [],
      views30d: 0,
      conversionRate: 0,
      createdAt: now,
      updatedAt: now,
    };

    const created = createPage(page);
    return NextResponse.json({ data: created, message: "Page created." }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: "Failed to create page", details: err instanceof Error ? err.message : undefined },
      { status: 500 }
    );
  }
}

async function handlePATCH(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const parsed = patchPageSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid page update payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { id, action, deployNote, ...rest } = parsed.data;
    const existing = getPage(id);
    if (!existing) {
      return NextResponse.json({ error: "Page not found" }, { status: 404 });
    }

    const now = new Date().toISOString();
    const patch: Partial<SitePage> = { ...rest };

    if (action === "publish") {
      const nextVersion = `v1.${existing.deployments.length + 1}.0`;
      patch.status = "live";
      patch.lastPublishedAt = now;
      patch.deployments = [
        {
          id: generateId("dep"),
          version: nextVersion,
          status: "success",
          note: deployNote || "Published live via Site Builder",
          deployedAt: now,
        },
        ...existing.deployments,
      ];
    }

    const updated = updatePage(id, patch);
    return NextResponse.json({
      data: updated,
      message: action === "publish" ? "Page published live." : "Page saved.",
    });
  } catch (err) {
    return NextResponse.json(
      { error: "Failed to update page", details: err instanceof Error ? err.message : undefined },
      { status: 500 }
    );
  }
}

async function handleDELETE(req: NextRequest) {
  try {
    const id = req.nextUrl.searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Missing page id" }, { status: 400 });
    }
    const deleted = deletePage(id);
    if (!deleted) {
      return NextResponse.json({ error: "Page not found" }, { status: 404 });
    }
    return NextResponse.json({ data: { id, deleted: true }, message: "Page deleted." });
  } catch (err) {
    return NextResponse.json(
      { error: "Failed to delete page", details: err instanceof Error ? err.message : undefined },
      { status: 500 }
    );
  }
}

export const GET = withData(handleGET);
export const POST = withData(handlePOST);
export const PATCH = withData(handlePATCH);
export const DELETE = withData(handleDELETE);
