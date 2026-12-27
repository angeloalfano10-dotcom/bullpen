import { NextResponse } from "next/server";
import { LlmError } from "./llm";

export function fail(err: unknown) {
  const known = err instanceof LlmError;
  if (!known) console.error(err);
  return NextResponse.json({ error: known ? err.message : "Something went wrong. Please try again." }, { status: known ? err.status : 500 });
}
