import { NextResponse } from "next/server";
import { aiStatus } from "@/lib/llm";

export const dynamic = "force-dynamic";

// Reports whether a key is set. Never returns the key.
export async function GET() {
  return NextResponse.json({ data: aiStatus() });
}
