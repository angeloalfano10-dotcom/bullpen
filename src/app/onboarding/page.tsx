import type { Metadata } from "next";
import { Suspense } from "react";
import { OnboardingWizard } from "@/components/onboarding";

export const metadata: Metadata = {
  title: "Launch Your Business — Bullpen",
  description:
    "Validate your local business idea with Marcus and launch your website, payment link, and 6 AI employees in 90 seconds.",
};

function OnboardingFallback() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#FAFAF9] px-4 py-16">
      <div className="h-72 w-full max-w-2xl animate-pulse rounded-2xl border border-[#E6E4E0] bg-white" />
    </div>
  );
}

export default function OnboardingPage() {
  return (
    <Suspense fallback={<OnboardingFallback />}>
      <OnboardingWizard />
    </Suspense>
  );
}
