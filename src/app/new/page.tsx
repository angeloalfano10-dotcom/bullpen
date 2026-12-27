import type { Metadata } from "next";
import { Suspense } from "react";
import { OnboardingWizard } from "@/components/onboarding";

export const metadata: Metadata = {
  title: "Start in 90 Seconds — Bullpen",
  description:
    "Pick your path, get 3 locally validated business ideas from Marcus, and launch your website and 6 AI employees in 90 seconds.",
};

function WizardFallback() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#FAFAF9] px-4 py-16">
      <div className="h-72 w-full max-w-2xl animate-pulse rounded-2xl border border-[#E6E4E0] bg-white" />
    </div>
  );
}

export default function NewCompanyPage() {
  return (
    <Suspense fallback={<WizardFallback />}>
      <OnboardingWizard />
    </Suspense>
  );
}
