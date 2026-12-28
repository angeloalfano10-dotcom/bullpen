"use client";

import * as React from "react";
import Link from "next/link";
import { RotateCw } from "lucide-react";
import { Backdrop } from "@/components/backdrop";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  React.useEffect(() => {
    console.error("Unhandled route error:", error);
  }, [error]);

  return (
    <>
      <Backdrop />
      <main className="flex min-h-dvh flex-col px-5 py-6 md:px-10">
        <header className="flex items-center justify-between">
          <Link href="/" className="font-display text-3xl">Bullpen</Link>
        </header>

        <div className="card m-auto w-full max-w-md p-8 text-center">
          <p className="text-sm text-muted">Something went wrong</p>
          <h1 className="mt-2 text-4xl">We hit a snag</h1>
          <p className="mt-3 text-label">
            {error?.message || "An unexpected error interrupted this screen. Your saved work is safe."}
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <button type="button" className="btn btn-accent" onClick={() => reset()}>
              <RotateCw className="h-4 w-4" /> Try again
            </button>
            <Link href="/" className="btn btn-quiet">Back home</Link>
          </div>
        </div>
      </main>
    </>
  );
}
