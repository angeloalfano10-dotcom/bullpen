import { withData } from "@/lib/data";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  addBrowserLog,
  addDbRow,
  getActiveCompanyId,
  getInfraService,
  listBrowserLogs,
  listDbTables,
  listInfraServices,
  updateInfraService,
} from "@/lib/store";
import { generateId } from "@/lib/utils";
import type { BrowserLoopLog, DbRow, EnvVar } from "@/types/polsia";

const postInfraSchema = z.object({
  action: z.enum(["add_row", "add_log"]).optional().default("add_row"),
  tableId: z.string().trim().optional(),
  row: z.record(z.union([z.string(), z.number(), z.boolean(), z.null()])).optional(),
  serviceId: z.string().trim().optional(),
  taskName: z.string().trim().optional(),
  url: z.string().trim().optional(),
  summary: z.string().trim().optional(),
});

const patchInfraSchema = z.object({
  action: z.enum(["restart", "add_env", "update"]).optional().default("update"),
  serviceId: z.string().trim().min(1),
  key: z.string().trim().min(1).optional(),
  value: z.string().optional(),
  environment: z.enum(["production", "preview", "all"]).optional().default("production"),
  status: z.enum(["healthy", "degraded", "deploying", "offline"]).optional(),
});

function maskEnvValue(raw: string): string {
  if (!raw) return "••••";
  if (raw.length <= 6) return "••••••";
  return `${raw.slice(0, 3)}••••${raw.slice(-3)}`;
}

async function handleGET(req: NextRequest) {
  try {
    const companyIdParam = req.nextUrl.searchParams.get("companyId");
    const companyId = getActiveCompanyId(companyIdParam);

    const services = listInfraServices(companyId);
    const tables = listDbTables(companyId);
    const serviceIds = new Set(services.map((s) => s.id));
    const browserLogs = listBrowserLogs().filter(
      (log) => serviceIds.size === 0 || serviceIds.has(log.serviceId)
    );

    return NextResponse.json({
      data: {
        services,
        tables,
        browserLogs,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: "Failed to load infrastructure telemetry", details: err instanceof Error ? err.message : undefined },
      { status: 500 }
    );
  }
}

async function handlePOST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const parsed = postInfraSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid infrastructure payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    if (parsed.data.action === "add_log") {
      const log: BrowserLoopLog = {
        id: generateId("bl"),
        serviceId: parsed.data.serviceId ?? "svc_browser",
        taskName: parsed.data.taskName ?? "Health check sweep",
        url: parsed.data.url ?? "https://polsia.app",
        status: "success",
        durationMs: 412,
        timestamp: new Date().toISOString(),
        summary: parsed.data.summary ?? "Completed check cleanly.",
      };
      const created = addBrowserLog(log);
      return NextResponse.json({ data: { log: created }, message: "Log recorded." }, { status: 201 });
    }

    if (!parsed.data.tableId || !parsed.data.row) {
      return NextResponse.json({ error: "tableId and row are required for add_row." }, { status: 400 });
    }

    const row: DbRow = parsed.data.row;
    const updatedTable = addDbRow(parsed.data.tableId, row);
    if (!updatedTable) {
      return NextResponse.json({ error: "Database table not found" }, { status: 404 });
    }

    return NextResponse.json(
      {
        data: {
          table: updatedTable,
          row: updatedTable.rows[0] ?? row,
        },
        message: "Row inserted.",
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: "Failed to persist infrastructure action", details: err instanceof Error ? err.message : undefined },
      { status: 500 }
    );
  }
}

async function handlePATCH(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const parsed = patchInfraSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid infrastructure update payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { action, serviceId, key, value, environment, status } = parsed.data;
    const service = getInfraService(serviceId);
    if (!service) {
      return NextResponse.json({ error: "Service not found" }, { status: 404 });
    }

    const now = new Date().toISOString();

    if (action === "restart") {
      const updated = updateInfraService(serviceId, {
        status: "healthy",
        cpuPercent: Math.max(8, Math.round(service.cpuPercent * 0.6)),
        lastRestartAt: now,
      });
      return NextResponse.json({
        data: { service: updated },
        message: `${service.name} restarted cleanly.`,
      });
    }

    if (action === "add_env") {
      if (!key) {
        return NextResponse.json({ error: "Environment variable key is required." }, { status: 400 });
      }
      const envVar: EnvVar = {
        key: key.toUpperCase().replace(/[^A-Z0-9_]/g, "_"),
        maskedValue: maskEnvValue(value ?? ""),
        environment,
        updatedAt: now,
      };
      const existing = (service.envVars ?? []).filter(
        (v) => !(v.key === envVar.key && v.environment === envVar.environment)
      );
      const updated = updateInfraService(serviceId, {
        envVars: [envVar, ...existing],
      });
      return NextResponse.json({
        data: { service: updated, envVar },
        message: `${envVar.key} saved.`,
      });
    }

    const updated = updateInfraService(serviceId, {
      ...(status ? { status } : {}),
    });
    return NextResponse.json({ data: { service: updated }, message: "Service updated." });
  } catch (err) {
    return NextResponse.json(
      { error: "Failed to update service", details: err instanceof Error ? err.message : undefined },
      { status: 500 }
    );
  }
}

export const GET = withData(handleGET);
export const POST = withData(handlePOST);
export const PATCH = withData(handlePATCH);
