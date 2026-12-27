import * as React from "react";
import { ToastProvider } from "@/components/ui";
import { SiteBuilderWorkspace } from "@/components/site";

export default function BusinessPage() {
  return (
    <ToastProvider>
      <React.Suspense fallback={<div className="min-h-screen bg-[#FAFAF9]" />}>
        <SiteBuilderWorkspace />
      </React.Suspense>
    </ToastProvider>
  );
}
