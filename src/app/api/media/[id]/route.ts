// Serves immutable uploaded brand logos & hero photos (PNG/JPG/WebP only) outside State JSON.
import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { blobs, hosted } from "@/lib/data";

export const dynamic = "force-dynamic";

const ALLOWED_MIME = new Set(["image/png", "image/jpeg", "image/webp"]);

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[a-f0-9]{12,40}$/i.test(id)) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  let bytes: ArrayBuffer | Uint8Array | null = null;
  let mime = "image/png";

  if (hosted()) {
    try {
      const entry = await blobs().getWithMetadata(`media/${id}`, { type: "arrayBuffer" });
      if (!entry) return NextResponse.json({ error: "Not found." }, { status: 404 });
      bytes = entry.data;
      const metaMime = typeof entry.metadata?.mime === "string" ? entry.metadata.mime : "";
      if (ALLOWED_MIME.has(metaMime)) mime = metaMime;
    } catch {
      return NextResponse.json({ error: "Not found." }, { status: 404 });
    }
  } else {
    const file = path.join(process.cwd(), ".data", "media", id);
    if (!fs.existsSync(file)) return NextResponse.json({ error: "Not found." }, { status: 404 });
    const buf = fs.readFileSync(file);
    bytes = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
    try {
      const meta = JSON.parse(fs.readFileSync(`${file}.json`, "utf8")) as { mime?: string };
      if (meta.mime && ALLOWED_MIME.has(meta.mime)) mime = meta.mime;
    } catch {}
  }

  return new NextResponse(bytes as BodyInit, {
    status: 200,
    headers: {
      "Content-Type": mime,
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
