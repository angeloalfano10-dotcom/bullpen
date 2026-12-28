"use client";

import * as React from "react";
import Link from "next/link";
import { RotateCw } from "lucide-react";

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  React.useEffect(() => {
    console.error("Workspace error:", error);
  }, [error]);

  return (
    <div className="card mx-auto my-12 max-w-lg p-8">
      <p className="text-sm text-muted">Workspace error</p>
      <h1 className="mt-2 text-4xl">This screen hit a snag</h1>
      <p className="mt-3 text-label">
        {error?.message || "Something failed while rendering this view. Your customers, quotes, and pages are still saved."}
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <button type="button" className="btn btn-accent" onClick={() => reset()}>
          <RotateCw className="h-4 w-4" /> Reload view
        </button>
        <Link href="/app" className="btn btn-quiet">Back to Today</Link>
      </div>
    </div>
  );
}
